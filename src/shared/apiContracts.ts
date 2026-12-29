import { z } from 'zod';
import { CHAT_HISTORY_MAX_CHARS, CHAT_HISTORY_MAX_MESSAGES } from './chatHistory.ts';

const PHONE_PATTERN = /^[+\d\s().-]{7,32}$/;

export const leadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Ingresa tu nombre completo (mínimo 2 caracteres).')
      .max(120, 'El nombre no puede superar los 120 caracteres.'),
    email: z
      .string()
      .trim()
      .email('Ingresa un correo electrónico válido (ej. nombre@empresa.com).')
      .max(254, 'El correo electrónico es demasiado largo.')
      .optional()
      .or(z.literal('')),
    phone: z
      .string()
      .trim()
      .max(32, 'El teléfono no puede superar los 32 caracteres.')
      .refine(
        (val) =>
          val === '' ||
          (PHONE_PATTERN.test(val) && (val.match(/\d/g) || []).length >= 7),
        'Ingresa un teléfono válido con al menos 7 dígitos (ej. +58 412 000-0000).'
      )
      .optional()
      .or(z.literal('')),
    service: z
      .string()
      .trim()
      .min(2, 'Selecciona una tipología de proyecto.')
      .max(120),
    area: z
      .string()
      .trim()
      .min(1, 'Indica la superficie o metraje estimado.')
      .max(40, 'El metraje estimado es demasiado extenso.'),
    location: z
      .string()
      .trim()
      .min(2, 'Selecciona la ubicación estimada de la obra.')
      .max(160),
    timeline: z
      .string()
      .trim()
      .min(2, 'Indica un cronograma o fecha estimada.')
      .max(80, 'El cronograma no puede superar los 80 caracteres.'),
    comments: z
      .string()
      .trim()
      .max(2000, 'Los comentarios no pueden superar los 2.000 caracteres.')
      .optional()
      .default(''),
    // Desde dónde se abrió el formulario: hero, header, ficha:casa-am, servicio:promocion…
    origin: z.string().trim().regex(/^[a-z0-9:_-]{1,80}$/).optional(),
    consent: z
      .boolean()
      .refine((val) => val === true, {
        message: 'Debes autorizar el contacto de GARAM para procesar la solicitud.',
      }),
    // Verificación antibots de Cloudflare; el servidor la comprueba (src/server/turnstile.ts).
    turnstileToken: z.string().max(2048).optional(),
  })
  .refine((value) => Boolean(value.email || value.phone), {
    message: 'Indica al menos un correo electrónico o un teléfono de contacto.',
    path: ['email'],
  });

// Embudo de contacto: solo conteos por día, evento y origen; sin datos personales.
export const FUNNEL_EVENTS = [
  'ficha_abierta',
  'formulario_iniciado',
  'formulario_paso_2',
  'formulario_paso_3',
  'solicitud_enviada',
  'whatsapp_click',
  'recorrido_abierto',
] as const;

export const funnelEventSchema = z.object({
  event: z.enum(FUNNEL_EVENTS),
  origin: z.string().trim().regex(/^[a-z0-9:_-]{1,80}$/).optional(),
});

export const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(CHAT_HISTORY_MAX_CHARS),
      })
    )
    .max(CHAT_HISTORY_MAX_MESSAGES)
    .default([]),
});

export type LeadPayload = z.infer<typeof leadSchema>;
export type ChatPayload = z.infer<typeof chatSchema>;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
