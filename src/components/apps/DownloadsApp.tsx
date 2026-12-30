import React from 'react';
import {Download, ExternalLink, FileDown, FolderOpen, Trash2} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {formatBytes} from '../../utils/filesystem';

export const DownloadsApp: React.FC = () => {
  const {downloads, files, openApp, removeDownload} = useOS();

  const handleOpenItem = (fileId?: string) => {
    if (!fileId) {
      openApp('file-manager', {folderId: ROOT_FOLDER_IDS.DOWNLOADS});
      return;
    }
    const found = files.find((f) => f.id === fileId && !f.trashed);
    if (!found) {
      openApp('file-manager', {folderId: ROOT_FOLDER_IDS.DOWNLOADS});
      return;
    }
    if (found.type === 'text') openApp('notepad', {fileId: found.id});
    else if (found.type === 'image') openApp('gallery', {fileId: found.id});
    else if (found.type === 'video') openApp('video-player', {fileId: found.id});
    else openApp('file-manager', {folderId: found.parentId ?? ROOT_FOLDER_IDS.ROOT});
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B1220] flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-display font-semibold">Histórico de Downloads</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {downloads.length} {downloads.length === 1 ? 'registro salvo' : 'registros salvos'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openApp('file-manager', {folderId: ROOT_FOLDER_IDS.DOWNLOADS})}
          className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
        >
          <FolderOpen size={14} className="nexus-accent-text" />
          Abrir Pasta
        </button>
      </div>

      <div className="flex-1 overflow-y-auto nexus-scroll p-4">
        {downloads.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <FileDown size={30} className="mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Nenhum download registrado
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Documentos exportados, imagens e faixas musicais salvas aparecem aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {downloads.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-500 shrink-0">
                    <Download size={17} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{item.filename}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                      {item.source} · {formatBytes(item.sizeBytes)} ·{' '}
                      {new Date(item.downloadedAt).toLocaleDateString('pt-BR')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {item.url ? (
                    <a
                      href={item.url}
                      download={item.filename}
                      aria-label={`Baixar novamente ${item.filename}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-sky-500 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      <Download size={15} />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenItem(item.fileId)}
                      aria-label={`Abrir ${item.filename}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-sky-500 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      <ExternalLink size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeDownload(item.id)}
                    aria-label={`Remover ${item.filename} do histórico`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-500 hover:bg-red-500/10"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
