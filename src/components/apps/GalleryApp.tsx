import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Download,
  FlipHorizontal2,
  Image as ImageIcon,
  Monitor,
  RotateCw,
  Save,
  Sliders,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {formatBytes} from '../../utils/filesystem';

interface GalleryAppProps {
  initialFileId?: string;
}

interface ImageEdits {
  brightness: number;
  contrast: number;
  saturate: number;
  grayscale: number;
  sepia: number;
  rotate: number;
  flipX: boolean;
}

const DEFAULT_EDITS: ImageEdits = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: 0,
  sepia: 0,
  rotate: 0,
  flipX: false,
};

export const GalleryApp: React.FC<GalleryAppProps> = ({initialFileId}) => {
  const {files, createFileAction, moveToTrashAction, updateSettings, addDownload, showToast} =
    useOS();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const images = useMemo(
    () => files.filter((f) => !f.trashed && f.type === 'image' && f.mediaUrl),
    [files]
  );

  const [selectedId, setSelectedId] = useState<string | null>(
    initialFileId ?? images[0]?.id ?? null
  );
  const [zoom, setZoom] = useState(1);
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<ImageEdits>(DEFAULT_EDITS);
  const [savingEdit, setSavingEdit] = useState(false);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialFileId) {
      setSelectedId(initialFileId);
    }
  }, [initialFileId]);

  const selected = images.find((img) => img.id === selectedId) ?? images[0] ?? null;

  const filterCss = `brightness(${edits.brightness}%) contrast(${edits.contrast}%) saturate(${edits.saturate}%) grayscale(${edits.grayscale}%) sepia(${edits.sepia}%)`;
  const transformCss = `scale(${editing ? 1 : zoom}) rotate(${edits.rotate}deg) scaleX(${
    edits.flipX ? -1 : 1
  })`;

  const handleImportPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;

    let lastCreatedId: string | null = null;
    for (const file of Array.from(picked)) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = createFileAction(ROOT_FOLDER_IDS.IMAGES, file.name, 'image', {
        mediaUrl: dataUrl,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      if (res.created) lastCreatedId = res.created.id;
    }
    e.target.value = '';
    if (lastCreatedId) {
      setSelectedId(lastCreatedId);
      setZoom(1);
      setEditing(false);
      setEdits(DEFAULT_EDITS);
      showToast('Foto adicionada à Galeria.', 'success');
    }
  };

  const handleSaveEditedCopy = async () => {
    if (!selected?.mediaUrl || savingEdit) return;
    setSavingEdit(true);
    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Falha ao carregar imagem para edição.'));
        img.src = selected.mediaUrl!;
      });

      const swapped = edits.rotate % 180 !== 0;
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const drawW = Math.round(img.naturalWidth * scale);
      const drawH = Math.round(img.naturalHeight * scale);

      const canvas = document.createElement('canvas');
      canvas.width = swapped ? drawH : drawW;
      canvas.height = swapped ? drawW : drawH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Contexto 2D indisponível.');

      ctx.filter = filterCss;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((edits.rotate * Math.PI) / 180);
      if (edits.flipX) ctx.scale(-1, 1);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      const baseName = selected.name.replace(/\.[^.]+$/, '');
      const copyName = `${baseName}_editada.jpg`;
      const approxBytes = Math.round((dataUrl.length * 3) / 4);

      const res = createFileAction(ROOT_FOLDER_IDS.IMAGES, copyName, 'image', {
        mediaUrl: dataUrl,
        mimeType: 'image/jpeg',
        sizeBytes: approxBytes,
      });

      if (res.created) {
        setSelectedId(res.created.id);
        setEditing(false);
        setEdits(DEFAULT_EDITS);
        showToast(`Imagem editada salva como "${copyName}".`, 'success');
      }
    } catch {
      showToast('Não foi possível salvar a imagem editada.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSetWallpaper = () => {
    if (!selected?.mediaUrl) return;
    updateSettings({
      wallpaperId: 'custom',
      customWallpaperUrl: selected.mediaUrl,
    });
    showToast(`"${selected.name}" aplicado como papel de parede.`, 'success');
  };

  const handleDownload = () => {
    if (!selected?.mediaUrl) return;
    const a = document.createElement('a');
    a.href = selected.mediaUrl;
    a.download = selected.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    addDownload({
      filename: selected.name,
      source: 'Galeria de Fotos',
      mimeType: selected.mimeType ?? 'image/jpeg',
      sizeBytes: selected.sizeBytes,
      status: 'completed',
      url: selected.mediaUrl,
      fileId: selected.id,
    });
    showToast(`"${selected.name}" salvo em Downloads.`, 'success');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Toolbar */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 whitespace-nowrap"
          >
            <Upload size={14} />
            Importar Foto
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleImportPhotos(e)}
            className="hidden"
            aria-label="Importar fotos do dispositivo"
          />
          {selected && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditing((e) => !e);
                  setEdits(DEFAULT_EDITS);
                }}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                  editing
                    ? 'nexus-accent-border-strong nexus-accent-soft nexus-accent-text'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Sliders size={14} />
                {editing ? 'Fechar Editor' : 'Editar Imagem'}
              </button>
              <button
                type="button"
                onClick={handleSetWallpaper}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <Monitor size={14} className="nexus-accent-text" />
                Usar como Fundo
              </button>
            </>
          )}
        </div>

        {selected && !editing && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
              aria-label="Reduzir zoom"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-white/10"
            >
              <ZoomOut size={15} />
            </button>
            <span className="text-xs font-mono tabular-nums px-1.5">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
              aria-label="Aumentar zoom"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-white/10"
            >
              <ZoomIn size={15} />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              aria-label={`Baixar ${selected.name}`}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-white/10"
            >
              <Download size={15} />
            </button>
            <button
              type="button"
              onClick={() => {
                moveToTrashAction(selected.id);
                setSelectedId(null);
                showToast(`"${selected.name}" movido para a Lixeira.`, 'info');
              }}
              aria-label={`Mover ${selected.name} para a Lixeira`}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-red-500 hover:bg-red-500/10"
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>

      {/* Main Viewer + Optional Editor Panel */}
      {images.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
          <ImageIcon size={32} className="text-slate-400" />
          <p className="text-sm font-medium">Nenhuma foto na galeria</p>
          <p className="text-xs text-slate-500">
            Toque em &ldquo;Importar Foto&rdquo; para carregar imagens do seu dispositivo.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 flex flex-col md:flex-row min-h-0">
            <div className="flex-1 overflow-auto flex items-center justify-center p-4 bg-slate-950">
              {selected && !brokenIds[selected.id] ? (
                <img
                  src={selected.mediaUrl}
                  alt={selected.name}
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenIds((prev) => ({...prev, [selected.id]: true}))}
                  style={{
                    filter: editing ? filterCss : undefined,
                    transform: transformCss,
                  }}
                  className="max-h-full max-w-full object-contain rounded-lg transition-transform duration-150"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 p-8 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400">
                  <ImageIcon size={32} />
                  <span className="text-xs">{selected?.name ?? 'Imagem indisponível'}</span>
                </div>
              )}
            </div>

            {editing && selected && (
              <aside
                aria-label="Editor de imagens rápido"
                className="md:w-64 shrink-0 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] p-4 overflow-y-auto nexus-scroll space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-display font-semibold">Editor Rápido</span>
                  <button
                    type="button"
                    onClick={() => setEdits(DEFAULT_EDITS)}
                    className="text-[11px] text-slate-500 hover:underline"
                  >
                    Resetar
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEdits((e) => ({...e, rotate: (e.rotate + 90) % 360}))
                    }
                    className="h-9 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCw size={14} />
                    Girar 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => setEdits((e) => ({...e, flipX: !e.flipX}))}
                    className="h-9 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <FlipHorizontal2 size={14} />
                    Espelhar
                  </button>
                </div>

                {(
                  [
                    {key: 'brightness', label: 'Brilho', min: 50, max: 160},
                    {key: 'contrast', label: 'Contraste', min: 50, max: 160},
                    {key: 'saturate', label: 'Saturação', min: 0, max: 200},
                    {key: 'grayscale', label: 'Preto e Branco', min: 0, max: 100},
                    {key: 'sepia', label: 'Sépia', min: 0, max: 100},
                  ] as const
                ).map((ctrl) => (
                  <div key={ctrl.key} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor={`edit-${ctrl.key}`} className="text-slate-600 dark:text-slate-300">
                        {ctrl.label}
                      </label>
                      <span className="font-mono tabular-nums nexus-accent-text">
                        {edits[ctrl.key]}%
                      </span>
                    </div>
                    <input
                      id={`edit-${ctrl.key}`}
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={edits[ctrl.key]}
                      onChange={(e) =>
                        setEdits((prev) => ({...prev, [ctrl.key]: Number(e.target.value)}))
                      }
                      className="w-full cursor-pointer"
                    />
                  </div>
                ))}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleSaveEditedCopy()}
                    className="flex-1 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Save size={14} />
                    {savingEdit ? 'Salvando...' : 'Salvar Cópia'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEdits(DEFAULT_EDITS);
                    }}
                    aria-label="Cancelar edição"
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                  >
                    <X size={15} />
                  </button>
                </div>
              </aside>
            )}
          </div>

          {selected && (
            <div className="px-4 py-1.5 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-[#0B1220] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between font-mono tabular-nums">
              <span className="truncate font-sans font-medium text-slate-800 dark:text-slate-200">
                {selected.name}
              </span>
              <span>{formatBytes(selected.sizeBytes)}</span>
            </div>
          )}

          {/* Thumbnails */}
          <div className="p-2.5 bg-slate-100 dark:bg-[#070B14] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto nexus-scroll shrink-0">
            {images.map((img) => {
              const active = selected?.id === img.id;
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(img.id);
                    setZoom(1);
                    setEdits(DEFAULT_EDITS);
                  }}
                  aria-label={`Visualizar ${img.name}`}
                  className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                    active
                      ? 'nexus-accent-border-strong scale-[1.03]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.mediaUrl}
                    alt={img.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
