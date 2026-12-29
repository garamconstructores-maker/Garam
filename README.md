# GARAM Constructores

Sitio web y portafolio de **GARAM Constructores**: promoción, gerencia y construcción de espacios residenciales, comerciales, corporativos y especializados en Caracas y Galipán.

El sitio presenta las obras de la empresa, permite solicitar una cotización y responde preguntas básicas con un asesor de IA.

## Funcionalidades

- **Portada en capítulos:** Hero → Obras → Antes y después → Servicios → Contacto.
- **Portafolio de 13 obras** en tres vistas (Galería, Índice y Mapa), con filtros por tipología, "Con video" y búsqueda.
- **Servicios:** las tres fases del método fijas al hacer scroll, con la foto de su obra, y un mazo con las demás disciplinas.
- **Ficha de obra** con galería por etapas (diseño, proceso de obra, recorrido), recorrido tipo historia por capítulos y visor a alta resolución.
- **Solicitud de cotización:** guarda el prospecto, entrega una referencia `GARAM-XXXXXXXX` y avisa por correo a `contacto@garam.com.co` (binding `EMAIL`). Esa dirección debe figurar como destino verificado en Email Routing de Cloudflare; si no, la solicitud se guarda pero el aviso se rechaza y queda en los logs como `[AVISO NO ENVIADO]`.
- **Asesor con IA** (Google Gemini) sobre la empresa y sus obras.
- **Botón flotante de WhatsApp.**
- **Exportación de prospectos** (CSV o JSON) para administración, protegida por clave.

## Tecnología

| Capa | Herramientas |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4, lucide-react; Framer Motion solo en el formulario de cotización (carga diferida). Fuentes propias con Fontsource, sin Google Fonts |
| Backend | Express (`src/server/app.ts`) en un Worker de Cloudflare, express-rate-limit, Zod |
| Datos | Cloudflare D1 (SQLite) con Drizzle ORM; migraciones en `migrations/` |
| IA | `@google/genai` (Gemini) |
| Medios | ffmpeg y ffprobe, para procesar fotos y videos (`scripts/procesar-medios.mjs`) |

## Requisitos

- Node.js 22 o superior
- ffmpeg, solo si vas a procesar fotos o videos nuevos

## Puesta en marcha

```bash
npm install
cp .env.example .env              # variables públicas del build (VITE_*)
cp .dev.vars.example .dev.vars    # claves del Worker para desarrollo local
npm run dev             # http://localhost:5173
```

### Variables de entorno

| Variable | Obligatoria | Uso |
|---|---|---|
| `GEMINI_API_KEY` | Para el asesor IA | Sin ella, el chat responde que está en mantenimiento. |
| `ADMIN_API_KEY` | Para administración | Clave de la cabecera `x-admin-key`. Sin ella, los endpoints de administración responden 503. |
| `TURNSTILE_SECRET_KEY` | Antes de publicar | Clave secreta de Turnstile. Sin ella, el formulario funciona sin protección contra bots y queda un aviso en los logs. |
| `VITE_TURNSTILE_SITE_KEY` | Antes de publicar | Clave pública de Turnstile (`.env.production`). En desarrollo se usa la de prueba de Cloudflare. |
| `VITE_WHATSAPP_NUMBER` | Antes de publicar | Número comercial de WhatsApp, solo dígitos y con código de país. |
| `PORT` | No | Puerto del servidor. Por defecto, 3000. |

> La base D1 `garam-leads` guarda datos personales de clientes. En local, `cf dev` usa una copia simulada en `.cloudflare/state/`, excluida de git. Antes de la primera prueba local, ejecuta `npm run db:migrate:local`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Cloudflare (`cf dev`): Vite y el Worker de la API |
| `npm run build` | Verifica tipos, genera el build para Cloudflare en `.cloudflare/output/` y prerenderiza el HTML |
| `npm run deploy` | Ejecuta `npm run build` y despliega ese build (`cf deploy --prebuilt`) |
| `npm run db:migrate:local` | Aplica las migraciones de `migrations/` a la base D1 local |
| `npm run db:migrate` | Aplica las migraciones a la base D1 de producción |
| `npm run lint` | Verifica tipos con `tsc --noEmit` |
| `npm run test` | Pruebas de la API. Levantan su propio `cf dev` con una base D1 temporal y lo apagan al terminar. Con `BASE_URL` (y `ADMIN_API_KEY`) se prueban contra otro servidor |
| `npm run clean` | Elimina `dist/` |

