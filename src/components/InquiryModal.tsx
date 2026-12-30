import React, { useState, useRef, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { InquiryFormData, ProjectCategory } from '../types/portfolio';
import {
  X,
  CheckCircle2,
  MessageCircle,
  ArrowRight,
  ChevronDown,
  Loader2,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { leadSchema } from '../shared/apiContracts';
import { TURNSTILE_ACTION } from '../shared/turnstile';
import { buildWhatsAppUrl } from '../config';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useTurnstile } from '../hooks/useTurnstile';
import { PRIVACY_PATH } from '../data/routes';
import { track } from '../utils/track';
import { whatsAppMessage } from '../utils/whatsappMessage';

interface InquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedService?: string;
  origin?: string;
  /** Proyecto o servicio desde el que se pidió; se nombra en el mensaje de WhatsApp. */
  subject?: string;
}

type FieldErrorKey =
  | 'name'
  | 'phone'
  | 'email'
  | 'area'
  | 'timeline'
  | 'comments'
  | 'consent';

type FieldErrors = Partial<Record<FieldErrorKey, string>>;

const ROLES = [
  'Propietario / Inversionista Particular',
  'Estudio de Arquitectura / Diseñador',
  'Promotor Inmobiliario / Desarrolladora',
  'Director de Operaciones / Corporativo',
];

const PROJECT_TYPES: { value: ProjectCategory; label: string }[] = [
  { value: 'Residencial', label: 'Residencial de Lujo (Unifamiliar / Edificio)' },
  { value: 'Comercial', label: 'Comercial (Restaurante / Retail / Sede de Marca)' },
  { value: 'Corporativo', label: 'Corporativo (Fit-Out / Oficinas / Torre)' },
  { value: 'Salud / Especializada', label: 'Salud & Hospitalario (Clínica / Quirófano)' },
  { value: 'Urbanismo', label: 'Urbanismo & Movimiento de Tierra (Terrazas)' },
];

/** Lo que recibe el equipo cuando la persona deja un dato opcional en blanco. */
const NOT_SPECIFIED = 'Sin indicar';

const initialComments = (origin: string, subject?: string) => {
  if (!subject) return '';
  if (origin.startsWith('ficha:')) return `Me interesa una obra similar a ${subject}.`;
  return `Me interesa el servicio de ${subject.toLocaleLowerCase('es')}.`;
};

const LOCATIONS = [
  'Altamira / La Castellana / Country Club',
  'Valle Arriba / Las Mercedes / El Rosal',
  'Galipán / Parque Nacional El Ávila',
  'Otras zonas de Caracas / Gran Caracas',
  'Interior del país / Otra ubicación',
];

