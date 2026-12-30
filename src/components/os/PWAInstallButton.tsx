import React, {useState} from 'react';
import {Download, X} from 'lucide-react';
import {usePWAInstall} from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Instalar NEXUS como aplicativo"
        title="Instalar aplicativo (PWA)"
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 nexus-accent-bg text-slate-950 hover:opacity-90 ${
          compact ? 'min-w-[40px] min-h-[40px] px-2.5 text-xs' : 'px-4 py-2 text-sm min-h-[42px]'
        }`}
      >
        <Download size={15} />
        <span className={compact ? 'hidden md:inline' : ''}>Instalar PWA</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Como instalar no iOS"
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'min-w-[40px] min-h-[40px] px-2 text-xs' : 'px-3.5 py-2 text-sm min-h-[42px]'
          }`}
        >
          <Download size={15} />
          <span className={compact ? 'hidden md:inline' : ''}>Instalar</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-label="Instalar no iPhone ou iPad"
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
                  Instalar NEXUS no iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fechar instruções"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                <br />
                2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-xl py-2.5 text-sm font-semibold nexus-accent-bg text-slate-950"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
