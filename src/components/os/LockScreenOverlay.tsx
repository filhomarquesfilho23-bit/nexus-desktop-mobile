import React, {useEffect, useState} from 'react';
import {Delete, Lock, Unlock} from 'lucide-react';
import {useOS} from '../../context/OSContext';

export const LockScreenOverlay: React.FC = () => {
  const {isLocked, settings, unlockScreen} = useOS();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!isLocked) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [isLocked]);

  useEffect(() => {
    if (!isLocked) {
      setPin('');
      setError(false);
    }
  }, [isLocked]);

  if (!isLocked) return null;

  const hasPin = Boolean(settings.lockPin && settings.lockPin.length === 4);

  const handleDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(false);
    if (next.length === 4) {
      const ok = unlockScreen(next);
      if (!ok) {
        setError(true);
        window.setTimeout(() => setPin(''), 420);
      }
    }
  };

  const timeText = now.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
  const dateText = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div
      role="dialog"
      aria-label="Tela de bloqueio NEXUS"
      data-testid="lock-screen"
      className={`fixed inset-0 z-[260] text-slate-100 flex flex-col items-center justify-center p-6 select-none ${
        settings.wallpaperId === 'solar-system'
          ? 'bg-[#020409]/68 backdrop-blur-[3px]'
          : 'bg-[#04070E]/96 backdrop-blur-2xl'
      }`}
    >
      <div className="text-center mb-8">
        <div className="text-5xl sm:text-6xl font-display font-semibold font-mono tabular-nums tracking-tight">
          {timeText}
        </div>
        <div className="text-sm text-slate-400 capitalize mt-1">{dateText}</div>
      </div>

      {!hasPin ? (
        <div className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center nexus-accent-text">
            <Lock size={24} />
          </div>
          <p className="text-xs text-slate-400">Sessão bloqueada</p>
          <button
            type="button"
            onClick={() => unlockScreen('')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold nexus-accent-bg text-slate-950 hover:opacity-90 transition-opacity"
          >
            <Unlock size={16} />
            Desbloquear NEXUS
          </button>
        </div>
      ) : (
        <div className="w-full max-w-[260px] flex flex-col items-center">
          <p className="text-xs text-slate-300 mb-3">
            {error ? 'PIN incorreto. Tente novamente.' : 'Digite seu PIN de 4 dígitos'}
          </p>

          <div className="flex items-center gap-3 mb-6" aria-label="Indicador de PIN">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border transition-all ${
                  error
                    ? 'border-red-500 bg-red-500'
                    : idx < pin.length
                    ? 'nexus-accent-border-strong nexus-accent-bg scale-110'
                    : 'border-slate-600 bg-transparent'
                }`}
              />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5 w-full">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="h-14 rounded-2xl bg-[#0D1526] border border-slate-800 hover:border-sky-400/50 text-lg font-mono font-semibold active:scale-95 transition-all"
              >
                {digit}
              </button>
            ))}
            <div />
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-14 rounded-2xl bg-[#0D1526] border border-slate-800 hover:border-sky-400/50 text-lg font-mono font-semibold active:scale-95 transition-all"
            >
              0
            </button>
            <button
              type="button"
              aria-label="Apagar dígito do PIN"
              onClick={() => setPin((p) => p.slice(0, -1))}
              className="h-14 rounded-2xl bg-[#0D1526] border border-slate-800 hover:border-slate-600 flex items-center justify-center text-slate-300 active:scale-95 transition-all"
            >
              <Delete size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
