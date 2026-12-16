import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'secondary',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showManualGuide, setShowManualGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4" />
        App Offline Instalado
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
        Instalar App Offline
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowManualGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${baseStyle} ${className}`}
      >
        <Smartphone className="w-4 h-4" />
        {isIOS ? 'Instalar no iPhone / iPad' : 'Instalar App Offline'}
      </button>

      {showManualGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-guide-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Instalar LEITORA OFFICE Offline
              </h3>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 list-decimal pl-5">
                <li>
                  Toque no botão <strong>Partilhar</strong> na barra inferior do Safari.
                </li>
                <li>
                  Desloque para baixo e escolha <strong>Adicionar ao Ecrã Principal</strong>.
                </li>
                <li>
                  Abra o ícone <strong>LEITORA</strong> no ecrã inicial para ler ficheiros mesmo sem Internet.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 list-decimal pl-5">
                <li>
                  No menu do navegador (Chrome, Edge ou Android), seleccione <strong>Instalar aplicação</strong> ou <strong>Adicionar ao ecrã inicial</strong>.
                </li>
                <li>
                  Todos os motores de leitura (PDF, DOCX, PPTX, TXT, Imagens) ficam guardados localmente no dispositivo.
                </li>
                <li>
                  Para computadores Windows, descarregue também o pacote nativo <strong>Windows 7–11</strong> na secção de transferências.
                </li>
              </ol>
            )}
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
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
