import React, {useEffect, useState} from 'react';
import {Activity, Cpu, HardDrive, Layers, Power, Wifi} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {formatBytes} from '../../utils/filesystem';
import {AppIcon} from '../os/AppIcon';

export const TaskManagerApp: React.FC = () => {
  const {windows, files, focusWin, closeWin} = useOS();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [uptimeSec, setUptimeSec] = useState(0);
  const [storageEstimate, setStorageEstimate] = useState<{used: number; quota: number} | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const start = performance.now();
    const timer = window.setInterval(() => {
      setUptimeSec(Math.floor((performance.now() - start) / 1000));
    }, 1000);

    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          setStorageEstimate({used: est.usage ?? 0, quota: est.quota ?? 0});
        })
        .catch(() => {});
    }

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const cpuCores = navigator.hardwareConcurrency || 0;
  const deviceMemoryGb = (navigator as Navigator & {deviceMemory?: number}).deviceMemory;
  const totalVirtualBytes = files.reduce((acc, f) => acc + (f.sizeBytes || 0), 0);

  const formatUptime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  };

  return (
    <div className="h-full overflow-y-auto nexus-scroll p-4 sm:p-5 bg-slate-50 dark:bg-[#070B13] text-slate-900 dark:text-slate-100 space-y-5">
      <div>
        <h2 className="text-base font-semibold">Gerenciador de Tarefas NEXUS</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Processos abertos no ambiente virtual e métricas reais reportadas pelo navegador/dispositivo.
        </p>
      </div>

      {/* Real Device Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Layers size={14} className="nexus-accent-text" />
            Janelas Ativas
          </div>
          <div className="text-xl font-bold mt-1 font-mono">{windows.length}</div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Cpu size={14} className="nexus-accent-text" />
            Núcleos Lógicos
          </div>
          <div className="text-xl font-bold mt-1 font-mono">
            {cpuCores > 0 ? `${cpuCores} threads` : 'Indisponível'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <HardDrive size={14} className="nexus-accent-text" />
            Espaço NEXUS
          </div>
          <div className="text-xl font-bold mt-1 font-mono">{formatBytes(totalVirtualBytes)}</div>
          {storageEstimate && storageEstimate.quota > 0 && (
            <div className="text-[10px] text-slate-500 mt-0.5">
              Navegador: {formatBytes(storageEstimate.used)} livres de {formatBytes(storageEstimate.quota)}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Activity size={14} className="nexus-accent-text" />
            Sessão & Rede
          </div>
          <div className="text-sm font-semibold mt-1.5 flex items-center gap-1.5">
            <Wifi size={13} className={isOnline ? 'text-emerald-400' : 'text-amber-400'} />
            {isOnline ? 'Online' : 'Offline'} · {formatUptime(uptimeSec)}
          </div>
          {deviceMemoryGb && (
            <div className="text-[10px] text-slate-500 mt-0.5">RAM reportada: ~{deviceMemoryGb} GB</div>
          )}
        </div>
      </div>

      {/* Running Processes Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-semibold">Aplicativos em Execução ({windows.length})</span>
          <span className="text-[11px] text-slate-500">Focar ou encerrar processos</span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {windows.map((win) => (
            <div
              key={win.id}
              className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <AppIcon appId={win.appId} size="sm" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{win.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {win.minimized
                      ? 'Minimizado'
                      : win.maximized
                      ? 'Tela cheia'
                      : win.snap && win.snap !== 'none'
                      ? `Dividido (${win.snap === 'left' ? 'Esquerda' : 'Direita'})`
                      : `${Math.round(win.width)}×${Math.round(win.height)} px`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => focusWin(win.id)}
                  className="px-2.5 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15"
                >
                  Focar
                </button>
                <button
                  type="button"
                  onClick={() => closeWin(win.id)}
                  aria-label={`Finalizar tarefa ${win.title}`}
                  className="px-2.5 h-8 rounded-lg text-xs font-medium bg-red-500/15 text-red-400 hover:bg-red-500/25 inline-flex items-center gap-1"
                >
                  <Power size={12} />
                  Finalizar
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
