import React, {useEffect, useRef, useState} from 'react';
import {
  Circle,
  Eraser,
  Minus,
  Pencil,
  RotateCcw,
  Save,
  Square,
  Trash2,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';

type PaintTool = 'pencil' | 'eraser' | 'line' | 'rect' | 'circle';

const COLORS = [
  '#00A8FF',
  '#38BDF8',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#A855F7',
  '#FFFFFF',
  '#0F172A',
];

export const PaintApp: React.FC = () => {
  const {createFileAction, showToast} = useOS();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<PaintTool>('pencil');
  const [color, setColor] = useState('#00A8FF');
  const [brushSize, setBrushSize] = useState(4);
  const [history, setHistory] = useState<string[]>([]);

  const drawingRef = useRef(false);
  const startPosRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const snapshotRef = useRef<ImageData | null>(null);

  const resetCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#070C17';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHistory([canvas.toDataURL('image/png')]);
  };

  useEffect(() => {
    resetCanvas();
  }, []);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    drawingRef.current = true;
    startPosRef.current = pt;
    snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = tool === 'eraser' ? brushSize * 3 : brushSize;
    ctx.strokeStyle = tool === 'eraser' ? '#070C17' : color;

    if (tool === 'pencil' || tool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getPoint(e);

    if (tool === 'pencil' || tool === 'eraser') {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      return;
    }

    if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
    }
    const start = startPosRef.current;
    ctx.beginPath();
    if (tool === 'line') {
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(pt.x, pt.y);
    } else if (tool === 'rect') {
      ctx.rect(start.x, start.y, pt.x - start.x, pt.y - start.y);
    } else if (tool === 'circle') {
      const radius = Math.hypot(pt.x - start.x, pt.y - start.y);
      ctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
    }
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      setHistory((prev) => [...prev.slice(-14), canvas.toDataURL('image/png')]);
    }
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const nextHistory = history.slice(0, -1);
    const prevUrl = nextHistory[nextHistory.length - 1];
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = prevUrl;
    setHistory(nextHistory);
  };

  const handleSaveToGallery = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const name = `Desenho_${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.png`;
    const res = createFileAction(ROOT_FOLDER_IDS.IMAGES, name, 'image', {
      mediaUrl: dataUrl,
      mimeType: 'image/png',
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
    });
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`Desenho "${name}" salvo na Galeria de Fotos.`, 'success');
  };

  return (
    <div className="h-full flex flex-col bg-slate-100 dark:bg-[#060A12] text-slate-900 dark:text-slate-100">
      {/* Tool Ribbon */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            {id: 'pencil' as const, label: 'Pincel', icon: Pencil},
            {id: 'line' as const, label: 'Linha', icon: Minus},
            {id: 'rect' as const, label: 'Retângulo', icon: Square},
            {id: 'circle' as const, label: 'Círculo', icon: Circle},
            {id: 'eraser' as const, label: 'Borracha', icon: Eraser},
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                aria-label={item.label}
                className={`px-2.5 h-8 rounded-lg text-xs font-medium inline-flex items-center gap-1 border ${
                  tool === item.id
                    ? 'nexus-accent-soft nexus-accent-text nexus-accent-border'
                    : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                <Icon size={13} />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  if (tool === 'eraser') setTool('pencil');
                }}
                aria-label={`Cor ${c}`}
                style={{backgroundColor: c}}
                className={`w-5 h-5 rounded-full border ${
                  color === c ? 'ring-2 ring-sky-400 border-white scale-110' : 'border-slate-600'
                }`}
              />
            ))}
          </div>

          <input
            type="range"
            min={1}
            max={20}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            aria-label="Espessura do traço"
            className="w-20"
          />

          <button
            type="button"
            disabled={history.length <= 1}
            onClick={handleUndo}
            aria-label="Desfazer traço"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-200 dark:bg-white/10 disabled:opacity-40"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            onClick={resetCanvas}
            aria-label="Limpar quadro"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-200 dark:bg-white/10 hover:text-red-400"
          >
            <Trash2 size={14} />
          </button>
          <button
            type="button"
            onClick={handleSaveToGallery}
            className="px-3 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 inline-flex items-center gap-1.5"
          >
            <Save size={13} />
            Salvar na Galeria
          </button>
        </div>
      </div>

      {/* Canvas Surface */}
      <div className="flex-1 p-3 flex items-center justify-center overflow-hidden">
        <canvas
          ref={canvasRef}
          width={960}
          height={560}
          data-testid="paint-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full max-w-full max-h-full object-contain rounded-xl border border-slate-300 dark:border-slate-800 shadow-xl touch-none cursor-crosshair bg-[#070C17]"
        />
      </div>
    </div>
  );
};
