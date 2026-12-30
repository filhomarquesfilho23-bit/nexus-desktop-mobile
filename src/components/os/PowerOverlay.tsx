import React from 'react';
import {Power, RotateCcw} from 'lucide-react';
import {useOS} from '../../context/OSContext';

export const PowerOverlay: React.FC = () => {
  const {powerState, powerOn} = useOS();

  if (powerState === 'running') return null;

  if (powerState === 'restarting') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 z-[300] bg-[#04060B] text-slate-100 flex flex-col items-center justify-center gap-4 p-6"
      >
        <div className="w-12 h-12 rounded-2xl border border-sky-500/40 bg-sky-500/10 flex items-center justify-center nexus-accent-text">
          <RotateCcw size={22} className="animate-spin" />
        </div>
        <h1 className="text-lg font-display font-semibold tracking-tight">
          Reiniciando NEXUS DESKTOP MOBILE
        </h1>
        <p className="text-xs text-slate-400">Salvando sessão e preparando área de trabalho...</p>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Ambiente virtual desligado"
      className="fixed inset-0 z-[300] bg-[#03050A] text-slate-100 flex flex-col items-center justify-center gap-5 p-6 text-center"
    >
      <div className="w-16 h-16 rounded-2xl border border-slate-800 bg-[#0A0F1A] flex items-center justify-center text-slate-400">
        <Power size={28} />
      </div>
      <div>
        <h1 className="text-xl font-display font-semibold tracking-tight">
          NEXUS DESKTOP MOBILE desligado
        </h1>
        <p className="text-sm text-slate-400 mt-1.5 max-w-xs">
          Seus documentos e configurações permaneceram salvos neste dispositivo.
        </p>
      </div>
      <button
        type="button"
        onClick={powerOn}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm nexus-accent-bg text-slate-950 hover:opacity-90 transition-opacity"
      >
        <Power size={16} />
        Ligar ambiente virtual
      </button>
    </div>
  );
};
