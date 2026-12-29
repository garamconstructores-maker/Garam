// Aviso por correo de cada solicitud de cotización, con el binding EMAIL de cloudflare.config.ts.
// La solicitud ya está guardada en D1 cuando se envía: si el correo falla, queda en los logs
// con su referencia y el visitante recibe igualmente su confirmación.
import { env } from 'cloudflare:workers';
import { buildLeadEmail, type LeadEmailData } from './leadEmail.ts';

// Un correo lento no debe dejar esperando a quien envió el formulario.
const SEND_TIMEOUT_MS = 5_000;

export async function notifyLead(lead: LeadEmailData): Promise<void> {
  if (!env.EMAIL) {
    console.error(`[AVISO NO ENVIADO] ${lead.referenceId}: falta el binding EMAIL`);
    return;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      env.EMAIL.send(buildLeadEmail(lead)),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`sin respuesta en ${SEND_TIMEOUT_MS} ms`)), SEND_TIMEOUT_MS);
      }),
    ]);
    console.log(`[AVISO ENVIADO] ${lead.referenceId}`);
  } catch (error) {
    const { code = '', message = String(error) } = (error ?? {}) as { code?: string; message?: string };
    console.error(`[AVISO NO ENVIADO] ${lead.referenceId}: ${code} ${message}`);
  } finally {
    clearTimeout(timer);
  }
}
