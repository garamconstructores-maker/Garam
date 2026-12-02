import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { GaramLogo } from './GaramLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by GARAM ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-brand-paper flex items-center justify-center p-6 text-brand-ink font-sans">
          <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl border border-brand-stone p-8 text-center space-y-6">
            <div className="flex justify-center mb-2">
              <GaramLogo size="md" showSubtitles={true} />
            </div>

            <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/40 rounded-full flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-700/50 text-amber-600 dark:text-amber-300">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="font-editorial text-3xl font-normal tracking-tight text-brand-ink">
                Aviso de Rendimiento Técnico
              </h2>
              <p className="text-sm text-brand-muted leading-relaxed">
                Hemos detectado una anomalía momentánea en la interfaz. El equipo técnico ha sido notificado y sus datos de navegación están protegidos.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-ink text-white rounded-xl text-sm font-semibold hover:bg-brand-ink/90 transition-colors shadow-sm cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Recargar Plataforma
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-paper border border-brand-stone text-brand-ink rounded-xl text-sm font-semibold hover:bg-brand-stone/30 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Volver al Inicio
              </button>
            </div>

            <p className="text-xs text-brand-muted">
              GARAM Constructores &copy; {new Date().getFullYear()} &middot; Soporte de Ingeniería
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