> Sin `BASE_URL`, las pruebas usan una base temporal que se borra al terminar. Con `BASE_URL`, crean un prospecto de prueba en la base de ese servidor: no las ejecutes contra producción.

## API

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/health` | Público | Estado del servicio y conteo de prospectos |
| GET | `/api/portfolio/data` | Público | Empresa, servicios, obras y láminas |
| POST | `/api/estimate` | Público (10 solicitudes cada 15 min por IP) | Registra una solicitud de cotización |
| POST | `/api/chat/consultant` | Público (25 mensajes cada 10 min por IP) | Asesor de IA |
| GET | `/api/leads/export?format=csv\|json` | `x-admin-key` | Exporta prospectos |
| POST | `/api/save-slide-image` | `x-admin-key` | Sube la imagen de una lámina |
| GET | `/api/slides-status` | Público | Láminas con imagen cargada |

## Estructura del proyecto

```
src/worker.ts              Entrada del Worker de Cloudflare
src/server/app.ts          Aplicación Express y endpoints
cloudflare.config.ts       Configuración del Worker
src/
  App.tsx                  Composición de la página
  components/              Secciones, fichas de obra y widgets
  data/portfolioData.ts    Contenido: empresa, servicios y obras (fuente única)
  data/schema.ts           Validación Zod del contenido
  data/seo.ts              JSON-LD, sitemap.xml y llms.txt generados del contenido
  server/db/               Conexión y esquema de base de datos
  shared/apiContracts.ts   Validaciones Zod compartidas
  config.ts                Configuración pública (WhatsApp)