export const InquiryModal: React.FC<InquiryModalProps> = ({
  isOpen,
  onClose,
  preselectedService,
  origin = 'sitio',
  subject,
}) => {
  const [clientRole, setClientRole] = useState('');
  const [formData, setFormData] = useState<InquiryFormData>({
    name: '',
    email: '',
    phone: '',
    company: '',
    // Nada viene elegido: lo que llega al equipo es lo que la persona indicó.
    projectType: PROJECT_TYPES.find((t) => t.value === preselectedService)?.value ?? '',
    location: '',
    estimatedArea: '',
    targetTimeline: '',
    comments: initialComments(origin, subject),
  });
  const [consent, setConsent] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const detailsCount = [
    clientRole,
    formData.projectType,
    formData.location,
    formData.estimatedArea.trim(),
    formData.targetTimeline.trim(),
  ].filter(Boolean).length;

  const [submitting, setSubmitting] = useState(false);
  const [successRef, setSuccessRef] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const areaInputRef = useRef<HTMLInputElement | null>(null);
  const timelineInputRef = useRef<HTMLInputElement | null>(null);
  const commentsInputRef = useRef<HTMLTextAreaElement | null>(null);
  const consentInputRef = useRef<HTMLInputElement | null>(null);

  const shouldReduceMotion = useReducedMotion();

  useAccessibleDialog(isOpen, dialogRef, onClose);
  const turnstile = useTurnstile(TURNSTILE_ACTION);

  useEffect(() => {
    if (isOpen) track('formulario_iniciado', origin);
  }, [isOpen, origin]);

  if (!isOpen) return null;

  const buildPayload = (
    nextFormData: InquiryFormData = formData,
    nextConsent: boolean = consent
  ) => ({
    name: nextFormData.name,
    email: nextFormData.email,
    phone: nextFormData.phone,
    // Opcionales para el visitante: el equipo ve que no los indicó.
    service: nextFormData.projectType || NOT_SPECIFIED,
    area: nextFormData.estimatedArea.trim() || NOT_SPECIFIED,
    location: nextFormData.location || NOT_SPECIFIED,
    timeline: nextFormData.targetTimeline.trim() || NOT_SPECIFIED,
    comments: [
      nextFormData.company,
      clientRole,
      nextFormData.comments,
    ]
      .filter(Boolean)
      .join(' · '),
    origin,
    consent: nextConsent,
  });

  const extractZodErrors = (payload: ReturnType<typeof buildPayload>): FieldErrors => {
    const parsed = leadSchema.safeParse(payload);
    if (parsed.success) return {};

    const flattened = parsed.error.flatten().fieldErrors;
    const errors: FieldErrors = {};

    const keys: FieldErrorKey[] = [
      'name',
      'phone',
      'email',
      'area',
      'timeline',
      'comments',
      'consent',
    ];

    for (const key of keys) {
      const msg = flattened[key]?.[0];
      if (msg) {
        errors[key] = msg;
      }
    }

    // If neither email nor phone was provided, clarify both contact fields visually
    if (!payload.email.trim() && !payload.phone.trim() && errors.email) {
      errors.phone = errors.phone || 'Indica teléfono o correo electrónico.';
    }

    return errors;
  };

  const handleFieldChange = <K extends keyof InquiryFormData>(
    field: K,
    value: InquiryFormData[K],
    errorKey?: FieldErrorKey
  ) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);
    setSubmitError(null);

    if (hasAttemptedSubmit) {
      setFieldErrors(extractZodErrors(buildPayload(updated, consent)));
    } else if (errorKey && fieldErrors[errorKey]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[errorKey];
        if (errorKey === 'email' || errorKey === 'phone') {
          delete next.email;
          delete next.phone;
        }
        return next;
      });
    }
  };

  const handleFieldBlur = (errorKey: FieldErrorKey) => {
    const nextErrors = extractZodErrors(buildPayload());
    if (nextErrors[errorKey]) {
      setFieldErrors((prev) => ({ ...prev, [errorKey]: nextErrors[errorKey] }));
    } else if (fieldErrors[errorKey]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[errorKey];
        return next;
      });
    }
  };

  const focusFirstInvalidField = (errors: FieldErrors) => {
    // Un campo plegado no puede recibir el foco: se despliega antes.
    if (errors.area || errors.timeline) flushSync(() => setShowDetails(true));
    const order: Array<[FieldErrorKey, React.RefObject<HTMLElement | null>]> = [
      ['name', nameInputRef],
      ['phone', phoneInputRef],
      ['email', emailInputRef],
      ['area', areaInputRef],
      ['timeline', timelineInputRef],
      ['comments', commentsInputRef],
      ['consent', consentInputRef],
    ];

    for (const [key, ref] of order) {
      if (errors[key] && ref.current) {
        ref.current.focus();
        break;
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setHasAttemptedSubmit(true);
    setSubmitError(null);

    const payload = buildPayload();
    const errors = extractZodErrors(payload);

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError('Por favor corrige los campos señalados antes de enviar.');
      focusFirstInvalidField(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const turnstileToken = turnstile.enabled ? await turnstile.getToken() : undefined;
      if (turnstileToken === '' && turnstile.needsInteraction.current) {
        // No es un fallo: falta que la persona marque la casilla. Se conserva la verificación en curso.
        setSubmitError('Falta un paso: marque la casilla «Verifique que es un ser humano» y pulse de nuevo «Enviar solicitud».');
        turnstile.containerRef.current?.scrollIntoView({ block: 'center' });
        return;
      }
      if (turnstileToken === '') {
        throw new Error('No pudimos completar la verificación de seguridad. Inténtelo de nuevo o escríbanos por WhatsApp.');
      }
      const response = await fetch('/api/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, turnstileToken }),
      });

      const data = await response.json();
      if (!response.ok || !data.success || !data.referenceId) {
        if (data.fields && typeof data.fields === 'object') {
          const serverFieldErrors: FieldErrors = {};
          for (const key of ['name', 'phone', 'email', 'area', 'timeline', 'comments', 'consent'] as FieldErrorKey[]) {
            const msg = data.fields[key]?.[0];
            if (msg) serverFieldErrors[key] = msg;
          }
          if (Object.keys(serverFieldErrors).length > 0) {
            setFieldErrors(serverFieldErrors);
            if (serverFieldErrors.area || serverFieldErrors.timeline) setShowDetails(true);
          }
        }
        throw new Error(data.error || 'No pudimos registrar la solicitud.');
      }
      setSuccessRef(data.referenceId);
      track('solicitud_enviada', origin);
    } catch (err) {
      console.error('Error submitting inquiry:', err);
      turnstile.reset();
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'No pudimos registrar la solicitud. Intente nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyRef = async () => {
    if (!successRef || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(successRef);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2200);
    } catch {
      // Clipboard write unavailable in restricted context
    }
  };

  const whatsAppDirectMessage = encodeURIComponent(
    whatsAppMessage({
      origin,
      subject,
      reference: successRef,
      name: formData.name,
      // El tipo heredado de la obra no lo eligió la persona.
      projectType: formData.projectType === preselectedService ? undefined : formData.projectType,
      location: formData.location,
      area: formData.estimatedArea,
    })
  );
  const whatsAppDirectUrl = buildWhatsAppUrl(whatsAppDirectMessage);

  const inputBaseClass =
    // 16 px: por debajo, iOS amplía la página al enfocar el campo.
    'w-full min-h-12 px-3 py-2.5 bg-brand-paper rounded-md border text-base text-brand-ink placeholder:text-brand-muted focus:bg-white focus:outline-none transition-all';
  const getInputStateClass = (hasError?: string) =>
    hasError
      ? 'border-red-500/80 ring-2 ring-red-500/15 focus:border-red-600'
      : 'border-brand-stone focus:border-brand-ink focus-visible:ring-2 focus-visible:ring-brand-copper/40';

  return (
    <div
      onClick={submitting ? undefined : onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md overflow-y-auto animate-fade-in font-sans cursor-pointer"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inquiry-modal-title"
        aria-busy={submitting}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-white rounded-2xl overflow-clip my-auto cursor-default shadow-2xl border border-brand-stone max-h-[92vh] flex flex-col focus:outline-none"
      >
        {/* Top indeterminate progress indicator while submitting */}
        {submitting && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 z-30 overflow-hidden bg-brand-stone/60"
          >
            <motion.div
              className="h-full w-1/2 bg-gradient-to-r from-brand-copper via-brand-copper-light to-brand-ink"
              initial={{ x: '-100%' }}
              animate={{ x: '220%' }}
              transition={{
                repeat: Infinity,
                duration: shouldReduceMotion ? 0.01 : 1.15,
                ease: 'easeInOut',
              }}
            />
          </div>
        )}

        {/* Header */}
        <div className="bg-brand-paper px-5 py-4 sm:px-8 sm:py-6 flex items-start justify-between border-b border-brand-stone shrink-0">
          <div className="space-y-1.5">
            <h2
              id="inquiry-modal-title"
              className="font-editorial text-[1.75rem] leading-tight font-normal tracking-tight text-brand-ink text-balance sm:text-4xl"
            >
              Solicitar estudio de factibilidad
            </h2>
            <p className="text-sm text-brand-muted leading-relaxed">
              Análisis de alcance, tiempos y viabilidad constructiva de su proyecto.
            </p>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="-mr-2 -mt-1 inline-flex size-11 items-center justify-center text-brand-muted hover:text-brand-ink hover:bg-white rounded-md transition-colors cursor-pointer shrink-0 ml-3 disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-8 overflow-y-auto space-y-6">
          <AnimatePresence mode="wait">
            {successRef ? (
              <motion.div
                key="success-view"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6 text-center py-4"
              >
                <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-700/40 rounded-xl flex items-center justify-center mx-auto shadow-xs ring-4 ring-emerald-500/10">
                  <CheckCircle2 className="w-9 h-9" />
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                    Solicitud confirmada
                  </div>
                  <h3 className="font-editorial text-3xl font-normal tracking-tight text-brand-ink">
                    Solicitud de estudio de factibilidad registrada
                  </h3>
                  <p className="text-xs sm:text-sm text-brand-muted max-w-md mx-auto leading-relaxed">
                    Su solicitud ha sido asignada a nuestra{' '}
                    <strong className="text-brand-ink">Dirección de Obra y Gerencia Técnica</strong>. Un ingeniero o arquitecto senior de GARAM se comunicará directamente para coordinar la visita preliminar.
                  </p>
                </div>

                <div className="max-w-md mx-auto rounded-2xl bg-brand-paper border border-brand-stone p-4 text-left space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-brand-stone text-xs font-mono">
                    <div>
                      <span className="text-brand-muted">Expediente: </span>
                      <span className="font-bold text-brand-ink">{successRef}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyRef}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-brand-stone bg-white text-xs font-sans font-semibold text-brand-ink hover:border-brand-ink/40 transition-colors cursor-pointer"
                    >
                      {copiedRef ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-brand-copper" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    <div>
                      <dt className="text-brand-muted">Tipología</dt>
                      <dd className="font-semibold text-brand-ink">{formData.projectType || NOT_SPECIFIED}</dd>
                    </div>
                    <div>
                      <dt className="text-brand-muted">Superficie</dt>
                      <dd className="font-semibold text-brand-ink font-mono tabular-nums">
                        {formData.estimatedArea.trim() || NOT_SPECIFIED}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-brand-muted">Ubicación</dt>
                      <dd className="font-semibold text-brand-ink">{formData.location || NOT_SPECIFIED}</dd>
                    </div>
                  </dl>
                </div>

                <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <a
                    href={whatsAppDirectUrl}
                    onClick={() => track('whatsapp_click', origin)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto px-6 py-3 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Confirmar por WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setSuccessRef(null);
                      onClose();
                    }}
                    className="w-full sm:w-auto px-6 py-3 rounded-md bg-brand-ink text-white text-xs font-semibold hover:bg-brand-ink/90 transition-all shadow-sm cursor-pointer"
                  >
                    Volver al portafolio
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="inquiry-form"
                noValidate
                onSubmit={handleSubmit}
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-5 text-xs font-sans"
              >
                {submitting && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="p-3.5 rounded-xl bg-brand-paper border border-brand-copper/40 text-brand-ink text-xs flex items-center gap-2.5"
                  >
                    <Loader2 className="w-4 h-4 text-brand-copper animate-spin shrink-0" />
                    <span>
                      Enviando su solicitud…
                    </span>
                  </div>
                )}

                <fieldset
                  disabled={submitting}
                  className={`space-y-5 transition-opacity duration-200 ${
                    submitting ? 'opacity-70 pointer-events-none' : 'opacity-100'
                  }`}
                >
                  {/* Datos de Contacto Directo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="inquiry-name"
                        className="font-semibold text-brand-ink text-sm block"
                      >
                        Nombre completo
                      </label>
                      <input
                        id="inquiry-name"
                        ref={nameInputRef}
                        type="text"
                        autoComplete="name"
                        value={formData.name}
                        onChange={(e) =>
                          handleFieldChange('name', e.target.value, 'name')
                        }
                        onBlur={() => handleFieldBlur('name')}
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={
                          fieldErrors.name ? 'inquiry-name-error' : undefined
                        }
                        placeholder="Nombre y apellido"
                        className={`${inputBaseClass} ${getInputStateClass(
                          fieldErrors.name
                        )}`}
                      />
                      {fieldErrors.name && (
                        <p
                          id="inquiry-name-error"
                          role="alert"
                          className="text-sm text-red-600 dark:text-red-400 font-medium"
                        >
                          {fieldErrors.name}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="inquiry-phone"
                        className="font-semibold text-brand-ink text-sm block"
                      >
                        Teléfono o WhatsApp
                      </label>
                      <input
                        id="inquiry-phone"
                        ref={phoneInputRef}
                        type="tel"
                        autoComplete="tel"
                        value={formData.phone}
                        onChange={(e) =>
                          handleFieldChange('phone', e.target.value, 'phone')
                        }
                        onBlur={() => handleFieldBlur('phone')}
                        aria-invalid={Boolean(fieldErrors.phone)}
                        aria-describedby={
                          fieldErrors.phone ? 'inquiry-phone-error' : undefined
                        }
                        placeholder="+58 412 000 0000"
                        className={`${inputBaseClass} ${getInputStateClass(
                          fieldErrors.phone
                        )}`}
                      />
                      {fieldErrors.phone && (
                        <p
                          id="inquiry-phone-error"
                          role="alert"
                          className="text-sm text-red-600 dark:text-red-400 font-medium"
                        >
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="inquiry-email"
                        className="font-semibold text-brand-ink text-sm block"
                      >
                        Correo electrónico
                      </label>
                      <input
                        id="inquiry-email"
                        ref={emailInputRef}
                        type="email"
                        autoComplete="email"
                        value={formData.email}
                        onChange={(e) =>
                          handleFieldChange('email', e.target.value, 'email')
                        }
                        onBlur={() => handleFieldBlur('email')}
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={
                          fieldErrors.email ? 'inquiry-email-error' : undefined
                        }
                        placeholder="contacto@empresa.com"
                        className={`${inputBaseClass} ${getInputStateClass(
                          fieldErrors.email
                        )}`}
                      />
                      {fieldErrors.email && (
                        <p
                          id="inquiry-email-error"
                          role="alert"
                          className="text-sm text-red-600 dark:text-red-400 font-medium"
                        >
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="-mt-2 text-sm text-brand-muted">Basta con un teléfono o un correo.</p>

                  {/* Notas del Proyecto */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="inquiry-comments"
                      className="font-semibold text-brand-ink text-sm block"
                    >
                      Cuéntenos del terreno o la obra (opcional)
                    </label>
                    <textarea
                      id="inquiry-comments"
                      ref={commentsInputRef}
                      rows={3}
                      value={formData.comments}
                      onChange={(e) =>
                        handleFieldChange('comments', e.target.value, 'comments')
                      }
                      onBlur={() => handleFieldBlur('comments')}
                      aria-invalid={Boolean(fieldErrors.comments)}
                      aria-describedby={
                        fieldErrors.comments ? 'inquiry-comments-error' : undefined
                      }
                      placeholder="Zona, metros aproximados, si ya hay planos…"
                      className={`${inputBaseClass} ${getInputStateClass(
                        fieldErrors.comments
                      )}`}
                    />
                    {fieldErrors.comments && (
                      <p
                        id="inquiry-comments-error"
                        role="alert"
                        className="text-sm text-red-600 dark:text-red-400 font-medium"
                      >
                        {fieldErrors.comments}
                      </p>
                    )}
                  </div>

                  {/* Lo opcional va plegado: no debe retrasar el contacto */}
                  <div className="border-y border-brand-stone">
                    <button
                      type="button"
                      aria-expanded={showDetails}
                      aria-controls="inquiry-details"
                      onClick={() => setShowDetails((open) => !open)}
                      className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 py-2 text-left text-sm font-semibold text-brand-ink hover:text-brand-copper"
                    >
                      <span>
                        Añadir detalles del proyecto{' '}
                        <span className="font-normal text-brand-muted">
                          ({detailsCount === 0 ? 'opcional' : detailsCount === 1 ? '1 indicado' : `${detailsCount} indicados`})
                        </span>
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${showDetails ? 'rotate-180' : ''}`}
                      />
                    </button>
                    <div id="inquiry-details" hidden={!showDetails} className="space-y-5 pb-5 pt-1">
                      {/* Selector de Rol del Cliente */}
                      <div className="space-y-2">
                        <div id="inquiry-role-label" className="text-sm font-semibold text-brand-ink">
                          Perfil de quien consulta
                        </div>
                        <div role="group" aria-labelledby="inquiry-role-label" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {ROLES.map((role) => (
                            <button
                              key={role}
                              type="button"
                              aria-pressed={clientRole === role}
                              onClick={() => setClientRole((current) => (current === role ? '' : role))}
                              className={`min-h-11 px-3 py-2 rounded-md border text-left text-sm font-medium transition-all cursor-pointer ${
                                clientRole === role
                                  ? 'border-brand-ink bg-brand-ink text-white shadow-xs font-semibold'
                                  : 'border-brand-stone bg-white text-brand-muted hover:border-brand-ink/40 hover:text-brand-ink'
                              }`}
                            >
                              {role}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Tipología y Ubicación */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="inquiry-project-type"
                            className="font-semibold text-brand-ink text-sm block"
                          >
                            Tipo de proyecto
                          </label>
                          <select
                            id="inquiry-project-type"
                            value={formData.projectType}
                            onChange={(e) =>
                              handleFieldChange(
                                'projectType',
                                e.target.value as ProjectCategory | ''
                              )
                            }
                            className={`${inputBaseClass} ${getInputStateClass()} font-medium`}
                          >
                            <option value="">Seleccione un tipo</option>
                            {PROJECT_TYPES.map((type) => (
                              <option key={type.value} value={type.value}>
                                {type.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="inquiry-location"
                            className="font-semibold text-brand-ink text-sm block"
                          >
                            <span>Ubicación de la obra</span>
                          </label>
                          <select
                            id="inquiry-location"
                            value={formData.location}
                            onChange={(e) =>
                              handleFieldChange('location', e.target.value)
                            }
                            className={`${inputBaseClass} ${getInputStateClass()} font-medium`}
                          >
                            <option value="">Seleccione una zona</option>
                            {LOCATIONS.map((loc) => (
                              <option key={loc} value={loc}>
                                {loc}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Metraje y Cronograma */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="inquiry-area"
                            className="font-semibold text-brand-ink text-sm block"
                          >
                            Superficie estimada
                          </label>
                          <input
                            id="inquiry-area"
                            ref={areaInputRef}
                            type="text"
                            value={formData.estimatedArea}
                            onChange={(e) =>
                              handleFieldChange('estimatedArea', e.target.value, 'area')
                            }
                            onBlur={() => handleFieldBlur('area')}
                            aria-invalid={Boolean(fieldErrors.area)}
                            aria-describedby={
                              fieldErrors.area ? 'inquiry-area-error' : undefined
                            }
                            placeholder="Ej. 1.250 m² o Parcela de 3.000 m²"
                            className={`${inputBaseClass} ${getInputStateClass(
                              fieldErrors.area
                            )}`}
                          />
                          {fieldErrors.area && (
                            <p
                              id="inquiry-area-error"
                              role="alert"
                              className="text-sm text-red-600 dark:text-red-400 font-medium"
                            >
                              {fieldErrors.area}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="inquiry-timeline"
                            className="font-semibold text-brand-ink text-sm block"
                          >
                            <span>Inicio estimado</span>
                          </label>
                          <input
                            id="inquiry-timeline"
                            ref={timelineInputRef}
                            type="text"
                            value={formData.targetTimeline}
                            onChange={(e) =>
                              handleFieldChange(
                                'targetTimeline',
                                e.target.value,
                                'timeline'
                              )
                            }
                            onBlur={() => handleFieldBlur('timeline')}
                            aria-invalid={Boolean(fieldErrors.timeline)}
                            aria-describedby={
                              fieldErrors.timeline ? 'inquiry-timeline-error' : undefined
                            }
                            placeholder="Ej. Inmediato / En 6 meses / Sin fecha"
                            className={`${inputBaseClass} ${getInputStateClass(
                              fieldErrors.timeline
                            )}`}
                          />
                          {fieldErrors.timeline && (
                            <p
                              id="inquiry-timeline-error"
                              role="alert"
                              className="text-sm text-red-600 dark:text-red-400 font-medium"
                            >
                              {fieldErrors.timeline}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="flex min-h-11 items-start gap-3 text-sm leading-relaxed text-brand-muted cursor-pointer">
                      <input
                        ref={consentInputRef}
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => {
                          const nextConsent = e.target.checked;
                          setConsent(nextConsent);
                          setSubmitError(null);
                          if (hasAttemptedSubmit) {
                            setFieldErrors(
                              extractZodErrors(buildPayload(formData, nextConsent))
                            );
                          } else if (fieldErrors.consent && nextConsent) {
                            setFieldErrors((prev) => {
                              const next = { ...prev };
                              delete next.consent;
                              return next;
                            });
                          }
                        }}
                        aria-invalid={Boolean(fieldErrors.consent)}
                        aria-describedby={
                          fieldErrors.consent ? 'inquiry-consent-error' : undefined
                        }
                        className="mt-0.5 size-5 shrink-0 accent-brand-ink cursor-pointer"
                      />
                      <span>
                        Acepto que GARAM use estos datos para contactarme sobre esta solicitud, según la{' '}
                        <a
                          href={PRIVACY_PATH}
                          target="_blank"
                          rel="noopener"
                          className="font-semibold text-brand-ink underline underline-offset-2"
                        >
                          política de privacidad<span className="sr-only"> (se abre en una pestaña nueva)</span>
                        </a>
                        .
                      </span>
                    </label>
                    {fieldErrors.consent && (
                      <p
                        id="inquiry-consent-error"
                        role="alert"
                        className="text-sm text-red-600 dark:text-red-400 font-medium pl-7"
                      >
                        {fieldErrors.consent}
                      </p>
                    )}
                  </div>
                </fieldset>

                {/* Verificación antibots: vacía salvo que Cloudflare pida intervenir */}
                <div ref={turnstile.containerRef} className="empty:hidden" />

                {/* Junto al botón: arriba del formulario no se vería al pulsar Enviar */}
                {submitError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 text-sm flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Bottom Actions */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3 w-full justify-end">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={onClose}
                      className="min-h-12 px-4 text-sm font-semibold text-brand-muted hover:text-brand-ink cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Cerrar
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 sm:flex-initial sm:min-w-[195px] min-h-12 px-5 sm:px-7 text-sm font-semibold rounded-md bg-brand-ink text-white hover:bg-brand-ink/90 transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-80 disabled:cursor-wait cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Registrando solicitud…</span>
                        </>
                      ) : (
                        <>
                          <span>Enviar solicitud</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-sm leading-relaxed text-brand-muted">
                    Después de enviar, el equipo de GARAM se comunicará con usted para coordinar la visita preliminar.
                  </p>

                  {/* Alternativa aparte y con menos peso: junto a Enviar se confundía con el envío */}
                  <p className="text-sm text-brand-muted">
                    ¿Prefiere no usar el formulario?{' '}
                    <a
                      href={whatsAppDirectUrl}
                      onClick={() => track('whatsapp_click', origin)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      <MessageCircle aria-hidden="true" className="w-3.5 h-3.5" />
                      Escríbanos por WhatsApp
                    </a>
                  </p>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
