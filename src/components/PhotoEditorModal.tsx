import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  FlipHorizontal2,
  Pencil,
  RotateCcw,
  RotateCw,
  Undo2,
  X,
} from 'lucide-react';
import { AttachedImage, LanguageMode } from '../types/chat';

interface PhotoEditorModalProps {
  open: boolean;
  image: AttachedImage | null;
  language: LanguageMode;
  onApply: (updated: AttachedImage) => void;
  onCancel: () => void;
}

type CropPreset = 'original' | '1:1' | '4:3' | '16:9';
type FilterPreset = 'none' | 'vivid' | 'warm' | 'cool' | 'bw';

const FILTER_CSS: Record<FilterPreset, string> = {
  none: '',
  vivid: 'contrast(1.12) saturate(1.3)',
  warm: 'sepia(0.24) saturate(1.18) brightness(1.04)',
  cool: 'hue-rotate(14deg) saturate(0.95) brightness(1.03)',
  bw: 'grayscale(1) contrast(1.08)',
};

const DRAW_COLORS = ['#0284c7', '#ffffff', '#f43f5e', '#0f172a', '#facc15'];

interface StrokePoint {
  x: number;
  y: number;
}
interface Stroke {
  color: string;
  size: number;
  points: StrokePoint[];
}

export function PhotoEditorModal({
  open,
  image,
  language,
  onApply,
  onCancel,
}: PhotoEditorModalProps) {
  const isBn = language === 'bn';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const isDrawingRef = useRef(false);

  const [imgReady, setImgReady] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [crop, setCrop] = useState<CropPreset>('original');
  const [filter, setFilter] = useState<FilterPreset>('none');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);

  const [drawMode, setDrawMode] = useState(false);
  const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);

  const resetAll = useCallback(() => {
    setRotation(0);
    setFlipped(false);
    setCrop('original');
    setFilter('none');
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setStrokes([]);
    setDrawMode(false);
  }, []);

  useEffect(() => {
    if (!open || !image) return;
    resetAll();
    setImgReady(false);

    const img = new Image();
    img.onload = () => {
      loadedImgRef.current = img;
      setImgReady(true);
    };
    img.src = image.dataUrl;
  }, [open, image, resetAll]);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = loadedImgRef.current;
    if (!canvas || !img) return;

    const isQuarterTurn = rotation % 180 !== 0;
    const rotatedW = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
    const rotatedH = isQuarterTurn ? img.naturalWidth : img.naturalHeight;

    // Compute centered crop dimensions in rotated coordinate space
    let cropW = rotatedW;
    let cropH = rotatedH;
    if (crop !== 'original') {
      const targetRatio = crop === '1:1' ? 1 : crop === '4:3' ? 4 / 3 : 16 / 9;
      const currentRatio = rotatedW / rotatedH;
      if (currentRatio > targetRatio) {
        cropW = Math.round(rotatedH * targetRatio);
      } else {
        cropH = Math.round(rotatedW / targetRatio);
      }
    }

    const maxEdge = 1024;
    const scale = Math.min(1, maxEdge / Math.max(cropW, cropH));
    canvas.width = Math.max(1, Math.round(cropW * scale));
    canvas.height = Math.max(1, Math.round(cropH * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const presetFilter = FILTER_CSS[filter];
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) ${presetFilter}`.trim();

    ctx.translate(canvas.width / 2, canvas.height / 2);
    if (flipped) ctx.scale(-1, 1);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(
      img,
      (-img.naturalWidth * scale) / 2,
      (-img.naturalHeight * scale) / 2,
      img.naturalWidth * scale,
      img.naturalHeight * scale
    );
    ctx.restore();

    // Draw freehand strokes normalized to [0..1] canvas coordinates
    if (strokes.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const stroke of strokes) {
        if (stroke.points.length < 2) continue;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.size * Math.max(canvas.width, canvas.height);
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x * canvas.width, stroke.points[0].y * canvas.height);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x * canvas.width, stroke.points[i].y * canvas.height);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [brightness, contrast, crop, filter, flipped, rotation, saturation, strokes]);

  useEffect(() => {
    if (imgReady) {
      renderCanvas();
    }
  }, [imgReady, renderCanvas]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawMode) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    setStrokes((prev) => [...prev, { color: drawColor, size: 0.008, points: [pt] }]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawMode || !isDrawingRef.current) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const last = copy[copy.length - 1];
      copy[copy.length - 1] = { ...last, points: [...last.points, pt] };
      return copy;
    });
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    const outputUrl = canvas.toDataURL('image/jpeg', 0.86);
    const commaIdx = outputUrl.indexOf(',');
    onApply({
      dataUrl: outputUrl,
      base64: commaIdx >= 0 ? outputUrl.slice(commaIdx + 1) : '',
      mimeType: 'image/jpeg',
      name: image.name,
    });
  };

  if (!open || !image) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full sm:max-w-xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 className={`text-base font-semibold text-slate-900 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
            {isBn ? 'ছবি এডিট করুন' : 'Edit photo'}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={resetAll}
              className="min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isBn ? 'রিসেট' : 'Reset'}</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Canvas preview */}
        <div className="flex-1 min-h-[220px] bg-slate-100 flex items-center justify-center p-4 overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`max-h-[40dvh] max-w-full rounded-2xl shadow-sm bg-white ${
              drawMode ? 'cursor-crosshair touch-none' : ''
            }`}
          />
        </div>

        {/* Controls */}
        <div className="p-4 space-y-3.5 border-t border-slate-200 overflow-y-auto shrink-0">
          {/* Transform & Draw row */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {isBn ? 'ঘোরান' : 'Rotate'}
            </button>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                flipped
                  ? 'border-sky-400 bg-sky-50 text-sky-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              {isBn ? 'উল্টান' : 'Flip'}
            </button>
            <button
              type="button"
              onClick={() => setDrawMode((d) => !d)}
              className={`min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                drawMode
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              {isBn ? 'আঁকুন' : 'Draw'}
            </button>
            {strokes.length > 0 && (
              <button
                type="button"
                onClick={() => setStrokes((s) => s.slice(0, -1))}
                className="min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                aria-label="Undo"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {drawMode && (
            <div className="flex items-center gap-2">
              {DRAW_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setDrawColor(color)}
                  className={`h-7 w-7 rounded-full border-2 cursor-pointer transition-transform ${
                    drawColor === color ? 'border-sky-600 scale-110' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={`Brush color ${color}`}
                />
              ))}
            </div>
          )}

          {/* Crop presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'original', label: isBn ? 'মূল' : 'Original' },
                { id: '1:1', label: '1:1' },
                { id: '4:3', label: '4:3' },
                { id: '16:9', label: '16:9' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setCrop(item.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  crop === item.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Filter presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'none', label: isBn ? 'স্বাভাবিক' : 'Normal' },
                { id: 'vivid', label: 'Vivid' },
                { id: 'warm', label: 'Warm' },
                { id: 'cool', label: 'Cool' },
                { id: 'bw', label: 'B&W' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === item.id
                    ? 'bg-sky-100 text-sky-800 border border-sky-300'
                    : 'bg-slate-50 text-slate-600 border border-slate-200 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Adjustment sliders */}
          <div className="grid grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500 flex justify-between">
                <span>{isBn ? 'আলো' : 'Light'}</span>
                <span className="tabular-nums">{brightness}%</span>
              </span>
              <input
                type="range"
                min={50}
                max={160}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 flex justify-between">
                <span>{isBn ? 'কনট্রাস্ট' : 'Contrast'}</span>
                <span className="tabular-nums">{contrast}%</span>
              </span>
              <input
                type="range"
                min={50}
                max={160}
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 flex justify-between">
                <span>{isBn ? 'রঙ' : 'Color'}</span>
                <span className="tabular-nums">{saturation}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={180}
                value={saturation}
                onChange={(e) => setSaturation(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </label>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 min-h-[44px] rounded-xl bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              {isBn ? 'সংরক্ষণ করুন' : 'Apply Edit'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
