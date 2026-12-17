import express from 'express';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { count, desc, gte, sql } from 'drizzle-orm';
import { env, type RateLimit } from 'cloudflare:workers';
import { db } from './db/index.js';
import { funnelCounts, leadExportColumns, leads } from './db/schema.js';
import { chatSchema, funnelEventSchema, leadSchema } from '../shared/apiContracts.js';
import { COMPANY_INFO, PROJECTS, SERVICES, VALUE_PILLARS, SLIDES_DATA } from '../data/portfolioData.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security & DoS Mitigation: Keep JSON bodies small.
app.use(express.json({ limit: '1mb' }));

// Security Headers Middleware (enforcing CSP for API responses)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  next();
});


// IP del visitante. En Workers, Express no la conoce (req.ip llega vacío): Cloudflare la
// entrega en CF-Connecting-IP, que fija él mismo y el visitante no puede falsear.
// req.ip queda como respaldo para servidores Node detrás de otro proxy.
const getClientIp = (req: express.Request) =>
  (req.header('cf-connecting-ip') || req.ip)?.replace(/^::ffff:/, '') || null;

// Límites por visitante con el Rate Limiting nativo de Cloudflare (bindings RL_* en
// cloudflare.config.ts). El contador vive en la red de Cloudflare y no en la memoria de cada
// instancia del Worker, que se reparten las visitas. La cuenta es por ubicación de Cloudflare
// y aproximada: sirve para frenar abusos, no como cuota exacta.
type RateLimitBinding = 'RL_ASESOR' | 'RL_COTIZACION' | 'RL_ADMIN' | 'RL_EMBUDO';

const MENSAJE_LIMITE = 'Demasiadas solicitudes seguidas. Espere un minuto e inténtelo de nuevo.';

const nativeRateLimit = (binding: RateLimitBinding, message = MENSAJE_LIMITE): express.RequestHandler =>
  async (req, res, next) => {
    const limiter: RateLimit | undefined = env[binding];
    // Sin binding (otro entorno) o si el servicio falla, se deja pasar: el límite protege,
    // pero no debe tumbar el formulario de contacto.
    if (!limiter) return next();
    try {
      const { success } = await limiter.limit({ key: getClientIp(req) ?? 'sin-ip' });
      if (success) return next();
      res.setHeader('Retry-After', '60');
      return res.status(429).json({ error: message });
    } catch (error) {
      console.error(`Rate limit ${binding} no disponible:`, error);
      return next();
    }
  };

const aiConsultantLimiter = nativeRateLimit(
  'RL_ASESOR',
  'Ha superado el límite de consultas al asesor en este lapso. Por favor, espere unos minutos para continuar.',
);

const estimateLimiter = nativeRateLimit(
  'RL_COTIZACION',
  'Ha enviado múltiples solicitudes de cotización recientemente. Un gerente se comunicará pronto.',
);

// Intentos con clave de administración por IP; limita la búsqueda de la clave por fuerza bruta.
const adminLimiter = nativeRateLimit('RL_ADMIN');

// Compara resúmenes SHA-256 de igual largo con timingSafeEqual: el tiempo de respuesta
// no revela cuántos caracteres de la clave enviada coinciden.
const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest();

// Secretos del Worker (cloudflare.config.ts). En producción llegan por env de
// cloudflare:workers y process.env queda vacío; process.env es solo respaldo para Node.
const getSecret = (name: 'ADMIN_API_KEY' | 'GEMINI_API_KEY') => env[name] || process.env[name] || '';

let adminKeyDigest: Buffer | null | undefined;
const getAdminKeyDigest = () => {
  if (adminKeyDigest === undefined) {
    const adminKey = getSecret('ADMIN_API_KEY');
    adminKeyDigest = adminKey ? sha256(adminKey) : null;
  }
  return adminKeyDigest;
};
const isAdminKey = (candidate: string | undefined) => {
  const digest = getAdminKeyDigest();
  return Boolean(digest && candidate && crypto.timingSafeEqual(sha256(candidate), digest));
};

const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!getAdminKeyDigest()) return res.status(503).json({ error: 'La administración no está configurada' });
  if (!isAdminKey(req.header('x-admin-key'))) return res.status(401).json({ error: 'No autorizado' });
  next();
};

// Health & Observability Check Endpoint for Cloud Run / Container Probes
app.get('/api/health', async (_req, res) => {
  const mem = process.memoryUsage();
  try {
    const [{ count: leadsCount }] = await db.select({ count: count(leads.id) }).from(leads);
    return res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      service: 'GARAM Constructores API',
      version: '2026.1.0',
      geminiConfigured: Boolean(getSecret('GEMINI_API_KEY')),
      databaseConfigured: true,
      metrics: { memoryRssMb: Math.round(mem.rss / (1024 * 1024)), memoryHeapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)), persistedLeadsCount: leadsCount },
    });
  } catch {
    return res.status(503).json({ status: 'degraded', databaseConfigured: false });
  }
});

