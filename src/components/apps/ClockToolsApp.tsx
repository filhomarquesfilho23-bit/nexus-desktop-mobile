import React, {useEffect, useRef, useState} from 'react';
import {Clock, Flag, Pause, Play, RotateCcw, Timer} from 'lucide-react';
import {playSystemSound} from '../../utils/sound';
import {useOS} from '../../context/OSContext';

type ClockMode = 'world' | 'stopwatch' | 'timer';

const WORLD_ZONES = [
  {city: 'São Paulo', zone: 'America/Sao_Paulo'},
  {city: 'Nova York', zone: 'America/New_York'},
  {city: 'Londres', zone: 'Europe/London'},
  {city: 'Tóquio', zone: 'Asia/Tokyo'},
];

export const ClockToolsApp: React.FC = () => {
  const {settings, showToast} = useOS();
  const [mode, setMode] = useState<ClockMode>('world');
  const [now, setNow] = useState(() => new Date());

  // Stopwatch state
  const [swRunning, setSwRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const swLastRef = useRef<number>(0);

  // Timer state
  const [timerMinutes, setTimerMinutes] = useState(5);
  const [timerRemainingSec, setTimerRemainingSec] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    swLastRef.current = performance.now();
    const id = window.setInterval(() => {
      const curr = performance.now();
      const delta = curr - swLastRef.current;
      swLastRef.current = curr;
      setSwMs((prev) => prev + delta);
    }, 50);
    return () => window.clearInterval(id);
  }, [swRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playSystemSound('notify', settings.soundEnabled);
          showToast('Temporizador concluído!', 'success');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, settings.soundEnabled, showToast]);

  const formatSw = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 dark:bg-[#070B13] text-slate-900 dark:text-slate-100">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex items-center gap-2">
        {[
          {id: 'world' as const, label: 'Relógio Mundial', icon: Clock},
          {id: 'stopwatch' as const, label: 'Cronômetro', icon: Flag},
          {id: 'timer' as const, label: 'Temporizador', icon: Timer},
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`px-3 h-8 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
                mode === t.id
                  ? 'nexus-accent-soft nexus-accent-text border nexus-accent-border'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {mode === 'world' && (
          <div className="space-y-4">
            <div className="text-center py-4">
              <div className="text-4xl sm:text-5xl font-bold font-mono tracking-tight">
                {now.toLocaleTimeString('pt-BR')}
              </div>
              <div className="text-xs text-slate-500 mt-1 capitalize">
                {now.toLocaleDateString('pt-BR', {
                  weekday: 'long',
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WORLD_ZONES.map((z) => (
                <div
                  key={z.city}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                >
                  <span className="text-xs font-semibold">{z.city}</span>
                  <span className="text-sm font-mono nexus-accent-text">
                    {now.toLocaleTimeString('pt-BR', {
                      timeZone: z.zone,
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'stopwatch' && (
          <div className="flex flex-col items-center gap-5 py-4">
            <div className="text-5xl font-bold font-mono tracking-tight">{formatSw(swMs)}</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSwRunning((r) => !r)}
                className="px-5 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 inline-flex items-center gap-1.5"
              >
                {swRunning ? <Pause size={14} /> : <Play size={14} />}
                {swRunning ? 'Pausar' : 'Iniciar'}
              </button>
              <button
                type="button"
                disabled={!swRunning}
                onClick={() => setLaps((prev) => [swMs, ...prev])}
                className="px-4 h-10 rounded-xl text-xs font-medium bg-slate-200 dark:bg-white/10 disabled:opacity-40"
              >
                Volta
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwRunning(false);
                  setSwMs(0);
                  setLaps([]);
                }}
                aria-label="Zerar cronômetro"
                className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-white/10 flex items-center justify-center"
              >
                <RotateCcw size={14} />
              </button>
            </div>
            {laps.length > 0 && (
              <div className="w-full max-w-sm space-y-1.5">
                {laps.map((lap, idx) => (
                  <div
                    key={idx}
                    className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex justify-between text-xs font-mono"
                  >
                    <span className="text-slate-500">Volta {laps.length - idx}</span>
                    <span>{formatSw(lap)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {mode === 'timer' && (
          <div className="flex flex-col items-center gap-5 py-4">
            <div className="text-5xl font-bold font-mono tracking-tight">
              {formatTimer(timerRemainingSec)}
            </div>
            <div className="flex items-center gap-2">
              {[1, 5, 10, 25].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerMinutes(mins);
                    setTimerRemainingSec(mins * 60);
                  }}
                  className={`px-3 h-8 rounded-lg text-xs font-medium border ${
                    timerMinutes === mins && !timerRunning
                      ? 'nexus-accent-soft nexus-accent-text nexus-accent-border'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={timerRemainingSec === 0}
                onClick={() => setTimerRunning((r) => !r)}
                className="px-5 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                {timerRunning ? <Pause size={14} /> : <Play size={14} />}
                {timerRunning ? 'Pausar' : 'Iniciar Timer'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerRemainingSec(timerMinutes * 60);
                }}
                aria-label="Reiniciar temporizador"
                className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-white/10 flex items-center justify-center"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
