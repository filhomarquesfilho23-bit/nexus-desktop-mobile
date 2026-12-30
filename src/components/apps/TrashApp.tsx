import React, {useMemo, useState} from 'react';
import {FileText, FolderClosed, RotateCcw, Trash2} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {formatBytes, getTrashedTopLevelNodes} from '../../utils/filesystem';

export const TrashApp: React.FC = () => {
  const {files, restoreFromTrashAction, deletePermanentlyAction, emptyTrashAction, showToast} =
    useOS();
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const trashedItems = useMemo(() => getTrashedTopLevelNodes(files), [files]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-display font-semibold">Lixeira</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {trashedItems.length} {trashedItems.length === 1 ? 'item na lixeira' : 'itens na lixeira'}
          </p>
        </div>

        {trashedItems.length > 0 &&
          (confirmEmpty ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  emptyTrashAction();
                  setConfirmEmpty(false);
                  showToast('Lixeira esvaziada permanentemente.', 'info');
                }}
                className="px-3 h-9 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-500"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmEmpty(false)}
                className="px-3 h-9 rounded-lg text-xs text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/10"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmEmpty(true)}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25"
            >
              <Trash2 size={14} />
              Esvaziar Lixeira
            </button>
          ))}
      </div>

      <div className="flex-1 overflow-y-auto nexus-scroll p-4">
        {trashedItems.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Trash2 size={32} className="mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              A Lixeira está vazia
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Arquivos e pastas removidos ficam disponíveis aqui para restauração.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {trashedItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.type === 'folder' ? (
                    <FolderClosed size={18} className="nexus-accent-text shrink-0" />
                  ) : (
                    <FileText size={18} className="text-slate-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{item.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {item.type === 'folder' ? 'Pasta' : formatBytes(item.sizeBytes)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      restoreFromTrashAction(item.id);
                      showToast(`"${item.name}" restaurado.`, 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium bg-sky-500/15 nexus-accent-text hover:bg-sky-500/25"
                  >
                    <RotateCcw size={13} />
                    Restaurar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deletePermanentlyAction(item.id);
                      showToast(`"${item.name}" excluído permanentemente.`, 'info');
                    }}
                    aria-label={`Excluir permanentemente ${item.name}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-red-500 hover:bg-red-500/10"
                  >
                    <Trash2 size={14} />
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
