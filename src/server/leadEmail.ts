// Contenido del correo que recibe GARAM con cada solicitud de cotización.
export const LEADS_EMAIL_FROM = 'avisos@garam.com.co';
export const LEADS_EMAIL_TO = 'contacto@garam.com.co';

export interface LeadEmailData {
  referenceId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  service: string;
  area: string;
  location: string;
  timeline: string;
  comments?: string | null;
  origin?: string | null;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// El asunto es una sola línea: se quitan saltos y caracteres de control del nombre.
const oneLine = (text: string) => text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();

export function buildLeadEmail(lead: LeadEmailData) {
  const rows = (
    [
      ['Referencia', lead.referenceId],
      ['Nombre', lead.name],
      ['Teléfono', lead.phone],
      ['Correo', lead.email],
      ['Tipo de proyecto', lead.service],
      ['Superficie', lead.area],
      ['Ubicación', lead.location],
      ['Plazo', lead.timeline],
      ['Comentarios', lead.comments],
      ['Llegó desde', lead.origin],
    ] as const
  ).filter((row): row is readonly [(typeof row)[0], string] => Boolean(row[1]));

  const replyHint = lead.email
    ? 'Responda a este correo para escribirle directamente.'
    : 'No dejó correo: contáctelo por teléfono.';

  return {
    from: { email: LEADS_EMAIL_FROM, name: 'Web GARAM' },
    to: LEADS_EMAIL_TO,
    ...(lead.email ? { replyTo: lead.email } : {}),
    subject: `Nueva solicitud de ${oneLine(lead.name)} · ${lead.referenceId}`,
    text: ['Nueva solicitud de cotización desde la web.', '', ...rows.map(([k, v]) => `${k}: ${v}`), '', replyHint].join('\n'),
    html:
      '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1d1b3a">' +
      '<h1 style="font-size:20px;color:#312e5f">Nueva solicitud de cotización</h1>' +
      '<table cellpadding="8" style="border-collapse:collapse">' +
      rows
        .map(
          ([k, v]) =>
            `<tr><th align="left" valign="top" style="border-bottom:1px solid #ddd">${k}</th>` +
            `<td style="border-bottom:1px solid #ddd;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`,
        )
        .join('') +
      `</table><p>${replyHint}</p></div>`,
  };
}
