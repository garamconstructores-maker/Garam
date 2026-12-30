# GARAM Constructores

Sitio web y portafolio de **GARAM Constructores**: promoción, gerencia y construcción de espacios residenciales, comerciales, corporativos y especializados en Caracas y Galipán.

El sitio presenta las obras de la empresa, permite solicitar una cotización y responde preguntas básicas con un asesor de IA.

## Funcionalidades

- **Portada inmersiva:** vuelo de dron que avanza con el scroll, obras a pantalla completa, maqueta 3D del proceso de obra con la sala de las demás obras, servicios en perspectiva y cierre sobre Galipán.
- **Portafolio de 13 obras**, cada una con su página `/proyectos/<id>/`.
- **Ficha de obra** con galería por etapas (diseño, proceso de obra, recorrido), recorrido tipo historia por capítulos y visor a alta resolución.
- **Solicitud de cotización:** guarda el prospecto, entrega una referencia `GARAM-XXXXXXXX` y avisa por correo a `contacto@garam.com.co` (binding `EMAIL`). Esa dirección debe figurar como destino verificado en Email Routing de Cloudflare; si no, la solicitud se guarda pero el aviso se rechaza y queda en los logs como `[AVISO NO ENVIADO]`.
- **Asesor con IA** (Google Gemini) sobre la empresa y sus obras.
- **Botón flotante de WhatsApp.**
- **Exportación de prospectos** (CSV o JSON) para administración, protegida por clave.

## Tecnología

| Capa | Herramientas |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4, lucide-react; three.js solo en la maqueta 3D y Framer Motion solo en el formulario de cotización (los dos con carga diferida). Fuentes propias con Fontsource, sin Google Fonts |
| Backend | Express (`src/server/app.ts`) en un Worker de Cloudflare, Zod; límites por visitante con el Rate Limiting de Cloudflare |
| Datos | Cloudflare D1 (SQLite) con Drizzle ORM; migraciones en `migrations/` |
| IA | `@google/genai` (Gemini) |
| Medios | ffmpeg y ffprobe, para procesar fotos y videos (`scripts/procesar-medios.mjs`) |

## Requisitos

- Node.js 22.18 o superior (la integración continua usa la 24)
- ffmpeg, solo si vas a procesar fotos o videos nuevos

## Puesta en marcha

```bash
npm install
cp .env.example .env              # opcional: datos públicos del build (VITE_*)
cp .dev.vars.example .dev.vars    # claves del Worker para desarrollo local
npm run db:migrate:local          # crea la base local, solo la primera vez
npm run dev                       # http://localhost:5173
```

### Variables de entorno

Las claves van en `.dev.vars` (local) o en los secretos del Worker (producción); los datos públicos `VITE_*`, en `.env` (local) o `.env.production` (versionado).

| Variable | Obligatoria | Uso |
|---|---|---|
| `GEMINI_API_KEY` | Para el asesor IA | Sin ella, el chat responde que está en mantenimiento. |
| `ADMIN_API_KEY` | Para administración | Clave de la cabecera `x-admin-key`. Sin ella, los endpoints de administración responden 503. |
| `TURNSTILE_SECRET_KEY` | Antes de publicar | Clave secreta de Turnstile. Sin ella, el formulario funciona sin protección contra bots y queda un aviso en los logs. |
| `VITE_TURNSTILE_SITE_KEY` | Antes de publicar | Clave pública de Turnstile (`.env.production`). En desarrollo se usa la de prueba de Cloudflare. |
| `VITE_WHATSAPP_NUMBER` | Antes de publicar | Número comercial de WhatsApp, solo dígitos y con código de país. |
| `VITE_CONTACT_PHONE` | Antes de publicar | Teléfono tal como se muestra en el pie. |
| `VITE_MEDIA_BASE_URL` | Antes de publicar | Dominio de los videos en R2. |

