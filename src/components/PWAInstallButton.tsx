import React, { useState } from 'react';
import { CheckCircle2, Download, Monitor, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'secondary',
  className = '',
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showWinGuide, setShowWinGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4" />
        Aplicativo Windows 11 Instalado
      </span>
    );
  }

  const baseStyle =
    variant === 'primary'
      ? 'bg-sky-600 hover:bg-sky-700 text-white border border-sky-700'
      : 'bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${baseStyle} ${className}`}
      >
        <Download className="w-4 h-4" />
        Instalar no Windows 11
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowWinGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${baseStyle} ${className}`}
      >
        <Monitor className="w-4 h-4" />
        Instalar no Windows 11
      </button>

      {showWinGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-guide-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Instalar LEITORA OFFICE no Windows 11
              </h3>
              <button
                type="button"
                onClick={() => setShowWinGuide(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 list-decimal pl-5">
              <li>
                Abra esta página no <strong>Microsoft Edge</strong> ou <strong>Google Chrome</strong> no seu computador com <strong>Windows 11</strong>.
              </li>
              <li>
                Clique no ícone <strong>Instalar aplicação</strong> na extremidade direita da barra de endereço (ou no menu <strong>Aplicações &gt; Instalar este site como uma aplicação</strong>).
              </li>
              <li>
                O <strong>LEITORA OFFICE</strong> ficará instalado no Menu Iniciar e no Ambiente de Trabalho do Windows 11 com todos os motores visuais 1:1 (PDF, DOCX, PPTX e Imagens) em cache offline completa.
              </li>
            </ol>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowWinGuide(false)}
                className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
