// Después de cf build: valida el contenido de portfolioData.ts, inserta el HTML
// renderizado, las etiquetas de SEO y el JSON-LD en el index.html que sube
// Cloudflare, escribe robots.txt, sitemap.xml y llms.txt, y borra el build de
// servidor. Uso: npm run build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Assets del Worker según la Build Output Specification de cf build.
const ASSETS = path.join(ROOT, '.cloudflare', 'output', 'v1', 'workers', 'default', 'assets');
const SSR_DIR = path.join(ROOT, 'dist-ssr');
const PUBLIC_DIR = path.join(ROOT, 'public');
const ROOT_PLACEHOLDER = '<div id="root"></div>';
const SEO_HEAD_PLACEHOLDER = '<!--seo-head-->';

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const ssr = await import(pathToFileURL(path.join(SSR_DIR, 'entry-server.js')).href);

// 1. Contenido: esquema Zod y archivos referenciados.
const errors = ssr.contentErrors();
const { images, videos } = ssr.contentMedia();
const missing = (paths) => paths.filter((p) => !fs.existsSync(path.join(PUBLIC_DIR, p)));
errors.push(...missing(images).map((p) => `Imagen inexistente en public/: ${p}`));
if (errors.length) fail(`El contenido de portfolioData.ts no es válido:\n- ${errors.join('\n- ')}`);
// Los videos se alojan fuera de git. En producción salen del dominio de medios (R2) y no deben
// estar en public/ (se publicarían duplicados en el Worker); sin dominio de medios solo se avisa si faltan.
if (ssr.mediaBaseUrl) {
  const enPublic = videos.filter((p) => fs.existsSync(path.join(PUBLIC_DIR, p)));
  for (const p of enPublic) console.warn(`Aviso: ${p} está en public/ y se publicaría duplicado; los videos se sirven desde ${ssr.mediaBaseUrl}`);
} else {
  for (const p of missing(videos)) console.warn(`Aviso: video inexistente en public/: ${p}`);
}

// 2. HTML prerenderizado, etiquetas de SEO y JSON-LD.
const indexPath = path.join(ASSETS, 'index.html');
const rawTemplate = fs.readFileSync(indexPath, 'utf8');
for (const placeholder of [ROOT_PLACEHOLDER, SEO_HEAD_PLACEHOLDER]) {
  if (!rawTemplate.includes(placeholder)) fail(`No se encontró ${placeholder} en ${indexPath}`);
}

const appHtml = ssr.render();
// Si el HTML no trae el titular principal, el sitio quedaría vacío para buscadores: falla el build.
if (!appHtml.includes('<h1')) fail('El HTML prerenderizado no contiene <h1>');

// "<" escapado para que el texto del JSON nunca pueda cerrar la etiqueta <script>.
const jsonLdScript = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const escapeAttr = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Cambia título y descripción de la plantilla (pestaña, buscadores y redes sociales).
const withMeta = (html, { title, description }) =>
  html
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
    .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, `$1${escapeAttr(description)}`)
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, `$1${escapeAttr(title)}`);

// Precarga del woff2 latino (redonda) de las fuentes del primer pantallazo, con el nombre con hash
// que le dio Vite. Si no aparece, solo se avisa: la fuente carga igual desde el CSS.
const ASSET_FILES = fs.existsSync(path.join(ASSETS, 'assets')) ? fs.readdirSync(path.join(ASSETS, 'assets')) : [];
const fontPreload = (family, style) => {
  const file = ASSET_FILES.find((f) => new RegExp(`^${family}-latin-wght-${style}-[\\w-]+\\.woff2$`).test(f));
  if (!file) console.warn(`Aviso: no se encontró el woff2 latino ${style} de ${family} en assets/; no se precarga`);
  return file ? `\n    <link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${file}">` : '';
};
const fontPreloads = fontPreload('host-grotesk', 'normal');

// Los estilos van dentro del HTML: el primer pintado no espera a una segunda descarga (en un
// teléfono con mala conexión, medio segundo). El archivo se conserva para el resto de cargas.
const withInlineStyles = (html) =>
  html.replace(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g, (_, href) => {
    const css = fs.readFileSync(path.join(ASSETS, href), 'utf8');
    if (css.includes('</style')) fail(`${href} no se puede incluir en el HTML`);
    return `<style>${css}</style>`;
  });

const renderPage = (html, { path: pagePath, image, jsonLd, appHtml: body }) =>
  html
    .replace(SEO_HEAD_PLACEHOLDER, `${ssr.buildHeadTags(pagePath, image)}\n    ${jsonLdScript(jsonLd)}${fontPreloads}`)
    .replace(ROOT_PLACEHOLDER, `<div id="root">${body}</div>`);

const template = withInlineStyles(rawTemplate);
fs.writeFileSync(indexPath, renderPage(template, { path: '/', jsonLd: ssr.buildJsonLd(), appHtml }));

const writePage = (pagePath, html) => {
  const outDir = path.join(ASSETS, ...pagePath.split('/').filter(Boolean));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html);
};

// Solo la portada enseña el vuelo al cargar: las demás páginas no precargan sus fotogramas.
const withoutFlightPreload = (html) => html.replace(/\s*<link rel="preload" as="image"[^>]*>/g, '');

// Una página por obra (/proyectos/<id>/index.html), con su ficha abierta en el HTML.
const pages = ssr.projectPages();
for (const page of pages) {
  const pageHtml = ssr.render(page.id);
  if (!pageHtml.includes(page.meta.title.split(' · ')[0])) fail(`La página de ${page.id} no contiene el nombre de la obra`);
  writePage(
    page.path,
    renderPage(withoutFlightPreload(withMeta(template, page.meta)), { path: page.path, image: page.image, jsonLd: page.jsonLd, appHtml: pageHtml }),
  );
}

// Política de privacidad: solo texto, así que no precarga la foto de la portada.
const privacy = ssr.privacyPage();
const privacyHtml = ssr.renderPrivacy();
if (!privacyHtml.includes('<h1')) fail('La página de privacidad no contiene <h1>');
writePage(
  privacy.path,
  renderPage(withoutFlightPreload(withMeta(template, privacy.meta)), {
    path: privacy.path,
    jsonLd: privacy.jsonLd,
    appHtml: privacyHtml,
  }),
);

// Error 404: fuera de los buscadores, sin dirección canónica ni datos estructurados.
const notFoundHtml = ssr.renderNotFound();
if (!notFoundHtml.includes('<h1')) fail('La página 404 no contiene <h1>');
fs.writeFileSync(
  path.join(ASSETS, '404.html'),
  withoutFlightPreload(withMeta(template, ssr.NOT_FOUND_META))
    .replace(SEO_HEAD_PLACEHOLDER, () => `<meta name="robots" content="noindex" />${fontPreloads}`)
    .replace(ROOT_PLACEHOLDER, () => `<div id="root">${notFoundHtml}</div>`),
);

// 3. Archivos para buscadores e IA.
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(ASSETS, 'robots.txt'), ssr.buildRobotsTxt());
fs.writeFileSync(path.join(ASSETS, 'sitemap.xml'), ssr.buildSitemap(today));
fs.writeFileSync(path.join(ASSETS, 'llms.txt'), ssr.buildLlmsTxt());

fs.rmSync(SSR_DIR, { recursive: true, force: true });
console.log(
  `Prerenderizado: ${path.relative(ROOT, indexPath)} (${Math.round(appHtml.length / 1024)} KB de HTML), ` +
    `${pages.length} páginas de obra, privacidad, ${images.length} imágenes verificadas, robots.txt, sitemap.xml y llms.txt`,
);
