// Texto con el que se abre WhatsApp. Dice desde dónde escribe la persona y solo lo que ella ha
// indicado: los valores que el formulario trae puestos no se dan por elegidos.

export interface WhatsAppContext {
  /** Lugar de la web desde el que se abrió el formulario: hero, ficha:<id>, servicio:<slug>… */
  origin?: string;
  /** Nombre del proyecto (ficha) o del servicio desde el que se pidió. */
  subject?: string;
  /** Referencia de la solicitud, si ya se envió. */
  reference?: string | null;
  name?: string;
  /** Solo lo que la persona cambió; vacío si dejó lo que venía puesto. */
  projectType?: string;
  location?: string;
  area?: string;
  /** Pregunta que el asesor de la web no pudo responder. */
  question?: string;
}

function opening({ origin = '', subject }: WhatsAppContext): string {
  if (origin.startsWith('ficha:') && subject) {
    return `Vi el proyecto ${subject} en su web y me interesa una obra similar.`;
  }
  if (origin.startsWith('servicio:') && subject) {
    return `Vi en su web el servicio de ${subject.toLocaleLowerCase('es')} y quisiera más información.`;
  }
  switch (origin) {
    case 'hero':
      return 'Quisiera solicitar un estudio de factibilidad para mi proyecto.';
    case 'asesor':
      return 'Estuve usando el asesor de su web y quisiera hablar con una persona del equipo.';
    case 'header':
      return 'Estoy viendo su web y quisiera hablarles de un proyecto.';
    case 'footer':
      return 'Revisé sus obras en la web y quisiera conversar sobre un proyecto.';
    default:
      return 'Les escribo desde su web para hacerles una consulta.';
  }
}

export function whatsAppMessage(context: WhatsAppContext): string {
  const name = context.name?.trim();
  const greeting = name ? `Hola, soy ${name}.` : 'Hola.';
  if (context.reference) {
    return `${greeting} Acabo de enviar la solicitud ${context.reference} desde su web y quisiera darle seguimiento.`;
  }
  if (context.question?.trim()) {
    return `${greeting} Les escribo desde su web con esta consulta: ${context.question.trim().slice(0, 500)}`;
  }
  const details = [
    context.projectType && `Tipo de proyecto: ${context.projectType}.`,
    context.location && `Ubicación: ${context.location}.`,
    context.area?.trim() && `Superficie: ${context.area.trim()}.`,
  ].filter(Boolean);
  return [greeting, opening(context), ...details].join(' ');
}
