import React, {useRef, useState} from 'react';
import JSZip from 'jszip';
import {ArchiveRestore, Download, FileArchive, FolderPlus, Upload} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {formatBytes} from '../../utils/filesystem';

interface ZipEntryPreview {
  name: string;
  dir: boolean;
  compressedSize: number;
}

export const ZipToolApp: React.FC = () => {
  const {files, createFileAction, addDownload, showToast} = useOS();
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'compress' | 'extract'>('compress');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [archiveName, setArchiveName] = useState('pacote-nexus');
  const [loadedZip, setLoadedZip] = useState<{name: string; zip: JSZip; entries: ZipEntryPreview[]} | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  const packableNodes = files.filter((f) => !f.trashed && f.type === 'text');

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompress = async () => {
    if (selectedIds.length === 0) {
      showToast('Selecione pelo menos um arquivo de texto para compactar.', 'info');
      return;
    }
    setBusy(true);
    try {
      const zip = new JSZip();
      for (const id of selectedIds) {
        const node = files.find((f) => f.id === id);
        if (!node) continue;
        zip.file(node.name, node.content ?? '');
      }
      const blob = await zip.generateAsync({type: 'blob'});
      const filename = `${(archiveName.trim() || 'pacote-nexus').replace(/\.zip$/i, '')}.zip`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      addDownload({
        filename,
        source: 'Compactador ZIP NEXUS',
        mimeType: 'application/zip',
        sizeBytes: blob.size,
        status: 'completed',
      });
      showToast(`Arquivo "${filename}" compactado (${formatBytes(blob.size)}).`, 'success');
    } catch {
      showToast('Não foi possível criar o arquivo ZIP.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const zip = await JSZip.loadAsync(file);
      const entries: ZipEntryPreview[] = [];
      zip.forEach((relPath, entry) => {
        entries.push({
          name: relPath,
          dir: entry.dir,
          compressedSize:
            (entry as unknown as {_data?: {compressedSize?: number}})._data?.compressedSize ?? 0,
        });
      });
      setLoadedZip({name: file.name, zip, entries});
      setTab('extract');
      showToast(`"${file.name}" carregado (${entries.length} itens).`, 'success');
    } catch {
      showToast('Arquivo ZIP inválido ou corrompido.', 'error');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleExtractTextFiles = async () => {
    if (!loadedZip) return;
    setBusy(true);
    let extracted = 0;
    try {
      const textExt = /\.(txt|md|csv|json|js|ts|html|css|xml|log)$/i;
      for (const entry of loadedZip.entries) {
        if (entry.dir) continue;
        const zipObj = loadedZip.zip.file(entry.name);
        if (!zipObj) continue;
        const baseName = entry.name.split('/').pop() || entry.name;
        if (textExt.test(baseName)) {
          const text = await zipObj.async('string');
          createFileAction(ROOT_FOLDER_IDS.DOCUMENTS, baseName, 'text', {
            content: text.slice(0, 120000),
            mimeType: 'text/plain',
            sizeBytes: new Blob([text]).size,
          });
          extracted++;
        }
      }
      if (extracted > 0) {
        showToast(`${extracted} arquivo(s) de texto extraído(s) para Documentos.`, 'success');
      } else {
        showToast('Nenhum arquivo de texto (.txt, .csv, .json, .md...) encontrado no ZIP.', 'info');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#070B14] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('compress')}
            className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold ${
              tab === 'compress'
                ? 'nexus-accent-bg text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileArchive size={14} />
            Compactar (.ZIP)
          </button>
          <button
            type="button"
            onClick={() => setTab('extract')}
            className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold ${
              tab === 'extract'
                ? 'nexus-accent-bg text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ArchiveRestore size={14} />
            Abrir / Extrair
          </button>
        </div>

        <button
          type="button"
          onClick={() => zipInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <Upload size={13} className="nexus-accent-text" />
          Importar .ZIP
        </button>
        <input
          ref={zipInputRef}
          type="file"
          accept=".zip,application/zip"
          onChange={(e) => void handleLoadZip(e)}
          className="hidden"
          aria-label="Selecionar arquivo ZIP"
        />
      </div>

      {tab === 'compress' ? (
        <div className="flex-1 overflow-y-auto nexus-scroll p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={archiveName}
              onChange={(e) => setArchiveName(e.target.value)}
              placeholder="Nome do arquivo .zip"
              aria-label="Nome do arquivo ZIP"
              className="flex-1 min-w-[180px] h-10 px-3.5 rounded-xl text-xs bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            />
            <button
              type="button"
              disabled={busy || selectedIds.length === 0}
              onClick={() => void handleCompress()}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-45"
            >
              <Download size={14} />
              Compactar ({selectedIds.length})
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Documentos disponíveis no NEXUS ({packableNodes.length})</span>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    selectedIds.length === packableNodes.length
                      ? []
                      : packableNodes.map((n) => n.id)
                  )
                }
                className="nexus-accent-text font-medium"
              >
                {selectedIds.length === packableNodes.length ? 'Limpar seleção' : 'Selecionar todos'}
              </button>
            </div>

            {packableNodes.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Nenhum documento de texto encontrado para compactar.
              </p>
            ) : (
              packableNodes.map((node) => {
                const checked = selectedIds.includes(node.id);
                return (
                  <label
                    key={node.id}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'nexus-accent-border-strong nexus-accent-soft'
                        : 'bg-white dark:bg-[#0D1424] border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(node.id)}
                        className="accent-sky-500"
                      />
                      <span className="text-xs font-medium truncate">{node.name}</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">
                      {formatBytes(node.sizeBytes)}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto nexus-scroll p-4 space-y-3">
          {!loadedZip ? (
            <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <FileArchive size={26} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                Importe um arquivo <strong>.ZIP</strong> do seu aparelho para listar e extrair os documentos de texto para o NEXUS.
              </p>
              <button
                type="button"
                onClick={() => zipInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950"
              >
                <Upload size={14} />
                Escolher arquivo .ZIP
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{loadedZip.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {loadedZip.entries.length} item(ns) no pacote
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExtractTextFiles()}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-45"
                >
                  <FolderPlus size={14} />
                  Extrair p/ Documentos
                </button>
              </div>
              <div className="space-y-1">
                {loadedZip.entries.map((entry) => (
                  <div
                    key={entry.name}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 text-xs"
                  >
                    <span className="truncate font-mono">{entry.name}</span>
                    <span className="text-[11px] text-slate-500 shrink-0 ml-2">
                      {entry.dir ? 'Pasta' : formatBytes(entry.compressedSize)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