public/obras/              Fotografías y videos de las obras
scripts/procesar-medios.mjs  Procesa fotos y videos nuevos
docs/MEDIOS.md             Guía para subir fotos y videos
tests/api.test.ts          Pruebas de la API
```

## Fotos y videos de las obras

Las fotos se publican en WebP: 1920 px de ancho para la web y 3840 px para el visor ampliado (archivos `*-8k.webp`). Cada foto web tiene además variantes de 640 y 1280 px (`*-640.webp`, `*-1280.webp`) que las tarjetas y miniaturas cargan con `srcset`. Al agregar fotos, genéralas con `node scripts/imagenes-responsivas.mjs` (requiere ffmpeg). `npm test` falla si falta una variante o si un archivo supera su tope: 200 KB (640), 400 KB (1280), 1 MB (1920) y 3 MB (8K).

Para agregar medios de una obra, sigue la guía en [docs/MEDIOS.md](docs/MEDIOS.md). En resumen:

1. Coloca los originales en `medios-entrada/<id-de-obra>/`, con nombres como `01-obra-cimentacion.jpg`.
2. Ejecuta `node scripts/procesar-medios.mjs`.
3. Revisa la ficha de la obra con `npm run dev`.

Los originales y los videos comprimidos no se suben a git. Los videos se sirven desde el dominio de medios en R2 (`VITE_MEDIA_BASE_URL`); sin esa variable, en local se cargan desde `public/`.

## Animación

- Una sola curva de animación en toda la web (utilidad `ease-garam` en `src/index.css`).
- Gesto "cortina": las fotos grandes con el atributo `data-curtain` se abren de abajo arriba al entrar en pantalla (`src/utils/curtain.ts`, iniciado en `src/main.tsx`). Sin JavaScript o con movimiento reducido se ven enteras.
- Todo el texto está en el HTML prerenderizado; el movimiento reducido se resuelve con variantes CSS (`motion-reduce:`) para que la hidratación coincida.

## Contenido y SEO

`src/data/portfolioData.ts` es la única fuente de las obras y los servicios. En cada `npm run build`:

- Se valida con los esquemas de `src/data/schema.ts`. El build falla si una obra no cumple (por ejemplo, un estatus fuera de la lista o un `id` repetido) o si una imagen referenciada no existe en `public/`. Un video ausente solo genera un aviso, porque los videos se alojan fuera de git.
- Se generan desde `src/data/seo.ts`, y no se editan a mano: el canonical, `og:url` y las imágenes para redes de `index.html`, el JSON-LD, `robots.txt`, `sitemap.xml` y `llms.txt`. El dominio está en `SITE_URL`.
- Cada obra tiene su página, `/proyectos/<id>/`, generada en el build con la ficha abierta, su título, descripción, canonical, imagen para redes y JSON-LD (`WebPage` y migas de pan). Al abrir una ficha en el sitio, la URL cambia a la de la obra y Atrás la cierra. Las rutas están en `src/data/routes.ts`.
- `public/_headers` marca con `X-Robots-Tag: noindex` las URL de `workers.dev`, para que solo se indexe `www.garamconstructores.com`.

## Privacidad

- La política está en `/privacidad/` (`src/pages/PrivacyPage.tsx`). Actualízala si cambia lo que se guarda o a qué proveedor se envía.
- Un cron diario borra de D1 las solicitudes con más de 24 meses (`src/server/retention.ts`). El plazo se cambia en `src/shared/privacy.ts` y la política lo toma de ahí. Los avisos que ya están en el buzón de correo se borran a mano.

## Clave de administración

- `/api/leads/export` y `/api/save-slide-image` exigen la cabecera `x-admin-key`. La clave se compara en tiempo constante y cada IP tiene 20 intentos cada 15 minutos.
- Usa una clave aleatoria larga, por ejemplo `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- **Rotación:** cámbiala cada 6 meses o de inmediato si alguien que la conocía deja el equipo. Carga la nueva con `npx cf workers secrets update ADMIN_API_KEY --worker garam-web --type secret_text --text "<nueva clave>"` (el valor queda en el historial de la terminal: bórralo después) y entrégala solo a quien exporta prospectos. La anterior deja de funcionar en cuanto termina el cambio.

## Dependencias

- `package.json` fija versiones exactas (sin `^` ni `~`); `.npmrc` mantiene esa regla al instalar paquetes nuevos.
- En `dependencies` solo van los paquetes que llegan al Worker o al navegador. Vite, sus plugins y el resto de herramientas de build van en `devDependencies`.
- Auditoría de producción: `npm audit --omit=dev` debe dar 0 vulnerabilidades altas o críticas.
- `npm audit` completo marca `picomatch` (usado por Vite al construir) por el aviso GHSA-fc5q-39xc-vjpf, que al 2026-11-18 no tiene versión corregida. No llega a producción. Actualizar Vite cuando salga la corrección.

## Despliegue

- El sitio y la API se despliegan como un Worker de Cloudflare con `npm run deploy`. Las claves de producción se cargan como secretos del Worker. Detalles en [docs/decisiones/0001-api-en-cloudflare-workers.md](docs/decisiones/0001-api-en-cloudflare-workers.md) y [docs/decisiones/0002-prospectos-en-d1.md](docs/decisiones/0002-prospectos-en-d1.md).
- La imagen para redes sociales es `public/og-image.jpg` (1200 × 630 px).

## Flujo de trabajo

- Trabaja en una rama por tarea y abre un pull request contra `main`.
- Cada PR y cada push a `main` pasan por la integración continua (`.github/workflows/ci.yml`): tipos, build con validación del contenido, pruebas de API y auditoría de dependencias de producción. Mergea solo con el check en verde.
- Dependabot (`.github/dependabot.yml`) abre cada lunes un PR con las actualizaciones menores y de parche agrupadas; las versiones mayores llegan por separado.
