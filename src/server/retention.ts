// Borrado automático de las solicitudes antiguas (cron de cloudflare.config.ts).
// Los avisos que ya llegaron al buzón de correo no se borran desde aquí.
import { lt } from 'drizzle-orm';
import { LEAD_RETENTION_MONTHS } from '../shared/privacy.ts';
import { db } from './db/index.ts';
import { leads } from './db/schema.ts';

export async function deleteExpiredLeads(now = new Date()): Promise<number> {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - LEAD_RETENTION_MONTHS);
  const deleted = await db.delete(leads).where(lt(leads.createdAt, cutoff)).returning({ id: leads.id });
  console.log(`[RETENCIÓN] Solicitudes borradas por antigüedad: ${deleted.length}`);
  return deleted.length;
}
