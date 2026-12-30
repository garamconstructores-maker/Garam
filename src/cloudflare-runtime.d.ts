// Tipos mínimos de los módulos del runtime de Cloudflare que usa el Worker.
declare module 'cloudflare:node' {
  export function httpServerHandler(options: { port: number }): {
    fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>;
  };
}

declare module 'cloudflare:workers' {
  /** Binding de Rate Limiting de Cloudflare. */
  export interface RateLimit {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  }

  /** Binding de Email Sending de Cloudflare (formato estructurado). */
  export interface SendEmail {
    send(message: {
      from: { email: string; name: string };
      to: string;
      replyTo?: string;
      subject: string;
      text: string;
      html: string;
    }): Promise<{ messageId: string }>;
  }

  // Bindings declarados en cloudflare.config.ts.
  export const env: {
    ASSETS: { fetch(input: URL): Promise<Response> };
    DB: Parameters<typeof import('drizzle-orm/d1').drizzle>[0];
    EMAIL?: SendEmail;
    RL_ASESOR?: RateLimit;
    RL_COTIZACION?: RateLimit;
    RL_ADMIN?: RateLimit;
    RL_EMBUDO?: RateLimit;
    GEMINI_API_KEY?: string;
    ADMIN_API_KEY?: string;
    TURNSTILE_SECRET_KEY?: string;
  };
}
