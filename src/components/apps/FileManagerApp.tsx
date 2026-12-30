import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ChevronRight,
  Download,
  Edit3,
  FileAudio,
  FileText,
  Film,
  FolderClosed,
  FolderPlus,
  FolderUp,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {FSNode} from '../../types/os';
import {formatBytes, getBreadcrumbs, getChildren} from '../../utils/filesystem';

interface FileManagerAppProps {
  initialFolderId?: string;
}

export const FileManagerApp: React.FC<FileManagerAppProps> = ({
  initialFolderId = ROOT_FOLDER_IDS.ROOT,
}) => {
  const {
    files,
    openApp,
    createFolderAction,
    createFileAction,
    renameNodeAction,
    moveToTrashAction,
    addDownload,
    showToast,
  } = useOS();

  const [currentFolderId, setCurrentFolderId] = useState(initialFolderId);
  const [search, setSearch] = useState('');
  const [creatingType, setCreatingType] = useState<'folder' | 'text' | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localDeviceEntries, setLocalDeviceEntries] = useState<
    Array<{name: string; kind: 'file' | 'directory'}>
  >([]);
  const [localDirLabel, setLocalDirLabel] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialFolderId) {
      setCurrentFolderId(initialFolderId);
    }
  }, [initialFolderId]);

  const breadcrumbs = useMemo(
    () => getBreadcrumbs(files, currentFolderId),
    [files, currentFolderId]
  );

  const items = useMemo(() => {
    const list = getChildren(files, currentFolderId);
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => item.name.toLowerCase().includes(q));
  }, [files, currentFolderId, search]);

  const sidebarFolders = useMemo(
    () => [
      {id: ROOT_FOLDER_IDS.ROOT, label: 'Armazenamento'},
      {id: ROOT_FOLDER_IDS.DESKTOP, label: 'Área de Trabalho'},
      {id: ROOT_FOLDER_IDS.DOCUMENTS, label: 'Documentos'},
      {id: ROOT_FOLDER_IDS.IMAGES, label: 'Imagens'},
      {id: ROOT_FOLDER_IDS.VIDEOS, label: 'Vídeos'},
      {id: ROOT_FOLDER_IDS.MUSIC, label: 'Músicas'},
      {id: ROOT_FOLDER_IDS.DOWNLOADS, label: 'Downloads'},
    ],
    []
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!creatingType) return;

    if (creatingType === 'folder') {
      const res = createFolderAction(currentFolderId, newItemName);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      showToast(`Pasta "${newItemName.trim()}" criada.`, 'success');
    } else {
      const cleanName = newItemName.trim().endsWith('.txt')
        ? newItemName.trim()
        : `${newItemName.trim()}.txt`;
      const res = createFileAction(currentFolderId, cleanName, 'text', {
        content: '',
        mimeType: 'text/plain',
      });
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      showToast(`Documento "${cleanName}" criado.`, 'success');
    }
    setCreatingType(null);
    setNewItemName('');
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingId) return;
    const res = renameNodeAction(renamingId, renameValue);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setRenamingId(null);
    setRenameValue('');
    setErrorMsg(null);
    showToast('Item renomeado com sucesso.', 'success');
  };

  const handleOpenNode = (node: FSNode) => {
    if (node.type === 'folder') {
      setCurrentFolderId(node.id);
      setLocalDirLabel(null);
      return;
    }
    if (node.type === 'text') {
      openApp('notepad', {fileId: node.id});
      return;
    }
    if (node.type === 'image') {
      openApp('gallery', {fileId: node.id});
      return;
    }
    if (node.type === 'video') {
      openApp('video-player', {fileId: node.id});
      return;
    }
    if (node.type === 'audio') {
      openApp('music-studio', {fileId: node.id});
    }
  };

  const handleExportNode = (node: FSNode) => {
    if (node.type === 'folder') return;
    let href = node.mediaUrl;
    let revokeLater = false;

    if (node.type === 'text') {
      const blob = new Blob([node.content ?? ''], {type: 'text/plain;charset=utf-8'});
      href = URL.createObjectURL(blob);
      revokeLater = true;
    }
    if (!href) {
      showToast('Este arquivo não possui conteúdo disponível para exportação.', 'error');
      return;
    }

    const a = document.createElement('a');
    a.href = href;
    a.download = node.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revokeLater) {
      window.setTimeout(() => URL.revokeObjectURL(href!), 2000);
    }

    addDownload({
      filename: node.name,
      source: 'Gerenciador de Arquivos',
      mimeType: node.mimeType ?? 'application/octet-stream',
      sizeBytes: node.sizeBytes,
      status: 'completed',
      fileId: node.id,
      url: node.mediaUrl,
    });
    showToast(`"${node.name}" exportado para o dispositivo.`, 'success');
  };

  const handleDeviceFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected || selected.length === 0) return;

    let count = 0;
    for (const file of Array.from(selected)) {
      if (file.type.startsWith('text/') || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
        const text = await file.text();
        createFileAction(currentFolderId, file.name, 'text', {
          content: text,
          mimeType: file.type || 'text/plain',
          sizeBytes: file.size,
        });
        count++;
      } else if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        createFileAction(currentFolderId, file.name, 'image', {
          mediaUrl: dataUrl,
          mimeType: file.type,
          sizeBytes: file.size,
        });
        count++;
      } else if (file.type.startsWith('video/')) {
        const blobUrl = URL.createObjectURL(file);
        createFileAction(currentFolderId, file.name, 'video', {
          mediaUrl: blobUrl,
          mimeType: file.type,
          sizeBytes: file.size,
        });
        count++;
      } else if (file.type.startsWith('audio/')) {
        const blobUrl = URL.createObjectURL(file);
        createFileAction(currentFolderId, file.name, 'audio', {
          mediaUrl: blobUrl,
          mimeType: file.type,
          sizeBytes: file.size,
        });
        count++;
      } else {
        createFileAction(currentFolderId, file.name, 'text', {
          content: `Arquivo importado do dispositivo: ${file.name} (${formatBytes(file.size)})`,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        });
        count++;
      }
    }

    e.target.value = '';
    if (count > 0) {
      showToast(`${count} ${count === 1 ? 'arquivo importado' : 'arquivos importados'}.`, 'success');
    }
  };

  const handleAuthorizeAndroidFolder = async () => {
    const picker = (
      window as unknown as {
        showDirectoryPicker?: () => Promise<{
          name: string;
          values: () => AsyncIterable<{name: string; kind: 'file' | 'directory'}>;
        }>;
      }
    ).showDirectoryPicker;

    if (!picker) {
      fileInputRef.current?.click();
      return;
    }

    try {
      const dirHandle = await picker();
      const entries: Array<{name: string; kind: 'file' | 'directory'}> = [];
      for await (const entry of dirHandle.values()) {
        entries.push({name: entry.name, kind: entry.kind});
        if (entries.length >= 60) break;
      }
      setLocalDirLabel(dirHandle.name);
      setLocalDeviceEntries(entries);
      showToast(`Pasta autorizada "${dirHandle.name}" carregada.`, 'success');
    } catch {
      // User cancelled permission dialog
    }
  };

  const renderNodeIcon = (node: FSNode) => {
    switch (node.type) {
      case 'folder':
        return <FolderClosed size={18} className="nexus-accent-text shrink-0" />;
      case 'image':
        return <ImageIcon size={18} className="text-teal-500 shrink-0" />;
      case 'video':
        return <Film size={18} className="text-blue-500 shrink-0" />;
      case 'audio':
        return <FileAudio size={18} className="text-violet-500 shrink-0" />;
      default:
        return <FileText size={18} className="text-slate-500 dark:text-slate-300 shrink-0" />;
    }
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0">
      {/* Sidebar Folders */}
      <aside className="md:w-48 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#090F1B] p-2.5 flex md:flex-col gap-1 overflow-x-auto nexus-scroll">
        {sidebarFolders.map((folder) => {
          const active = !localDirLabel && currentFolderId === folder.id;
          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => {
                setLocalDirLabel(null);
                setCurrentFolderId(folder.id);
              }}
              className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium text-left whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-sky-500/15 nexus-accent-text font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/5'
              }`}
            >
              {folder.label}
            </button>
          );
        })}

        <div className="hidden md:block pt-2 mt-2 border-t border-slate-200 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => void handleAuthorizeAndroidFolder()}
            className="w-full px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium text-left text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/5 flex items-center gap-2 transition-colors"
          >
            <FolderUp size={14} className="nexus-accent-text shrink-0" />
            <span className="truncate">Pasta do Android</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Toolbar */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setLocalDirLabel(null);
                setCreatingType('folder');
                setNewItemName('');
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <FolderPlus size={14} className="nexus-accent-text" />
              Nova Pasta
            </button>
            <button
              type="button"
              onClick={() => {
                setLocalDirLabel(null);
                setCreatingType('text');
                setNewItemName('');
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Plus size={14} className="nexus-accent-text" />
              Novo Texto
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium nexus-accent-bg text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Upload size={14} />
              Importar Arquivo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => void handleDeviceFileImport(e)}
              className="hidden"
              aria-label="Importar arquivos do dispositivo"
            />
          </div>

          <label className="relative flex-1 sm:flex-initial sm:w-52">
            <span className="sr-only">Filtrar arquivos</span>
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar pasta..."
              className="w-full h-9 pl-8 pr-3 rounded-lg text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            />
          </label>
        </div>

        {/* Breadcrumbs */}
        <div className="px-3.5 py-2 border-b border-slate-200/70 dark:border-slate-800/60 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 overflow-x-auto whitespace-nowrap">
          {localDirLabel ? (
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Armazenamento autorizado do dispositivo / {localDirLabel}
            </span>
          ) : (
            breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight size={13} className="shrink-0 opacity-60" />}
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(crumb.id)}
                  className={`hover:underline ${
                    idx === breadcrumbs.length - 1
                      ? 'font-semibold text-slate-900 dark:text-slate-100'
                      : ''
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))
          )}
        </div>

        {/* Inline Creation Form */}
        {creatingType && (
          <form
            onSubmit={handleCreateSubmit}
            className="px-3.5 py-2.5 bg-sky-500/10 border-b border-sky-500/25 flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder={creatingType === 'folder' ? 'Nome da nova pasta...' : 'Nome do documento (ex: Notas.txt)...'}
              autoFocus
              className="flex-1 min-w-[180px] h-9 px-3 rounded-lg text-xs bg-white dark:bg-[#070B14] border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              className="px-3.5 h-9 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950"
            >
              Criar
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingType(null);
                setErrorMsg(null);
              }}
              className="px-3 h-9 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10"
            >
              Cancelar
            </button>
          </form>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="px-3.5 py-2 text-xs bg-red-500/15 text-red-600 dark:text-red-300 border-b border-red-500/20"
          >
            {errorMsg}
          </div>
        )}

        {/* File Listing */}
        <div className="flex-1 overflow-y-auto nexus-scroll p-3">
          {localDirLabel ? (
            <div className="space-y-1.5">
              {localDeviceEntries.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-8">
                  Esta pasta autorizada está vazia.
                </p>
              ) : (
                localDeviceEntries.map((entry) => (
                  <div
                    key={entry.name}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white dark:bg-[#0C1322] border border-slate-200/80 dark:border-slate-800/80"
                  >
                    {entry.kind === 'directory' ? (
                      <FolderClosed size={17} className="nexus-accent-text" />
                    ) : (
                      <FileText size={17} className="text-slate-400" />
                    )}
                    <span className="text-xs font-medium truncate">{entry.name}</span>
                  </div>
                ))
              )}
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Esta pasta está vazia
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Crie uma nova pasta, escreva um documento ou importe arquivos do dispositivo.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {items.map((node) => (
                <div
                  key={node.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#0C1322] border border-slate-200/80 dark:border-slate-800/80 hover:border-sky-500/35 transition-colors"
                >
                  {renamingId === node.id ? (
                    <form
                      onSubmit={handleRenameSubmit}
                      className="flex-1 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        autoFocus
                        className="flex-1 h-8 px-2.5 rounded-lg text-xs bg-slate-100 dark:bg-[#060A13] border border-sky-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-3 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        className="px-2.5 h-8 rounded-lg text-xs text-slate-500"
                      >
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenNode(node)}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left py-1"
                      >
                        {renderNodeIcon(node)}
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{node.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {node.type === 'folder' ? 'Pasta' : formatBytes(node.sizeBytes)} ·{' '}
                            {new Date(node.updatedAt).toLocaleDateString('pt-BR')}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {node.type !== 'folder' && (
                          <button
                            type="button"
                            onClick={() => handleExportNode(node)}
                            aria-label={`Baixar ${node.name}`}
                            title="Baixar para dispositivo"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-sky-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                          >
                            <Download size={15} />
                          </button>
                        )}
                        {!node.protected && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(node.id);
                                setRenameValue(node.name);
                                setErrorMsg(null);
                              }}
                              aria-label={`Renomear ${node.name}`}
                              title="Renomear"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-sky-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = moveToTrashAction(node.id);
                                if (res.error) setErrorMsg(res.error);
                                else showToast(`"${node.name}" movido para a Lixeira.`, 'info');
                              }}
                              aria-label={`Mover ${node.name} para a Lixeira`}
                              title="Mover para a Lixeira"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
