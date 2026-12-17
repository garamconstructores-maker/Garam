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

  // Bindings declarados en cloudflare.config.ts.
  export const env: {
    DB: Parameters<typeof import('drizzle-orm/d1').drizzle>[0];
    RL_ASESOR?: RateLimit;
    RL_COTIZACION?: RateLimit;
    RL_ADMIN?: RateLimit;
    RL_EMBUDO?: RateLimit;
    GEMINI_API_KEY?: string;
    ADMIN_API_KEY?: string;
  };
}
