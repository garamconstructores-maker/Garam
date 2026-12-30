import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, Bot, User, MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../config';
import { track } from '../utils/track';
import { whatsAppMessage } from '../utils/whatsappMessage';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { PROJECTS } from '../data/portfolioData';
import { recentChatHistory } from '../shared/chatHistory';

interface AiConsultantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInquiry: () => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  time: string;
  /** Pregunta sin responder: se ofrece llevarla a WhatsApp. */
  unanswered?: string;
}

const UNAVAILABLE_TEXT = 'Ahora mismo no puedo responderle. Puede enviar esta misma pregunta a nuestro equipo por WhatsApp.';

export const AiConsultantDrawer: React.FC<AiConsultantDrawerProps> = ({
  isOpen,
  onClose,
  onOpenInquiry,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: `Bienvenido a GARAM Constructores. Soy su Asesor Técnico y Arquitectónico. Puedo orientarle sobre nuestras ${PROJECTS.length} obras documentadas y nuestros servicios de promoción, gerencia y construcción. ¿Qué le gustaría saber?`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useAccessibleDialog(isOpen, drawerRef, onClose);

  const quickPrompts = [
    'Detalles de Residencias Caroní',
    'Obras de urbanismo en Galipán',
    'Acabados de Tienda + Restaurante',
    'Obras médicas en Urgencias 9·11',
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (!isOpen) return;
    scrollToBottom();
  }, [messages, loading, isOpen]);

  if (!isOpen) return null;

  const handleSendMessage = async (textToSend?: string) => {
    const query = textToSend || inputMessage;
    if (!query.trim() || loading) return;

    const userTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMessages: ChatMessage[] = [
      ...messages,
      { role: 'user', text: query, time: userTime },
    ];

    setMessages(newMessages);
    if (!textToSend) setInputMessage('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat/consultant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          conversationHistory: recentChatHistory(newMessages.slice(1, -1)),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'El asesor técnico no está disponible.');
      }
      const assistantTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      if (data.reply) {
        setMessages([
          ...newMessages,
          { role: 'assistant', text: data.reply, time: assistantTime },
        ]);
      } else {
        setMessages([
          ...newMessages,
          {
            role: 'assistant',
            text: UNAVAILABLE_TEXT,
            time: assistantTime,
            unanswered: query,
          },
        ]);
      }
    } catch (err) {
      console.error('Error connecting to AI consultant:', err);
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          text: UNAVAILABLE_TEXT,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          unanswered: query,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Backdrop for click outside dismissal */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity cursor-pointer animate-fade-in"
      />

      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="consultant-drawer-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="fixed inset-y-0 right-0 z-10 w-full max-w-lg bg-white border-l border-brand-stone shadow-2xl flex flex-col justify-between animate-slide-left cursor-default focus:outline-none"
      >
        {/* Top Header */}
        <div className="bg-brand-paper text-brand-ink p-4 sm:p-6 flex items-center justify-between border-b border-brand-stone shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-ink text-white rounded-full">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold tracking-wider text-brand-muted uppercase">
                GARAM ASESOR TÉCNICO
              </div>
              <h2 id="consultant-drawer-title" className="font-editorial text-xl font-normal text-brand-ink">
                Inteligencia de Portafolio
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar asesor técnico"
            className="p-1.5 text-brand-muted hover:text-brand-ink hover:bg-white rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages Scroll Area */}
        <div
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 text-xs font-sans"
        >
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 bg-brand-ink text-white rounded-full flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`p-4 max-w-[85%] space-y-1 rounded-2xl ${
                  msg.role === 'user'
                    ? 'bg-brand-ink text-white'
                    : 'bg-brand-paper border border-brand-stone text-brand-ink'
                }`}
              >
                <div className="leading-relaxed whitespace-pre-line font-normal text-xs sm:text-[13px]">
                  {msg.text}
                </div>
                {msg.unanswered && (
                  <a
                    href={buildWhatsAppUrl(encodeURIComponent(whatsAppMessage({ question: msg.unanswered })))}
                    onClick={() => track('whatsapp_click', 'asesor')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-md bg-emerald-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
                  >
                    <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
                    Enviar mi pregunta por WhatsApp
                  </a>
                )}
                <div
                  className={`text-xs text-right pt-1 ${
                    msg.role === 'user' ? 'opacity-75' : 'text-brand-muted'
                  }`}
                >
                  {msg.time}
                </div>
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 bg-brand-paper border border-brand-stone text-brand-ink rounded-full flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 justify-start items-center text-xs text-brand-muted pt-2">
              <div className="w-7 h-7 bg-brand-ink text-white rounded-full flex items-center justify-center">
                <Bot className="w-4 h-4 animate-spin" />
              </div>
              <span>Analizando especificaciones de obra...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Prompts */}
        <div className="p-3 bg-brand-paper border-t border-brand-stone shrink-0">
          <div className="text-xs font-semibold text-brand-muted uppercase mb-2">
            Consultas rápidas:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                type="button"
                disabled={loading}
                onClick={() => handleSendMessage(qp)}
                className="disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1 bg-white hover:bg-brand-ink hover:text-white border border-brand-stone rounded-md text-xs text-brand-ink transition-all text-left cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <div className="p-4 bg-white border-t border-brand-stone space-y-2 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={2000}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              aria-label="Consulta técnica sobre obras o materiales"
              placeholder="Pregunte sobre materiales, obras o cotizaciones..."
              className="flex-1 p-2.5 bg-brand-paper rounded-md border border-brand-stone focus:border-brand-copper text-xs text-brand-ink placeholder:text-brand-muted focus:outline-none transition-all pl-3.5"
            />
            <button
              type="submit"
              disabled={loading || !inputMessage.trim()}
              aria-label="Enviar consulta"
              className="p-2.5 bg-brand-ink text-white rounded-md hover:opacity-90 disabled:opacity-50 transition-colors cursor-pointer"
              title="Enviar mensaje"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-brand-muted pt-1 px-1">
            <span>GARAM Consultor Técnico</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInquiry();
              }}
              className="text-brand-copper font-semibold underline hover:opacity-80 cursor-pointer"
            >
              Hablar con una persona
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
