import React, {useEffect, useRef, useState} from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CloudUpload,
  Download,
  FileText,
  Heading1,
  Italic,
  List,
  ListOrdered,
  Printer,
  Save,
  Underline,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {useGoogleAuth} from '../../services/googleAuth';
import {createGoogleDoc, WorkspaceAuthError} from '../../services/googleWorkspace';
import {ConfirmActionModal} from '../os/ConfirmActionModal';

const WORD_STORAGE_KEY = 'nexus_word_doc_v1';

const DEFAULT_DOC_HTML = `<h1>Documento NEXUS</h1><p>Use este processador de texto para redigir relatórios, contratos, trabalhos escolares e documentos profissionais.</p><ul><li>Formatação rica com títulos, listas e alinhamento</li><li>Exportação compatível com Microsoft Word (.doc) e texto puro</li><li>Integração direta com o Google Docs</li></ul>`;

export const WordEditorApp: React.FC = () => {
  const {createFileAction, addDownload, showToast, openApp} = useOS();
  const {accessToken, needsAuth, handleTokenExpired} = useGoogleAuth();

  const editorRef = useRef<HTMLDivElement>(null);
  const [docTitle, setDocTitle] = useState('Documento Profissional');
  const [plainText, setPlainText] = useState('');
  const [confirmGoogleOpen, setConfirmGoogleOpen] = useState(false);
  const [uploadingGoogle, setUploadingGoogle] = useState(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    try {
      const saved = localStorage.getItem(WORD_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {title?: string; html?: string};
        if (parsed.title) setDocTitle(parsed.title);
        el.innerHTML = parsed.html || DEFAULT_DOC_HTML;
      } else {
        el.innerHTML = DEFAULT_DOC_HTML;
      }
    } catch {
      el.innerHTML = DEFAULT_DOC_HTML;
    }
    setPlainText(el.innerText || '');
  }, []);

  const persistCurrent = (nextTitle?: string) => {
    const html = editorRef.current?.innerHTML ?? '';
    const text = editorRef.current?.innerText ?? '';
    setPlainText(text);
    try {
      localStorage.setItem(
        WORD_STORAGE_KEY,
        JSON.stringify({title: nextTitle ?? docTitle, html})
      );
    } catch {
      // ignore quota
    }
  };

  const applyFormat = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    persistCurrent();
  };

  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
  const charCount = plainText.replace(/\n/g, '').length;

  const handleSaveToDocs = () => {
    const text = editorRef.current?.innerText ?? '';
    const filename = `${docTitle.trim() || 'Documento'}_${Date.now().toString().slice(-4)}.txt`;
    const res = createFileAction(ROOT_FOLDER_IDS.DOCUMENTS, filename, 'text', {
      content: text,
      mimeType: 'text/plain',
    });
    if (res.error || !res.created) {
      showToast(res.error ?? 'Erro ao salvar documento.', 'error');
      return;
    }
    showToast(`Salvo em Documentos como "${res.created.name}".`, 'success');
  };

  const handleExportWord = () => {
    const html = editorRef.current?.innerHTML ?? '';
    const wordHtml = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${docTitle}</title><style>body{font-family:Calibri,Arial,sans-serif;line-height:1.6;padding:32px;color:#111;}</style></head><body>${html}</body></html>`;
    const blob = new Blob([wordHtml], {type: 'application/msword;charset=utf-8'});
    const safeName = `${docTitle.trim() || 'Documento'}.doc`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    addDownload({
      filename: safeName,
      source: 'NEXUS Word',
      mimeType: 'application/msword',
      sizeBytes: blob.size,
      status: 'completed',
    });
    showToast(`Documento "${safeName}" exportado.`, 'success');
  };

  const handleConfirmGoogleDocs = async () => {
    if (!accessToken) {
      setConfirmGoogleOpen(false);
      openApp('google-suite', {googleTab: 'docs'});
      return;
    }
    setUploadingGoogle(true);
    try {
      const text = editorRef.current?.innerText ?? '';
      await createGoogleDoc(accessToken, docTitle.trim() || 'Documento NEXUS', text);
      showToast(`"${docTitle}" salvo no Google Docs com sucesso.`, 'success');
      setConfirmGoogleOpen(false);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        handleTokenExpired();
        showToast('Sessão do Google expirada. Faça login no Google Suite.', 'error');
      } else {
        showToast(err instanceof Error ? err.message : 'Erro ao enviar ao Google Docs.', 'error');
      }
      setConfirmGoogleOpen(false);
    } finally {
      setUploadingGoogle(false);
    }
  };

  return (
    <div className="relative h-full flex flex-col bg-slate-100 dark:bg-[#070B13] text-slate-900 dark:text-slate-100">
      {/* Toolbar */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 min-w-[160px] flex-1">
          <FileText size={17} className="text-sky-400 shrink-0" />
          <input
            type="text"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              persistCurrent(e.target.value);
            }}
            aria-label="Título do documento"
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700 w-full max-w-[220px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => applyFormat('formatBlock', 'H1')}
            aria-label="Título"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Heading1 size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('bold')}
            aria-label="Negrito"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('italic')}
            aria-label="Itálico"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('underline')}
            aria-label="Sublinhado"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Underline size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('insertUnorderedList')}
            aria-label="Lista com marcadores"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <List size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('insertOrderedList')}
            aria-label="Lista numerada"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <ListOrdered size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('justifyLeft')}
            aria-label="Alinhar à esquerda"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <AlignLeft size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('justifyCenter')}
            aria-label="Centralizar"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <AlignCenter size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat('justifyRight')}
            aria-label="Alinhar à direita"
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <AlignRight size={14} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleSaveToDocs}
            className="px-2.5 h-8 rounded-lg text-xs font-medium bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 inline-flex items-center gap-1.5"
          >
            <Save size={13} />
            Salvar
          </button>
          <button
            type="button"
            onClick={handleExportWord}
            className="px-2.5 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 inline-flex items-center gap-1.5"
          >
            <Download size={13} />
            Exportar .DOC
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Imprimir documento"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15"
          >
            <Printer size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (needsAuth) {
                openApp('google-suite', {googleTab: 'docs'});
                showToast('Entre no Google Suite para salvar no Google Docs.', 'info');
              } else {
                setConfirmGoogleOpen(true);
              }
            }}
            className="px-2.5 h-8 rounded-lg text-xs font-medium nexus-accent-soft nexus-accent-text border nexus-accent-border inline-flex items-center gap-1.5"
          >
            <CloudUpload size={13} />
            Google Docs
          </button>
        </div>
      </div>

      {/* Document Page Canvas */}
      <div className="flex-1 overflow-y-auto nexus-scroll p-4 sm:p-6">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => persistCurrent()}
          aria-label="Área de edição do documento"
          className="max-w-3xl min-h-[420px] mx-auto rounded-xl bg-white text-slate-900 shadow-lg border border-slate-200 dark:border-slate-700 p-6 sm:p-10 focus:outline-none text-sm leading-relaxed [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-2.5"
        />
      </div>

      {/* Status Bar */}
      <div className="px-4 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {wordCount} {wordCount === 1 ? 'palavra' : 'palavras'} · {charCount} caracteres
        </span>
        <span>Salvo localmente automaticamente</span>
      </div>

      <ConfirmActionModal
        open={confirmGoogleOpen}
        title="Criar documento no Google Docs?"
        description={`O documento "${docTitle.trim() || 'Documento NEXUS'}" será criado na sua conta do Google Drive.`}
        confirmLabel="Enviar ao Google Docs"
        busy={uploadingGoogle}
        onCancel={() => setConfirmGoogleOpen(false)}
        onConfirm={() => void handleConfirmGoogleDocs()}
      />
    </div>
  );
};
