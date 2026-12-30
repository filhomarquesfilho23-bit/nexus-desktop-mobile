import React, {useState} from 'react';
import {Camera, Download, FolderPlus, Info} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {ROOT_FOLDER_IDS} from '../../data/apps';

export const ScreenshotApp: React.FC = () => {
  const {createFileAction, addDownload, showToast} = useOS();
  const [capturing, setCapturing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCapture = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMsg(
        'Este navegador/aparelho Android não permite captura direta de tela pelo navegador. Use o botão físico de print do celular ou abra no Chrome de computador.'
      );
      return;
    }

    setCapturing(true);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {displaySurface: 'window'} as MediaTrackConstraints,
        audio: false,
      });

      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();

      await new Promise((resolve) => window.setTimeout(resolve, 250));

      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, width, height);

      stream.getTracks().forEach((track) => track.stop());

      const dataUrl = canvas.toDataURL('image/png');
      setPreviewUrl(dataUrl);
      showToast('Captura de tela realizada com sucesso.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/denied|cancel|abort/i.test(msg)) {
        setErrorMsg('Captura cancelada ou permissão negada.');
      } else {
        setErrorMsg('Não foi possível capturar a tela neste navegador.');
      }
    } finally {
      setCapturing(false);
    }
  };

  const handleSaveToGallery = () => {
    if (!previewUrl) return;
    const filename = `Captura_NEXUS_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.png`;
    createFileAction(ROOT_FOLDER_IDS.IMAGES, filename, 'image', {
      mediaUrl: previewUrl,
      mimeType: 'image/png',
      sizeBytes: Math.round((previewUrl.length * 3) / 4),
    });
    showToast(`Salvo na Galeria como "${filename}".`, 'success');
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const filename = `Captura_NEXUS_${new Date().toISOString().slice(0, 10)}.png`;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    addDownload({
      filename,
      source: 'Captura de Tela NEXUS',
      mimeType: 'image/png',
      sizeBytes: Math.round((previewUrl.length * 3) / 4),
      status: 'completed',
    });
    showToast(`Imagem "${filename}" baixada.`, 'success');
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#070B14] p-4 gap-4 overflow-y-auto nexus-scroll">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Captura de Tela Real</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Usa o recurso oficial do navegador (pede permissão na hora de capturar).
          </p>
        </div>
        <button
          type="button"
          disabled={capturing}
          onClick={() => void handleCapture()}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-50"
        >
          <Camera size={15} />
          {capturing ? 'Capturando...' : 'Capturar Tela Agora'}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
          <Info size={15} className="shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {previewUrl ? (
        <div className="flex-1 flex flex-col gap-3">
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-black flex items-center justify-center max-h-[360px]">
            <img src={previewUrl} alt="Prévia da captura de tela" className="max-w-full max-h-[360px] object-contain" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveToGallery}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950"
            >
              <FolderPlus size={14} />
              Salvar na Galeria
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-medium bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700"
            >
              <Download size={14} />
              Baixar PNG
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center gap-2 text-slate-500 dark:text-slate-400">
          <Camera size={36} className="opacity-40" />
          <p className="text-xs max-w-xs">
            Toque em <strong>Capturar Tela Agora</strong> para escolher uma aba, janela ou tela inteira.
          </p>
        </div>
      )}
    </div>
  );
};
