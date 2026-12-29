// El asesor recibe solo el final de la conversación. El navegador la recorta con
// recentChatHistory; si enviara más, el servidor la rechazaría y el chat dejaría de responder.
// Aparte de apiContracts.ts para no cargar Zod en el chat.
export const CHAT_HISTORY_MAX_MESSAGES = 10;
export const CHAT_HISTORY_MAX_CHARS = 4000;

export const recentChatHistory = (messages: ReadonlyArray<{ role: 'user' | 'assistant'; text: string }>) =>
  messages.slice(-CHAT_HISTORY_MAX_MESSAGES).map(({ role, text }) => ({ role, text: text.slice(0, CHAT_HISTORY_MAX_CHARS) }));