> La base D1 `garam-leads` guarda datos personales de clientes. En local, `cf dev` usa una copia simulada en `.cloudflare/state/`, excluida de git.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Cloudflare (`cf dev`): Vite y el Worker de la API |
| `npm run build` | Verifica tipos, genera el build para Cloudflare en `.cloudflare/output/` y prerenderiza el HTML |
| `npm run conservar` | Añade al build los archivos de las versiones publicadas antes (ver [Despliegue](#despliegue)) |
| `npm run deploy` | Ejecuta `npm run build` y `npm run conservar`, y despliega ese build (`cf deploy --prebuilt`) |
| `npm run db:migrate:local` | Aplica las migraciones de `migrations/` a la base D1 local |
| `npm run db:migrate` | Aplica las migraciones a la base D1 de producción |
| `npm run lint` | Verifica tipos con `tsc --noEmit` |
| `npm test` | Todas las pruebas (ver [Pruebas](#pruebas)). Las de la API levantan su propio `cf dev` con una base D1 temporal y lo apagan al terminar. Con `BASE_URL` (y `ADMIN_API_KEY`) se prueban contra otro servidor |
| `npm run clean` | Elimina los builds generados |

> Sin `BASE_URL`, las pruebas usan una base temporal que se borra al terminar. Con `BASE_URL`, crean un prospecto de prueba en la base de ese servidor: no las ejecutes contra producción.

## API

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/health` | Público | Comprueba que la API y la base responden |
| GET | `/api/portfolio/data` | Público | Empresa, servicios, obras y láminas |
| POST | `/api/estimate` | Público (5 por minuto) | Registra una solicitud de cotización y avisa por correo |
| POST | `/api/chat/consultant` | Público (6 por minuto) | Asesor de IA |
| POST | `/api/eventos` | Público (30 por minuto) | Suma 1 a un evento del embudo de contacto, sin datos personales |
| GET | `/api/eventos/resumen?dias=30` | `x-admin-key` | Totales del embudo por evento y origen |
| GET | `/api/leads/export?format=csv\|json` | `x-admin-key` | Exporta prospectos |

Los límites son por IP, aproximados, y se cambian en `cloudflare.config.ts` (`RL_*`). Los endpoints de administración admiten 10 intentos por minuto.

## Estructura del proyecto

```
cloudflare.config.ts         Configuración del Worker: dominios, base, correo, límites y cron
src/
  worker.ts                  Entrada del Worker de Cloudflare
  main.tsx, entry-server.tsx Arranque en el navegador y prerenderizado en el build
  App.tsx                    Composición de la portada
  components/                Fichas de obra, formulario, servicios, pie y widgets
  components/recorrido/      Escenas de la portada: vuelo, obras, maqueta 3D y cierre
  pages/                     Política de privacidad y página 404
  data/portfolioData.ts      Contenido: empresa, servicios y obras (fuente única)
  data/schema.ts             Validación Zod del contenido
  data/seo.ts                Títulos, JSON-LD, sitemap.xml y llms.txt generados del contenido
  data/routes.ts             Direcciones de las páginas
  server/                    API: Express, correo, antibots, borrado automático y base (db/)
  shared/                    Validaciones y constantes comunes al navegador y al servidor
  config.ts                  Configuración pública (WhatsApp, teléfono, medios)
migrations/                  Migraciones de la base D1
public/obras/                Fotografías de las obras
public/recorrido/            Tomas del vuelo: `d` (escritorio) y `m` (móvil)
scripts/prerender.mjs        Genera el HTML de cada página después del build
scripts/                     También: vuelo, procesado de medios, variantes de fotos e iconos
docs/MEDIOS.md               Guía para subir fotos y videos
docs/decisiones/             Decisiones técnicas y su motivo
tests/                       Pruebas
```

## Pruebas

| Archivo | Qué comprueba |
|---|---|
| `tests/utilidades.test.ts` | Direcciones, avance del scroll, tomas de video, variantes de fotos y validación del formulario |
| `tests/servidor.test.ts` | CSV, correo de aviso, antibots e historial del chat |
| `tests/whatsapp.test.ts` | Mensajes de WhatsApp según el origen |
| `tests/imagenes.test.ts` | Variantes y peso de las fotos |
| `tests/paginas.test.ts` | Las páginas generadas: títulos, canonical, JSON-LD, 404, sitemap y archivos enlazados. Necesita `npm run build` antes |
| `tests/api.test.ts` | La API completa, con una base temporal |

Para ejecutar una sola: `npx tsx --test tests/utilidades.test.ts`.

## Fotos y videos de las obras

Las fotos se publican en WebP: 1920 px de ancho para la web y 3840 px para el visor ampliado (archivos `*-8k.webp`). Cada foto web tiene además variantes de 640 y 1280 px (`*-640.webp`, `*-1280.webp`) que las tarjetas y miniaturas cargan con `srcset`. Al agregar fotos, genéralas con `node scripts/imagenes-responsivas.mjs` (requiere ffmpeg). `npm test` falla si falta una variante o si un archivo supera su tope: 200 KB (640), 400 KB (1280), 1 MB (1920) y 3 MB (8K).

Para agregar medios de una obra, sigue la guía en [docs/MEDIOS.md](docs/MEDIOS.md). En resumen:

1. Coloca los originales en `medios-entrada/<id-de-obra>/`, con nombres como `01-obra-cimentacion.jpg`.
2. Ejecuta `node scripts/procesar-medios.mjs`.
3. Revisa la ficha de la obra con `npm run dev`.

Los originales y los videos comprimidos no se suben a git. Los videos se sirven desde el dominio de medios en R2 (`VITE_MEDIA_BASE_URL`); sin esa variable, en local se cargan desde `public/`.

## Portada y animación

- **Vuelo:** cada toma de dron es un video (`public/recorrido/v2/*.clip`) que se dibuja fotograma a fotograma según el scroll (`clip.ts`). Se generan con `node scripts/generar-vuelo.mjs v2` a partir de los originales de `fotos-fuente/` (requiere ffmpeg).
- **Respaldo:** si el navegador no puede decodificarlos, el equipo va lento o está activo el ahorro de datos, se usan los fotogramas sueltos de `public/recorrido/v1/`.
- **Caché:** las dos carpetas se guardan un año en el navegador. Si cambian, se publican con otro número de versión y se actualizan `CLIPS` o `FRAMES` en `frames.ts` (y la precarga de `index.html`).
- **Carga:** la primera toma baja al terminar de cargar la página; las demás, cuando alguien empieza a recorrerla. Las escenas de abajo no se calculan hasta que la portada está pintada (`src/utils/deferredScenes.ts`).
- **Maqueta 3D:** se descarga al acercarse a ella. Sin WebGL, la sección se muestra en una versión sin 3D.
- Una sola curva de animación en toda la web (utilidad `ease-garam` en `src/index.css`).
- Gesto "cortina": las fotos grandes con el atributo `data-curtain` se abren de abajo arriba al entrar en pantalla (`src/utils/curtain.ts`). Sin JavaScript o con movimiento reducido se ven enteras.
- Todo el texto está en el HTML prerenderizado; el movimiento reducido se resuelve con variantes CSS (`motion-reduce:`) para que la hidratación coincida.

## Contenido y SEO

`src/data/portfolioData.ts` es la única fuente de las obras y los servicios. En cada `npm run build`:

- Se valida con los esquemas de `src/data/schema.ts`. El build falla si una obra no cumple (por ejemplo, un estatus fuera de la lista o un `id` repetido) o si una imagen referenciada no existe en `public/`. Un video ausente solo genera un aviso, porque los videos se alojan fuera de git.
- Se generan desde `src/data/seo.ts`, y no se editan a mano: el canonical, `og:url` y las imágenes para redes de `index.html`, el JSON-LD, `robots.txt`, `sitemap.xml` y `llms.txt`. El dominio está en `SITE_URL`.
- Cada obra tiene su página, `/proyectos/<id>/`, generada en el build con la ficha abierta, su título, descripción, canonical, imagen para redes y JSON-LD (`WebPage` y migas de pan). Al abrir una ficha en el sitio, la URL cambia a la de la obra y Atrás la cierra. Las rutas están en `src/data/routes.ts`.
- Una dirección que no existe responde 404 con `404.html`, fuera de los buscadores. En desarrollo todas las direcciones salen de `index.html`.
- Los estilos van dentro del HTML de cada página para que el primer pintado no espere otra descarga.
- `public/_headers` marca con `X-Robots-Tag: noindex` las URL de `workers.dev`, para que solo se indexe `www.garamconstructores.com`.

## Privacidad

- La política está en `/privacidad/` (`src/pages/PrivacyPage.tsx`). Actualízala si cambia lo que se guarda o a qué proveedor se envía.
- Un cron diario borra de D1 las solicitudes con más de 24 meses (`src/server/retention.ts`). El plazo se cambia en `src/shared/privacy.ts` y la política lo toma de ahí. Los avisos que ya están en el buzón de correo se borran a mano.

## Clave de administración

- `/api/leads/export` y `/api/eventos/resumen` exigen la cabecera `x-admin-key`. La clave se compara en tiempo constante y cada IP tiene unos 10 intentos por minuto.
- Usa una clave aleatoria larga, por ejemplo `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- **Rotación:** cámbiala cada 6 meses o de inmediato si alguien que la conocía deja el equipo. Carga la nueva con `npx cf workers secrets update ADMIN_API_KEY --worker garam-web --type secret_text --text "<nueva clave>"` (el valor queda en el historial de la terminal: bórralo después) y entrégala solo a quien exporta prospectos. La anterior deja de funcionar en cuanto termina el cambio.

## Dependencias

- `package.json` fija versiones exactas (sin `^` ni `~`); `.npmrc` mantiene esa regla al instalar paquetes nuevos.
- En `dependencies` solo van los paquetes que llegan al Worker o al navegador. Vite, sus plugins y el resto de herramientas de build van en `devDependencies`.
- Auditoría de producción: `npm audit --omit=dev` debe dar 0 vulnerabilidades altas o críticas.
- `npm audit` completo incluye las herramientas de desarrollo, que no llegan a producción. Al 2026-12-30 da 0 vulnerabilidades.

## Despliegue

- El sitio y la API se despliegan como un Worker de Cloudflare con `npm run deploy`. Las claves de producción se cargan como secretos del Worker. Detalles en [docs/decisiones/0001-api-en-cloudflare-workers.md](docs/decisiones/0001-api-en-cloudflare-workers.md) y [docs/decisiones/0002-prospectos-en-d1.md](docs/decisiones/0002-prospectos-en-d1.md).
- **Cambio de versión:** `npm run conservar` descarga de la web publicada los archivos con hash de las versiones anteriores (lista en `/versiones.json`: la última siempre y el resto 30 días) para que una página ya abierta los siga encontrando. No despliegues sin ese paso. Además, un archivo inexistente responde 404 sin caché (`src/worker.ts`), y si a la página le falta un programa, espera y se recarga una vez (`index.html`).
- **Visitas:** Cloudflare Web Analytics se añade solo al servir la página (instalación automática de la zona). No pongas también su script en `index.html`: con los dos, no se cuenta la visita.
- La imagen para redes sociales es `public/og-image.jpg` (1200 × 630 px).

## Flujo de trabajo

- Trabaja en una rama por tarea y abre un pull request contra `main`.
- Cada PR y cada push a `main` pasan por la integración continua (`.github/workflows/ci.yml`): tipos, build con validación del contenido, pruebas y auditoría de dependencias de producción. Mergea solo con el check en verde.
- Dependabot (`.github/dependabot.yml`) abre cada lunes un PR con las actualizaciones menores y de parche agrupadas; las versiones mayores llegan por separado.
