import React, {useEffect, useRef, useState} from 'react';
import {jsPDF} from 'jspdf';
import {Download, FilePlus2, FileText, FolderOpen, Upload} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {ROOT_FOLDER_IDS} from '../../data/apps';

export const PdfViewerApp: React.FC = () => {
  const {files, addDownload, showToast} = useOS();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'viewer' | 'creator'>('viewer');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string>('');
  const [docTitle, setDocTitle] = useState('Documento NEXUS');
  const [docBody, setDocBody] = useState(
    'Escreva ou cole aqui o conteúdo que deseja transformar em um arquivo PDF real.\n\nVocê também pode importar qualquer anotação salva na pasta Documentos.'
  );

  const textNotes = files.filter((f) => f.type === 'text' && !f.trashed);

  useEffect(() => {
    return () => {
      if (pdfUrl && pdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  const handleOpenPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (pdfUrl && pdfUrl.startsWith('blob:')) {
      URL.revokeObjectURL(pdfUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setPdfUrl(nextUrl);
    setPdfName(file.name);
    setTab('viewer');
    showToast(`PDF "${file.name}" aberto.`, 'success');
    e.target.value = '';
  };

  const handleGeneratePdf = (previewAfter: boolean) => {
    const safeTitle = docTitle.trim() || 'Documento NEXUS';
    const doc = new jsPDF({unit: 'pt', format: 'a4'});
    const marginX = 48;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxWidth = pageWidth - marginX * 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(safeTitle, marginX, 64, {maxWidth});

    doc.setDrawColor(0, 168, 255);
    doc.setLineWidth(1.2);
    doc.line(marginX, 76, pageWidth - marginX, 76);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(docBody || ' ', maxWidth);
    let y = 104;
    const pageHeight = doc.internal.pageSize.getHeight();
    for (const line of lines) {
      if (y > pageHeight - 54) {
        doc.addPage();
        y = 58;
      }
      doc.text(line, marginX, y);
      y += 16;
    }

    const filename = `${safeTitle.replace(/[\\/:*?"<>|]/g, '-').slice(0, 48)}.pdf`;
    const blob = doc.output('blob');

    if (previewAfter) {
      if (pdfUrl && pdfUrl.startsWith('blob:')) URL.revokeObjectURL(pdfUrl);
      setPdfUrl(URL.createObjectURL(blob));
      setPdfName(filename);
      setTab('viewer');
      showToast(`Pré-visualização de "${filename}" pronta.`, 'success');
      return;
    }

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
      source: 'Criador de PDF NEXUS',
      mimeType: 'application/pdf',
      sizeBytes: blob.size,
      status: 'completed',
    });
    showToast(`PDF "${filename}" gerado e baixado.`, 'success');
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#070B14] overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('viewer')}
            className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'viewer'
                ? 'nexus-accent-bg text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileText size={14} />
            Visualizar PDF
          </button>
          <button
            type="button"
            onClick={() => setTab('creator')}
            className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'creator'
                ? 'nexus-accent-bg text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FilePlus2 size={14} />
            Criar PDF
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <Upload size={13} className="nexus-accent-text" />
            Abrir PDF do Aparelho
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleOpenPdf}
            className="hidden"
            aria-label="Selecionar arquivo PDF local"
          />
        </div>
      </div>

      {tab === 'viewer' ? (
        pdfUrl ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-3 py-1.5 text-[11px] bg-slate-100 dark:bg-[#09101D] border-b border-slate-200 dark:border-slate-800">
              <span className="truncate font-medium">{pdfName}</span>
              <a
                href={pdfUrl}
                download={pdfName || 'documento.pdf'}
                className="inline-flex items-center gap-1 nexus-accent-text font-semibold whitespace-nowrap ml-2"
              >
                <Download size={12} />
                Baixar
              </a>
            </div>
            <iframe
              src={pdfUrl}
              title={pdfName || 'Leitor de PDF'}
              className="flex-1 w-full bg-white"
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <FileText size={26} />
            </div>
            <h3 className="text-sm font-semibold">Nenhum PDF aberto</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              Escolha um arquivo PDF salvo no seu celular ou computador, ou crie um novo PDF a partir de texto na aba <strong>Criar PDF</strong>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950"
              >
                <FolderOpen size={14} />
                Selecionar PDF
              </button>
              <button
                type="button"
                onClick={() => setTab('creator')}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-medium bg-slate-200 dark:bg-slate-800"
              >
                <FilePlus2 size={14} />
                Criar Novo PDF
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="flex-1 overflow-y-auto nexus-scroll p-4 space-y-3">
          {textNotes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Importar nota:
              </span>
              {textNotes.slice(0, 6).map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    setDocTitle(note.name.replace(/\.txt$/i, ''));
                    setDocBody(note.content || '');
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 hover:border-sky-500/40"
                >
                  {note.name}
                </button>
              ))}
              {textNotes.every((n) => n.parentId !== ROOT_FOLDER_IDS.DOCUMENTS) ? null : null}
            </div>
          )}

          <input
            type="text"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Título do PDF"
            aria-label="Título do PDF"
            className="w-full h-10 px-3.5 rounded-xl text-sm font-semibold bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
          />

          <textarea
            value={docBody}
            onChange={(e) => setDocBody(e.target.value)}
            rows={12}
            placeholder="Conteúdo do documento PDF..."
            aria-label="Conteúdo do PDF"
            className="w-full p-3.5 rounded-xl text-xs leading-relaxed bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400 resize-y"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleGeneratePdf(true)}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-medium bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700"
            >
              <FileText size={14} />
              Pré-visualizar
            </button>
            <button
              type="button"
              onClick={() => handleGeneratePdf(false)}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950"
            >
              <Download size={14} />
              Gerar e Baixar .PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
