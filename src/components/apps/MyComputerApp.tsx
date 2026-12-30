import React, {useEffect, useMemo, useState} from 'react';
import {
  Download,
  Film,
  FolderClosed,
  HardDrive,
  Image,
  Info,
  Music2,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {useOnlineStatus} from '../../hooks/usePWAInstall';
import {formatBytes, getChildren, getStorageStats} from '../../utils/filesystem';

export const MyComputerApp: React.FC = () => {
  const {files, openApp, viewport} = useOS();
  const isOnline = useOnlineStatus();
  const [quotaInfo, setQuotaInfo] = useState<{usage: number; quota: number} | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    setIsStandalone(
      window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as {standalone?: boolean}).standalone === true
    );
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          setQuotaInfo({usage: est.usage ?? 0, quota: est.quota ?? 0});
        })
        .catch(() => {});
    }
  }, []);

  const stats = useMemo(() => getStorageStats(files), [files]);

  const drives = useMemo(
    () => [
      {
        id: ROOT_FOLDER_IDS.DOCUMENTS,
        name: 'Documentos',
        count: getChildren(files, ROOT_FOLDER_IDS.DOCUMENTS).length,
        icon: FolderClosed,
      },
      {
        id: ROOT_FOLDER_IDS.IMAGES,
        name: 'Imagens',
        count: getChildren(files, ROOT_FOLDER_IDS.IMAGES).length,
        icon: Image,
      },
      {
        id: ROOT_FOLDER_IDS.VIDEOS,
        name: 'Vídeos',
        count: getChildren(files, ROOT_FOLDER_IDS.VIDEOS).length,
        icon: Film,
      },
      {
        id: ROOT_FOLDER_IDS.MUSIC,
        name: 'Músicas',
        count: getChildren(files, ROOT_FOLDER_IDS.MUSIC).length,
        icon: Music2,
      },
      {
        id: ROOT_FOLDER_IDS.DOWNLOADS,
        name: 'Downloads',
        count: getChildren(files, ROOT_FOLDER_IDS.DOWNLOADS).length,
        icon: Download,
      },
    ],
    [files]
  );

  const usedPct =
    quotaInfo && quotaInfo.quota > 0
      ? Math.min(100, Math.max(2, Math.round((quotaInfo.usage / quotaInfo.quota) * 100)))
      : 4;

  const logicalCores =
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? `${navigator.hardwareConcurrency} núcleos lógicos`
      : 'Não informado pelo navegador';

  return (
    <div className="flex-1 overflow-y-auto nexus-scroll p-4 sm:p-6 space-y-6">
      {/* Primary Storage Overview */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center nexus-accent-text shrink-0">
              <HardDrive size={21} />
            </div>
            <div>
              <h3 className="text-base font-semibold font-display">Armazenamento Virtual NEXUS</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {stats.activeFiles} arquivos · {stats.activeFolders} pastas · {formatBytes(stats.totalBytes)} em dados internos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openApp('file-manager', {folderId: ROOT_FOLDER_IDS.ROOT})}
            className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Abrir Gerenciador
          </button>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mb-1.5">
            <span>
              Cota autorizada do navegador:{' '}
              {quotaInfo ? formatBytes(quotaInfo.usage) : formatBytes(stats.totalBytes)} usados
            </span>
            <span>
              {quotaInfo && quotaInfo.quota > 0
                ? `${formatBytes(quotaInfo.quota)} disponíveis`
                : 'Armazenamento local ativo'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full nexus-accent-bg transition-all duration-300"
              style={{width: `${usedPct}%`}}
            />
          </div>
        </div>
      </div>

      {/* Quick Folders */}
      <div>
        <h4 className="text-sm font-semibold font-display mb-3 text-slate-700 dark:text-slate-200">
          Pastas do Sistema
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {drives.map((drive) => {
            const Icon = drive.icon;
            return (
              <button
                key={drive.id}
                type="button"
                onClick={() => openApp('file-manager', {folderId: drive.id})}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] hover:border-sky-500/40 text-left transition-colors min-h-[64px]"
              >
                <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center nexus-accent-text shrink-0">
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{drive.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {drive.count} {drive.count === 1 ? 'item' : 'itens'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Honest Device & Runtime Environment Details */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <Smartphone size={17} className="nexus-accent-text" />
          <h4 className="text-sm font-semibold font-display">Informações do Ambiente</h4>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
          <div className="flex justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800/80">
            <dt className="text-slate-500 dark:text-slate-400">Modo de execução</dt>
            <dd className="font-medium text-right">
              {isStandalone ? 'PWA Instalado (Tela Cheia)' : 'Aplicação Web Responsiva'}
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800/80">
            <dt className="text-slate-500 dark:text-slate-400">Área útil atual</dt>
            <dd className="font-mono tabular-nums text-right">
              {viewport.width} × {viewport.height} px
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800/80">
            <dt className="text-slate-500 dark:text-slate-400">Conectividade</dt>
            <dd className="inline-flex items-center gap-1.5 font-medium">
              {isOnline ? (
                <>
                  <Wifi size={13} className="text-emerald-500" />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <WifiOff size={13} className="text-amber-500" />
                  <span>Offline</span>
                </>
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800/80">
            <dt className="text-slate-500 dark:text-slate-400">Processamento (navegador)</dt>
            <dd className="font-mono tabular-nums text-right">{logicalCores}</dd>
          </div>
        </dl>

        <div className="mt-4 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          <Info size={14} className="shrink-0 mt-0.5 nexus-accent-text" />
          <p>
            O NEXUS DESKTOP MOBILE executa com segurança no armazenamento autorizado do navegador ou
            PWA no Android, solicitando acesso a arquivos do aparelho somente quando você escolhe
            importá-los.
          </p>
        </div>
      </div>
    </div>
  );
};
