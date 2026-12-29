import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { GaramLogo } from '../components/GaramLogo';
import { COMPANY_INFO } from '../data/portfolioData';
import { LEAD_RETENTION_MONTHS } from '../shared/privacy';

const { address, email } = COMPANY_INFO.contactInfo;
const LINK = 'font-semibold text-brand-ink underline decoration-brand-copper underline-offset-4 hover:text-brand-copper';

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-3">
    <h2 className="font-editorial text-2xl font-normal text-brand-ink sm:text-3xl">{title}</h2>
    {children}
  </section>
);

const List: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-brand-copper">
    {items.map((item, index) => (
      <li key={index}>{item}</li>
    ))}
  </ul>
);

/** Política de privacidad (/privacidad/). Si cambia lo que se guarda o a quién se envía, actualizarla. */
export const PrivacyPage: React.FC = () => (
  <div className="min-h-screen bg-brand-paper font-sans text-brand-ink">
    <header className="border-b border-brand-stone">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-6 px-4 py-5 sm:px-6">
        <a href="/" aria-label="GARAM Constructores, inicio">
          <GaramLogo variant="dark" size="md" />
        </a>
        <a href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Volver al sitio
        </a>
      </div>
    </header>

    <main className="mx-auto max-w-3xl space-y-10 px-4 py-12 text-base leading-relaxed text-brand-muted sm:px-6 sm:py-16">
      <div className="space-y-4">
        <h1 className="font-editorial text-4xl font-normal leading-tight tracking-tight text-brand-ink sm:text-5xl">
          Política de privacidad
        </h1>
        <p>Qué datos recoge este sitio, para qué se usan y cómo pedir que se corrijan o se borren.</p>
        <p className="text-sm">Última actualización: 29 de diciembre de 2026</p>
      </div>

      <Section title="Quién es responsable">
        <p>
          GARAM Constructores, con oficina en {address}. Para cualquier asunto sobre sus datos, escriba a{' '}
          <a href={`mailto:${email}`} className={LINK}>{email}</a>.
        </p>
      </Section>

      <Section title="Qué datos recogemos">
        <List
          items={[
            <><strong className="text-brand-ink">Solicitud de estudio de factibilidad:</strong> su nombre, el teléfono o correo que indique, los datos del proyecto (tipo, superficie, ubicación y plazo) y los comentarios que escriba.</>,
            <><strong className="text-brand-ink">Datos técnicos de la solicitud:</strong> la fecha, la dirección IP y la parte del sitio desde la que abrió el formulario.</>,
            <><strong className="text-brand-ink">Uso del sitio:</strong> contamos cuántas veces se abre una obra o el formulario, sin asociarlo a ninguna persona. También medimos visitas y rendimiento con Cloudflare Web Analytics, que no usa cookies.</>,
            <><strong className="text-brand-ink">Asesor con inteligencia artificial:</strong> si lo utiliza, sus mensajes se procesan para generar la respuesta y no se guardan en nuestra base de datos. No escriba en él datos personales.</>,
          ]}
        />
      </Section>

      <Section title="Para qué los usamos">
        <List
          items={[
            'Responder a su solicitud y preparar la propuesta que nos pide.',
            'Proteger el formulario frente a envíos automáticos y abusos.',
            'Saber qué partes del sitio resultan útiles y mejorarlas.',
          ]}
        />
        <p>
          Tratamos los datos de su solicitud porque usted nos da su consentimiento al enviarla. No los vendemos ni los
          usamos para enviarle publicidad.
        </p>
      </Section>

      <Section title="Quién más interviene">
        <p>Trabajamos con proveedores que procesan datos para que el sitio funcione, y pueden hacerlo fuera de Venezuela:</p>
        <List
          items={[
            <><strong className="text-brand-ink">Cloudflare:</strong> aloja el sitio y las solicitudes, envía el aviso a nuestro correo y comprueba que quien usa el formulario es una persona.</>,
            <><strong className="text-brand-ink">Google:</strong> gestiona el buzón donde recibimos las solicitudes, genera las respuestas del asesor y muestra el mapa si usted decide cargarlo.</>,
            <><strong className="text-brand-ink">WhatsApp:</strong> solo si elige escribirnos por ese medio, según sus propias condiciones.</>,
          ]}
        />
      </Section>

      <Section title="Cuánto tiempo los conservamos">
        <p>
          Las solicitudes se borran automáticamente de nuestra base de datos a los {LEAD_RETENTION_MONTHS} meses de recibirlas.
          Los mensajes de nuestro buzón y la documentación de los proyectos contratados se conservan mientras sean
          necesarios para atenderle o para cumplir obligaciones legales.
        </p>
      </Section>

      <Section title="Sus derechos">
        <p>
          Puede pedirnos en cualquier momento una copia de sus datos, que los corrijamos o que los borremos, y retirar su
          consentimiento. Escriba a <a href={`mailto:${email}`} className={LINK}>{email}</a> e indique, si la tiene, la
          referencia de su solicitud (GARAM-XXXXXXXX).
        </p>
      </Section>

      <Section title="Lo que se guarda en su navegador">
        <p>
          No usamos cookies de publicidad. Su navegador guarda si prefiere el modo claro u oscuro y copias de las obras que
          visita. Puede borrarlo todo desde la configuración de su navegador.
        </p>
      </Section>
    </main>
  </div>
);
