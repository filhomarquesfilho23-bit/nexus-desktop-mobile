import React, {useEffect, useMemo, useState} from 'react';
import {Download, FilePlus2, FileText, Save} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';

interface NotepadAppProps {
  initialFileId?: string;
}

export const NotepadApp: React.FC<NotepadAppProps> = ({initialFileId}) => {
  const {files, createFileAction, updateTextFileAction, addDownload, showToast} = useOS();

  const textFiles = useMemo(
    () => files.filter((f) => !f.trashed && f.type === 'text'),
    [files]
  );

  const [activeFileId, setActiveFileId] = useState<string | null>(
    initialFileId ?? textFiles[0]?.id ?? null
  );
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (initialFileId) {
      setActiveFileId(initialFileId);
    }
  }, [initialFileId]);

  useEffect(() => {
    if (!activeFileId) return;
    const found = files.find((f) => f.id === activeFileId && !f.trashed);
    if (found) {
      setTitle(found.name);
      setContent(found.content ?? '');
    }
  }, [activeFileId, files]);

  const handleNewNote = () => {
    setActiveFileId(null);
    setTitle(`Anotação ${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.txt`);
    setContent('');
    setSavedNotice(false);
  };

  const handleSave = () => {
    const cleanTitle = title.trim() || `Nota_${Date.now()}.txt`;
    const finalName = cleanTitle.endsWith('.txt') || cleanTitle.endsWith('.md')
      ? cleanTitle
      : `${cleanTitle}.txt`;

    if (activeFileId && files.some((f) => f.id === activeFileId)) {
      updateTextFileAction(activeFileId, content);
      showToast(`"${finalName}" salvo em Documentos.`, 'success');
    } else {
      const res = createFileAction(ROOT_FOLDER_IDS.DOCUMENTS, finalName, 'text', {
        content,
        mimeType: 'text/plain',
      });
      if (res.created) {
        setActiveFileId(res.created.id);
        setTitle(res.created.name);
        showToast(`"${res.created.name}" salvo em Documentos.`, 'success');
      }
    }
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleExport = () => {
    const filename = title.trim() || 'nota-nexus.txt';
    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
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
      source: 'Bloco de Notas',
      mimeType: 'text/plain',
      sizeBytes: blob.size,
      status: 'completed',
      fileId: activeFileId ?? undefined,
    });
    showToast(`"${filename}" exportado.`, 'success');
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const lineCount = content ? content.split('\n').length : 1;

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0">
      {/* Saved Notes Sidebar */}
      <aside className="md:w-52 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800/80 bg-white/75 dark:bg-[#090F1B] p-2.5 flex md:flex-col gap-1.5 overflow-x-auto nexus-scroll">
        <button
          type="button"
          onClick={handleNewNote}
          className="inline-flex items-center justify-center md:justify-start gap-2 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 whitespace-nowrap shrink-0"
        >
          <FilePlus2 size={14} />
          Nova Nota
        </button>

        {textFiles.map((note) => (
          <button
            key={note.id}
            type="button"
            onClick={() => setActiveFileId(note.id)}
            className={`flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg text-xs text-left whitespace-nowrap md:whitespace-normal shrink-0 transition-colors ${
              activeFileId === note.id
                ? 'bg-sky-500/15 nexus-accent-text font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/5'
            }`}
          >
            <FileText size={14} className="shrink-0" />
            <span className="truncate">{note.name}</span>
          </button>
        ))}
      </aside>

      {/* Editor Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B1220] flex flex-wrap items-center gap-2">
          <label className="flex-1 min-w-[160px]">
            <span className="sr-only">Nome do arquivo de texto</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nome do documento (ex: Ideias.txt)"
              className="w-full h-9 px-3 rounded-lg text-sm font-medium bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            />
          </label>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 hover:opacity-90 whitespace-nowrap"
          >
            <Save size={14} />
            {savedNotice ? 'Salvo' : 'Salvar'}
          </button>
          <button
            type="button"
            onClick={handleExport}
            aria-label="Exportar arquivo de texto"
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Download size={14} />
            Exportar
          </button>
        </div>

        <label className="flex-1 flex flex-col min-h-0">
          <span className="sr-only">Conteúdo da anotação</span>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Comece a digitar suas anotações aqui..."
            className="flex-1 w-full p-4 sm:p-5 text-sm leading-relaxed resize-none bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none nexus-scroll"
          />
        </label>

        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center justify-between">
          <span>
            {wordCount} palavras · {content.length} caracteres · {lineCount}{' '}
            {lineCount === 1 ? 'linha' : 'linhas'}
          </span>
          <span>Pasta Documentos</span>
        </div>
      </div>
    </div>
  );
};
