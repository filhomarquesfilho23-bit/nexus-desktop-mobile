import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Film, Pause, Play, RotateCcw, Upload} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {formatBytes} from '../../utils/filesystem';

interface VideoPlayerAppProps {
  initialFileId?: string;
}

const DEMO_DURATION_SEC = 18;

export const VideoPlayerApp: React.FC<VideoPlayerAppProps> = ({initialFileId}) => {
  const {files, createFileAction, showToast} = useOS();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const videos = useMemo(
    () => files.filter((f) => !f.trashed && f.type === 'video' && f.mediaUrl),
    [files]
  );

  const [selectedId, setSelectedId] = useState<string>(initialFileId ?? 'demo-reel');
  const [demoPlaying, setDemoPlaying] = useState(true);
  const [demoProgress, setDemoProgress] = useState(0);

  useEffect(() => {
    if (initialFileId) setSelectedId(initialFileId);
  }, [initialFileId]);

  const activeVideo = videos.find((v) => v.id === selectedId) ?? null;

  // Built-in interactive procedural showcase reel when playing demo clip
  useEffect(() => {
    if (activeVideo) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = (ts - lastTs) / 1000;
      lastTs = ts;
      if (demoPlaying) {
        setDemoProgress((prev) => (prev + dt >= DEMO_DURATION_SEC ? 0 : prev + dt));
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#04070F';
      ctx.fillRect(0, 0, w, h);

      const t = ts * 0.0012;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const y =
            h * 0.5 +
            Math.sin(x * 0.009 + t * (1.2 + i * 0.25) + i * 1.4) * (34 + i * 14) +
            Math.cos(x * 0.004 - t * 0.8) * 18;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = i === 0 ? 'rgba(0, 168, 255, 0.85)' : `rgba(56, 189, 248, ${0.32 - i * 0.06})`;
        ctx.lineWidth = i === 0 ? 2.5 : 1.4;
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
      ctx.font = '600 18px Outfit, sans-serif';
      ctx.fillText('NEXUS Visual Reel', 24, 38);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
      ctx.font = '400 12px "JetBrains Mono", monospace';
      ctx.fillText('Importe qualquer vídeo MP4 ou WebM do seu aparelho', 24, 58);

      if (demoPlaying) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [activeVideo, demoPlaying]);

  const handleImportVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const url = URL.createObjectURL(picked);
    const res = createFileAction(ROOT_FOLDER_IDS.VIDEOS, picked.name, 'video', {
      mediaUrl: url,
      mimeType: picked.type,
      sizeBytes: picked.size,
    });
    e.target.value = '';
    if (res.created) {
      setSelectedId(res.created.id);
      showToast(`Vídeo "${picked.name}" carregado.`, 'success');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 whitespace-nowrap"
          >
            <Upload size={14} />
            Abrir Vídeo do Aparelho
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleImportVideo}
            className="hidden"
            aria-label="Selecionar vídeo do dispositivo"
          />
        </div>

        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {activeVideo ? `${activeVideo.name} · ${formatBytes(activeVideo.sizeBytes)}` : 'Demonstração Visual NEXUS'}
        </span>
      </div>

      {/* Player Stage */}
      <div className="flex-1 bg-black flex flex-col items-center justify-center min-h-0 p-3">
        {activeVideo?.mediaUrl ? (
          <video
            key={activeVideo.id}
            src={activeVideo.mediaUrl}
            controls
            playsInline
            className="max-h-full max-w-full rounded-xl bg-black"
          />
        ) : (
          <div className="w-full max-w-2xl flex flex-col gap-3">
            <canvas
              ref={canvasRef}
              width={640}
              height={320}
              className="w-full aspect-[2/1] rounded-xl border border-slate-800 bg-[#04070F]"
            />
            <div className="flex items-center gap-3 px-2">
              <button
                type="button"
                onClick={() => setDemoPlaying((p) => !p)}
                aria-label={demoPlaying ? 'Pausar vídeo' : 'Reproduzir vídeo'}
                className="w-10 h-10 rounded-xl nexus-accent-bg text-slate-950 flex items-center justify-center shrink-0"
              >
                {demoPlaying ? <Pause size={17} /> : <Play size={17} />}
              </button>
              <button
                type="button"
                onClick={() => setDemoProgress(0)}
                aria-label="Reiniciar vídeo"
                className="w-10 h-10 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center shrink-0 hover:bg-slate-700"
              >
                <RotateCcw size={16} />
              </button>
              <input
                type="range"
                min={0}
                max={DEMO_DURATION_SEC}
                step={0.1}
                value={demoProgress}
                onChange={(e) => setDemoProgress(Number(e.target.value))}
                aria-label="Linha do tempo do vídeo"
                className="flex-1 accent-sky-400"
              />
              <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
                0:{String(Math.floor(demoProgress)).padStart(2, '0')} / 0:{DEMO_DURATION_SEC}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Video Queue */}
      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex items-center gap-2 overflow-x-auto nexus-scroll shrink-0">
        <button
          type="button"
          onClick={() => setSelectedId('demo-reel')}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ${
            selectedId === 'demo-reel'
              ? 'bg-sky-500/15 border-sky-500/40 nexus-accent-text'
              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Film size={14} />
          Demonstração NEXUS
        </button>

        {videos.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setSelectedId(v.id)}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ${
              selectedId === v.id
                ? 'bg-sky-500/15 border-sky-500/40 nexus-accent-text'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Film size={14} />
            <span className="max-w-[160px] truncate">{v.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