// Commercial Leads Export Endpoint (CSV or JSON)
app.get('/api/leads/export', adminLimiter, requireAdmin, async (req, res) => {
  try {
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    const rows = await db.select().from(leads).orderBy(desc(leads.createdAt));

    if (format === 'csv') {
      const csvRows = [leadExportColumns.join(',')];
      for (const lead of rows) {
        const row = leadExportColumns.map((column) => {
          const value = lead[column] instanceof Date ? lead[column].toISOString() : lead[column] ?? '';
          return `"${String(value).replace(/"/g, '""')}"`;
        });
        csvRows.push(row.join(','));
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="leads-garam-${new Date().toISOString().slice(0, 10)}.csv"`);
      return res.status(200).send(csvRows.join('\n'));
    }

    return res.json({ count: rows.length, leads: rows });
  } catch (err) {
    console.error('Error exporting leads:', err);
    return res.status(500).json({ error: 'Error al exportar prospectos' });
  }
});

// API Endpoints
app.get('/api/portfolio/data', (req, res) => {
  res.json({
    companyInfo: COMPANY_INFO,
    valuePillars: VALUE_PILLARS,
    services: SERVICES,
    projects: PROJECTS,
    slides: SLIDES_DATA,
  });
});


// Gemini AI Architectural Advisor Endpoint (Hardened with Rate Limiting & Error Sanitization)
app.post('/api/chat/consultant', aiConsultantLimiter, async (req, res) => {
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'El mensaje no es válido', fields: parsed.error.flatten().fieldErrors });
    }
    const { message, conversationHistory } = parsed.data;

    const apiKey = getSecret('GEMINI_API_KEY');
    if (!apiKey) {
      return res.status(503).json({
        error: 'El servicio de asesoría técnica se encuentra temporalmente en mantenimiento.',
      });
    }

    // @google/genai 3 usa v1 por defecto; v1beta mantiene el comportamiento y los modelos de la versión 2.
    const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });

    const systemInstruction = `
Eres el Asesor Técnico y Arquitectónico de GARAM Constructores (Portafolio 2026).
Respondes en español con un tono profesional, refinado, técnico y amable, representando la excelencia de la empresa.

INFORMACIÓN CORPORATIVA DE GARAM CONSTRUCTORES:
- Empresa: GARAM Constructores (Promoción, Gerencia y Construcción)
- Lema: "Construimos los espacios donde habita la excelencia." / "Construir con sentido. Construir con GARAM."
- Perfil: Especializados en desarrollo inmobiliario, gerencia integral de proyectos, ingeniería estructural, remodelaciones boutique, urbanismo de alta montaña y construcción médica especializada.
- Áreas de servicio: Promoción, Gerencia de Proyecto, Construcción, Remodelaciones, Urbanismo y Construcción Especializada.
- Cobertura geográfica principal: Caracas (Altamira, La Castellana, El Rosal, La Candelaria, Chacao) y Galipán (Edo. La Guaira).

PORTAFOLIO DE OBRAS DESTACADAS (11 OBRAS):
1. Casa 33 (Altamira, Caracas - 1.321 m²): Residencia ejecutada. Destaca por su volumetría gris, escalera helicoidal exterior en acero naranja, solárium en teca y piscina.
2. Casa AM (Caracas - Parcela 2.476,44 m²): En ejecución. Concreto obra limpia, formas curvas, voladizos pronunciados en armonía con la vegetación.
3. Casa Blanca Galipán (Galipán, La Guaira - Parcela 11.300 m²): En ejecución. Urbanismo de montaña, 6 terrazas conformadas para cabañas ecológicas boutique, muros geotécnicos.
4. Tienda + Restaurante (Altamira, Caracas - 1.250 m²): En ejecución. Edificación vertical de 3 niveles con arcos en mosaico cobalto, estructura metálica y escalera helicoidal en acero.
5. FENDI (La Castellana, Caracas - Parcela 793,29 m²): Ejecutado. Reforma integral de edificio para 3 residencias tipo penthouse con vistas francas al Ávila.
6. Residencias Caroní (Altamira, Caracas - 8 residencias): En ejecución. Obra residencial insignia con profundos voladizos de concreto y jardines colgantes biofílicos.
7. Quinta San Francisco (Altamira, Caracas - 1.914,59 m²): Por ejecutar 2026. Vivienda unifamiliar con área social en doble altura integrada al jardín y piscina.
8. Torre El Rosal — Piso 10 (El Rosal, Caracas - 500 m²): Ejecutado. Habilitación corporativa con techos acústicos cóncavos, panelería en roble y sala de juntas de alta gama.
9. Torre El Rosal — Piso 6 (El Rosal, Caracas - 500 m²): En ejecución. Oficinas estilo industrial moderno con forjados vistos y acabados ejecutivos.
10. Urgencias 9·11 La Candelaria (Caracas - 453,38 m², 4 niveles): Ejecutado. Centro médico especializado con recepción curva en resina epóxica e instalaciones sanitarias normadas.
11. Urgencias 9·11 Torre Europa (El Rosal, Chacao, Caracas - 437,15 m², 2 niveles): Ejecutado. Unidad de atención inmediata en la Av. Francisco de Miranda con doble altura.

Proporciona respuestas claras, estructuradas y detalladas. Si el usuario consulta sobre costos, menciona que GARAM realiza valoraciones personalizadas según metraje, topografía y especificación de acabados, e invítalo a completar el formulario de "Solicitar Cotización".
    `;

    const contents = [
      { role: 'user', parts: [{ text: systemInstruction }] },
      { role: 'model', parts: [{ text: 'Entendido. Estoy listo para asesorar a los clientes de GARAM Constructores.' }] },
      ...(Array.isArray(conversationHistory) ? conversationHistory.slice(-10) : []).map((item: { role: string; text: string }) => ({
        role: item.role === 'user' ? 'user' : 'model',
        parts: [{ text: String(item.text || '') }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: contents,
    });

    const replyText = response.text || 'Disculpe, no pude procesar su consulta en este momento. Por favor intente formularla nuevamente.';

    res.json({ reply: replyText });
  } catch (error: any) {
    console.error('Error in Gemini API consultant:', error?.message || error);
    // Secure error response without leaking stack traces or internal auth keys
    res.status(500).json({
      error: 'El asesor técnico está temporalmente indispuesto. Por favor, intente en unos momentos.',
    });
  }
});

// Estimate Request Endpoint with strict validation and atomic Postgres persistence.
app.post('/api/estimate', estimateLimiter, async (req, res) => {
  const parsed = leadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Los datos de la solicitud no son válidos; se requiere un canal de contacto válido.', fields: parsed.error.flatten().fieldErrors });
  }

  const referenceId = `GARAM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const inquiry = parsed.data;

  try {
    await db.insert(leads).values({
      referenceId,
      clientIp: getClientIp(req),
      name: inquiry.name,
      email: inquiry.email || null,
      phone: inquiry.phone || null,
      service: inquiry.service,
      area: inquiry.area,
      location: inquiry.location,
      timeline: inquiry.timeline,
      comments: inquiry.comments || null,
      origin: inquiry.origin || null,
    });

    console.log(`[LEAD REGISTRADO] Referencia: ${referenceId}`);
    return res.status(201).json({
      success: true,
      message: 'Solicitud registrada exitosamente. Un gerente de proyectos GARAM se comunicará en breve con su propuesta formal.',
      referenceId,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error persisting lead:', error);
    return res.status(500).json({ error: 'No pudimos guardar la solicitud. Intente nuevamente.' });
  }
});

// Embudo de contacto: el navegador suma 1 al evento (sin datos personales ni IP guardada).
const funnelLimiter = nativeRateLimit('RL_EMBUDO');

app.post('/api/eventos', funnelLimiter, async (req, res) => {
  const parsed = funnelEventSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Evento no válido' });
  const { event, origin = '' } = parsed.data;
  const day = new Date().toISOString().slice(0, 10);
  try {
    await db
      .insert(funnelCounts)
      .values({ day, event, origin, count: 1 })
      .onConflictDoUpdate({
        target: [funnelCounts.day, funnelCounts.event, funnelCounts.origin],
        set: { count: sql`${funnelCounts.count} + 1` },
      });
    return res.status(204).end();
  } catch (error) {
    console.error('Error counting funnel event:', error);
    return res.status(500).json({ error: 'No se pudo registrar el evento' });
  }
});

// Resumen del embudo para administración (?dias=30 por defecto).
app.get('/api/eventos/resumen', adminLimiter, requireAdmin, async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.dias) || 30, 1), 365);
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  try {
    const rows = await db
      .select({ event: funnelCounts.event, origin: funnelCounts.origin, total: sql<number>`sum(${funnelCounts.count})` })
      .from(funnelCounts)
      .where(gte(funnelCounts.day, since))
      .groupBy(funnelCounts.event, funnelCounts.origin);
    return res.json({ desde: since, dias: days, eventos: rows });
  } catch (error) {
    console.error('Error reading funnel:', error);
    return res.status(500).json({ error: 'No se pudo leer el embudo' });
  }
});

export { app };
