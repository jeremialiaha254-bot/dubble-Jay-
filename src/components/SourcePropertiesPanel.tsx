import React, { useRef } from 'react';
import {
  BellRing,
  FlipHorizontal2,
  Globe,
  ImagePlus,
  ListVideo,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Smartphone,
  SwitchCamera,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CameraEffects,
  CameraMaskShape,
  LayerFilter,
  LowerThirdStyle,
  OrientationMode,
  PlaylistItem,
  RemotePhoneState,
  SceneLayer,
  SquareEffectConfig,
  SquareEffectType,
  StatsStyle,
  TextOverlayStyle,
  VisualizerStyle,
  WebOverlayLayout,
  WidgetMode,
} from '../types/studio';
import { OVERLAY_PRESETS, STUDIO_ASSETS } from '../data/defaultStudio';

interface SourcePropertiesPanelProps {
  layer: SceneLayer | undefined;
  activeTab: 'basic' | 'effects';
  onChangeTab: (tab: 'basic' | 'effects') => void;
  orientation: OrientationMode;
  videoDevices: MediaDeviceInfo[];
  cameraConnected: boolean;
  onUpdateLayer: (layerId: string, patch: Partial<SceneLayer>) => void;
  onReconnectWebcam: (
    layerId: string,
    deviceId?: string,
    facingMode?: 'user' | 'environment'
  ) => void;
  onDisconnectWebcam: (layerId: string) => void;
  onRestartScreenShare: (layerId: string) => void;
  remotePhone?: RemotePhoneState;
  onOpenConnectPhone?: () => void;
  onSendPhoneControl?: (action: 'flip-camera' | 'toggle-mute' | 'toggle-video' | 'disconnect') => void;
  onClose?: () => void;
  onDeleteLayer?: (layerId: string) => void;
}

const FILTERS: { id: LayerFilter; label: string }[] = [
  { id: 'none', label: 'Normal' },
  { id: 'studio', label: 'Studio' },
  { id: 'warm', label: 'Warm' },
  { id: 'cool', label: 'Cool' },
  { id: 'vivid', label: 'Vivid' },
  { id: 'cinema', label: 'Cinema' },
  { id: 'noir', label: 'Noir' },
  { id: 'vintage', label: 'Vintage' },
];

const MASK_SHAPES: { id: CameraMaskShape; label: string }[] = [
  { id: 'rect', label: 'Rect' },
  { id: 'circle', label: 'Circle' },
  { id: 'pill', label: 'Pill' },
];

const ACCENT_SWATCHES = ['#2563EB', '#E11D48', '#16A34A', '#D97706', '#8B5CF6', '#06B6D4', '#475569'];
const BORDER_SWATCHES = ['#FFFFFF', '#2563EB', '#E11D48', '#16A34A', '#D97706'];

const LOWER_THIRD_STYLES: { id: LowerThirdStyle; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'breaking_news', label: 'Breaking' },
  { id: 'studio_show', label: 'Studio' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'sports', label: 'Sports' },
  { id: 'minimal_glass', label: 'Minimal' },
  { id: 'ticker_bar', label: 'Ticker' },
  { id: 'spotlight', label: 'Spotlight' },
];

const LOWER_THIRD_PRESETS = OVERLAY_PRESETS.filter((p) => p.category === 'lower_third');

const DEFAULT_EFFECTS: CameraEffects = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  exposure: 0,
  warmth: 0,
  hueRotate: 0,
  sepia: 0,
  sharpness: 0,
  blur: 0,
  softGlow: 0,
  vignette: 0,
  zoom: 1,
  maskShape: 'rect',
  borderWidth: 0,
  borderColor: '#FFFFFF',
  chromaKeyEnabled: false,
  chromaKeyColor: 'green',
  chromaKeySimilarity: 42,
};

const SQUARE_FX_TYPES: { id: SquareEffectType; label: string }[] = [
  { id: 'glow', label: 'Glow' },
  { id: 'blur', label: 'Blur' },
  { id: 'pixelate', label: 'Pixelate' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'tint', label: 'Tint' },
  { id: 'mono', label: 'Mono' },
  { id: 'invert', label: 'Invert' },
  { id: 'custom', label: 'Custom' },
];

const DEFAULT_SQUARE_FX: SquareEffectConfig = {
  fxType: 'glow',
  intensity: 60,
  tintColor: '#2563EB',
  hueRotate: 0,
  brightness: 105,
  contrast: 110,
  blurPx: 0,
  borderWidth: 2,
  borderColor: '#3B82F6',
};

export const SourcePropertiesPanel: React.FC<SourcePropertiesPanelProps> = ({
  layer,
  activeTab,
  onChangeTab,
  orientation,
  videoDevices,
  cameraConnected,
  onUpdateLayer,
  onReconnectWebcam,
  onDisconnectWebcam,
  onRestartScreenShare,
  remotePhone,
  onOpenConnectPhone,
  onSendPhoneControl,
  onClose,
  onDeleteLayer,
}) => {
  const slideInputRef = useRef<HTMLInputElement | null>(null);
  const mediaSwapInputRef = useRef<HTMLInputElement | null>(null);
  const playlistInputRef = useRef<HTMLInputElement | null>(null);

  if (!layer) {
    return (
      <div className="flex-1 p-4 flex flex-col justify-center text-center min-h-[160px]">
        <p className="font-display text-xs font-semibold text-[#E6EAF2] mb-1">
          Layer Inspector
        </p>
        <p className="text-xs text-[#94A3B8]">
          Select any camera or source on the canvas to adjust framing, color filters, beauty glow, shapes, and real-time OBS widgets.
        </p>
      </div>
    );
  }

  const supportsEffects =
    layer.kind === 'webcam' ||
    layer.kind === 'screen' ||
    layer.kind === 'image' ||
    layer.kind === 'video' ||
    layer.kind === 'playlist' ||
    layer.kind === 'slideshow' ||
    layer.kind === 'camera_fx' ||
    layer.kind === 'remote_phone';

  const fx: CameraEffects = {
    ...DEFAULT_EFFECTS,
    ...(layer.effects || {}),
  };

  const updateEffects = (patch: Partial<CameraEffects>) => {
    onUpdateLayer(layer.id, {
      effects: {
        ...fx,
        ...patch,
      },
    });
  };

  const resetEffects = () => {
    onUpdateLayer(layer.id, {
      filter: 'none',
      effects: { ...DEFAULT_EFFECTS },
    });
  };

  const showEffectsTab = supportsEffects && activeTab === 'effects';

  const sfx: SquareEffectConfig = {
    ...DEFAULT_SQUARE_FX,
    ...(layer.squareFx || {}),
  };

  const updateSquareFx = (patch: Partial<SquareEffectConfig>) => {
    onUpdateLayer(layer.id, {
      squareFx: {
        ...sfx,
        ...patch,
      },
    });
  };

  const snapToCenterSquare = () => {
    if (orientation === 'landscape') {
      onUpdateLayer(layer.id, {
        x: 0.375,
        y: 0.2778,
        width: 0.25,
        height: 0.4444,
      });
    } else {
      onUpdateLayer(layer.id, {
        x: 0.2778,
        y: 0.375,
        width: 0.4444,
        height: 0.25,
      });
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0">
      <div className="px-4 py-2 border-b border-[#262E3F] flex items-center justify-between gap-2">
        <h2 className="font-display text-xs font-semibold text-[#E6EAF2] truncate">
          {layer.name}
        </h2>

        <div className="flex items-center gap-1.5 shrink-0">
          {supportsEffects && (
            <div className="flex items-center p-0.5 bg-[#0B0E14] border border-[#262E3F] rounded-md shrink-0">
              <button
                type="button"
                onClick={() => onChangeTab('basic')}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                  !showEffectsTab
                    ? 'bg-[#1B212E] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Basic
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('effects')}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                  showEffectsTab
                    ? 'bg-blue-600 text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Effects
              </button>
            </div>
          )}

          {onDeleteLayer && (
            <button
              type="button"
              onClick={() => onDeleteLayer(layer.id)}
              className="p-1 text-[#94A3B8] hover:text-[#F43F5E] rounded hover:bg-[#1B212E] transition-colors"
              title="Remove open layer"
              aria-label={`Remove ${layer.name}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E] transition-colors"
              title="Close layer inspector"
              aria-label="Close layer inspector"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 p-4 space-y-4 overflow-y-auto">
        {showEffectsTab ? (
          <>
            {/* Color Look Presets */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#94A3B8]">
                  Color Look
                </label>
                <button
                  type="button"
                  onClick={resetEffects}
                  className="flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdateLayer(layer.id, { filter: f.id })}
                    className={`py-1.5 px-1.5 text-[11px] font-medium rounded-md border transition-colors truncate ${
                      layer.filter === f.id
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {layer.kind === 'camera_fx' && (
              <div className="grid grid-cols-2 gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(layer.id, { x: 0, y: 0, width: 1, height: 1 })
                  }
                  className="py-1.5 px-2 text-[11px] font-medium rounded-md bg-[#0B0E14] border border-[#262E3F] text-[#E6EAF2] hover:border-blue-500/60 transition-colors"
                >
                  Full Frame
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(layer.id, { x: 0.5, y: 0, width: 0.5, height: 1 })
                  }
                  className="py-1.5 px-2 text-[11px] font-medium rounded-md bg-[#0B0E14] border border-[#262E3F] text-[#E6EAF2] hover:border-blue-500/60 transition-colors"
                >
                  50% Split Compare
                </button>
              </div>
            )}

            {/* Tone, Contrast, Saturation & Clarity */}
            <div className="space-y-3 pt-2 border-t border-[#262E3F]">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Contrast</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.contrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={200}
                  step={2}
                  value={fx.contrast}
                  onChange={(e) => updateEffects({ contrast: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Saturation</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.saturation}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={250}
                  step={5}
                  value={fx.saturation}
                  onChange={(e) => updateEffects({ saturation: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Brightness</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.brightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={160}
                  step={2}
                  value={fx.brightness}
                  onChange={(e) => updateEffects({ brightness: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Exposure</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {(fx.exposure ?? 0) > 0 ? `+${fx.exposure}` : (fx.exposure ?? 0)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={2}
                  value={fx.exposure ?? 0}
                  onChange={(e) => updateEffects({ exposure: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Temperature</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.warmth > 0 ? `+${fx.warmth}` : fx.warmth}
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={2}
                  value={fx.warmth}
                  onChange={(e) => updateEffects({ warmth: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Hue Shift</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.hueRotate ?? 0}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={5}
                  value={fx.hueRotate ?? 0}
                  onChange={(e) => updateEffects({ hueRotate: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Clarity / Sharpness</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.sharpness ?? 0}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={fx.sharpness ?? 0}
                  onChange={(e) => updateEffects({ sharpness: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Soft Skin Glow</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.softGlow}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={fx.softGlow}
                  onChange={(e) => updateEffects({ softGlow: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Lens Blur</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.blur ?? 0}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  step={1}
                  value={fx.blur ?? 0}
                  onChange={(e) => updateEffects({ blur: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            {/* Lens & Frame Mask */}
            <div className="space-y-3 pt-2 border-t border-[#262E3F]">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1.5">
                  Camera Mask Shape
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {MASK_SHAPES.map((shape) => (
                    <button
                      key={shape.id}
                      type="button"
                      onClick={() => updateEffects({ maskShape: shape.id })}
                      className={`py-1.5 px-2 text-[11px] font-medium rounded-md border transition-colors ${
                        fx.maskShape === shape.id
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {shape.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Digital Zoom</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.zoom.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2}
                  step={0.05}
                  value={fx.zoom}
                  onChange={(e) => updateEffects({ zoom: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Vignette</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.vignette}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={fx.vignette}
                  onChange={(e) => updateEffects({ vignette: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#94A3B8]">Frame Border</span>
                  <span className="font-mono text-[#E6EAF2] tabular-nums">
                    {fx.borderWidth}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={fx.borderWidth}
                  onChange={(e) => updateEffects({ borderWidth: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
                {fx.borderWidth > 0 && (
                  <div className="flex items-center gap-2 mt-2">
                    {BORDER_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateEffects({ borderColor: hex })}
                        style={{ backgroundColor: hex }}
                        className={`w-5 h-5 rounded border-2 transition-transform ${
                          fx.borderColor === hex ? 'border-blue-400 scale-110' : 'border-[#262E3F]'
                        }`}
                        aria-label={`Border color ${hex}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Chroma Key / Green Screen */}
            {layer.kind !== 'camera_fx' && (
              <div className="space-y-2.5 pt-2 border-t border-[#262E3F]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#E6EAF2]">
                    Chroma Key
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={fx.chromaKeyEnabled}
                    onClick={() =>
                      updateEffects({ chromaKeyEnabled: !fx.chromaKeyEnabled })
                    }
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors ${
                      fx.chromaKeyEnabled
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8]'
                    }`}
                  >
                    {fx.chromaKeyEnabled ? 'Active' : 'Off'}
                  </button>
                </div>

                {fx.chromaKeyEnabled && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['green', 'blue'] as const).map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => updateEffects({ chromaKeyColor: col })}
                          className={`py-1.5 text-[11px] font-medium rounded border capitalize ${
                            fx.chromaKeyColor === col
                              ? 'bg-blue-600/20 border-blue-500 text-white'
                              : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8]'
                          }`}
                        >
                          {col} Screen
                        </button>
                      ))}
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#94A3B8]">Key Similarity</span>
                        <span className="font-mono text-[#E6EAF2] tabular-nums">
                          {fx.chromaKeySimilarity}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={2}
                        value={fx.chromaKeySimilarity}
                        onChange={(e) =>
                          updateEffects({ chromaKeySimilarity: Number(e.target.value) })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Layer Name */}
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Source Name</label>
              <input
                type="text"
                value={layer.name}
                onChange={(e) => onUpdateLayer(layer.id, { name: e.target.value })}
                className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Hardware / Media Specific Controls */}
            {layer.kind === 'webcam' && (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    Mobile / Phone Lens
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onReconnectWebcam(layer.id, undefined, 'user')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-lg border transition-colors ${
                        (layer.facingMode || 'user') === 'user' && !layer.deviceId
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Front Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => onReconnectWebcam(layer.id, undefined, 'environment')}
                      className={`py-1.5 px-2 text-xs font-medium rounded-lg border transition-colors ${
                        layer.facingMode === 'environment' && !layer.deviceId
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Rear Camera
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Specific Camera Device
                  </label>
                  <select
                    value={layer.deviceId || ''}
                    onChange={(e) =>
                      onReconnectWebcam(
                        layer.id,
                        e.target.value || undefined,
                        layer.facingMode || 'user'
                      )
                    }
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Auto (Front / Rear Lens)</option>
                    {videoDevices.map((dev, i) => (
                      <option key={dev.deviceId || i} value={dev.deviceId}>
                        {dev.label || `Camera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onReconnectWebcam(layer.id, layer.deviceId, layer.facingMode || 'user')
                    }
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{cameraConnected ? 'Refresh Cam' : 'Start Camera'}</span>
                  </button>
                  {cameraConnected && (
                    <button
                      type="button"
                      onClick={() => onDisconnectWebcam(layer.id)}
                      className="py-1.5 px-3 text-xs font-medium bg-[#1B212E] hover:bg-[#E11D48] text-[#E6EAF2] hover:text-white rounded-lg border border-[#262E3F] transition-colors"
                    >
                      Stop
                    </button>
                  )}
                </div>
              </div>
            )}

            {layer.kind === 'remote_phone' && (
              <div className="space-y-2.5 bg-[#0B0E14] border border-[#262E3F] rounded-lg p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-[#E6EAF2]">
                    <Smartphone className="w-3.5 h-3.5 text-blue-400" />
                    <span>2nd Phone Link</span>
                  </span>
                  <span
                    className={`font-mono text-[11px] ${
                      remotePhone?.status === 'connected'
                        ? 'text-emerald-400'
                        : remotePhone?.status === 'connecting'
                        ? 'text-amber-400'
                        : 'text-[#94A3B8]'
                    }`}
                  >
                    {remotePhone?.status === 'connected'
                      ? remotePhone.deviceLabel
                      : remotePhone?.roomId || 'Standby'}
                  </span>
                </div>

                {onOpenConnectPhone && (
                  <button
                    type="button"
                    onClick={onOpenConnectPhone}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>
                      {remotePhone?.status === 'connected'
                        ? 'Manage Phone Connection'
                        : 'Show QR / Pairing Code'}
                    </span>
                  </button>
                )}

                {remotePhone?.status === 'connected' && onSendPhoneControl && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSendPhoneControl('flip-camera')}
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium bg-[#131720] hover:bg-[#1B212E] text-white rounded-lg border border-[#262E3F]"
                    >
                      <SwitchCamera className="w-3.5 h-3.5 text-blue-400" />
                      <span>Flip Lens</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendPhoneControl('disconnect')}
                      className="py-1.5 px-2 text-xs font-medium bg-[#131720] hover:bg-[#E11D48] text-[#E6EAF2] hover:text-white rounded-lg border border-[#262E3F] transition-colors"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            )}

            {layer.kind === 'screen' && (
              <button
                type="button"
                onClick={() => onRestartScreenShare(layer.id)}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-white rounded-lg border border-[#262E3F]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Pick Screen / Window</span>
              </button>
            )}

            {(layer.kind === 'image' || layer.kind === 'video') && (
              <div className="space-y-2">
                <input
                  ref={mediaSwapInputRef}
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = URL.createObjectURL(file);
                      const isVid = file.type.startsWith('video/');
                      onUpdateLayer(layer.id, {
                        kind: isVid ? 'video' : 'image',
                        mediaUrl: url,
                        mediaLoop: isVid ? (layer.mediaLoop ?? true) : undefined,
                        mediaPaused: false,
                        name: file.name.replace(/\.[^.]+$/, '') || layer.name,
                      });
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => mediaSwapInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-white rounded-lg border border-[#334155] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-sky-400" />
                  <span>Replace Media File (Image / Video)</span>
                </button>
              </div>
            )}

            {layer.kind === 'video' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { mediaPaused: !layer.mediaPaused })}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-white rounded-lg border border-[#262E3F]"
                >
                  {layer.mediaPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Play</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { mediaLoop: !(layer.mediaLoop ?? true) })}
                  className={`py-1.5 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    layer.mediaLoop ?? true
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8]'
                  }`}
                >
                  Loop
                </button>
              </div>
            )}

            {/* Text / Lower Third / Clock fields */}
            {(layer.kind === 'text' || layer.kind === 'lower_third' || layer.kind === 'color_bars') && (
              <div className="space-y-3">
                {layer.kind === 'lower_third' && (
                  <>
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1.5">
                        Lower Third Style
                      </label>
                      <div className="grid grid-cols-4 gap-1">
                        {LOWER_THIRD_STYLES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() =>
                              onUpdateLayer(layer.id, { lowerThirdStyle: st.id })
                            }
                            className={`py-1.5 px-1 text-[11px] font-medium rounded border transition-colors truncate ${
                              (layer.lowerThirdStyle || 'classic') === st.id
                                ? 'bg-blue-600/20 border-blue-500 text-white'
                                : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1.5">
                        Quick Samples
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pr-0.5">
                        {LOWER_THIRD_PRESETS.map((preset) => {
                          const tpl = preset.layerTemplate;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() =>
                                onUpdateLayer(layer.id, {
                                  name: tpl.name,
                                  lowerThirdStyle: tpl.lowerThirdStyle,
                                  badgeText: tpl.badgeText,
                                  title: tpl.title,
                                  subtitle: tpl.subtitle,
                                  accentColor: tpl.accentColor,
                                  bgColor: tpl.bgColor,
                                  textColor: tpl.textColor,
                                  x: tpl.x,
                                  y: tpl.y,
                                  width: tpl.width,
                                  height: tpl.height,
                                  borderRadius: tpl.borderRadius,
                                })
                              }
                              className="flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded-md bg-[#0B0E14] border border-[#262E3F] text-[#CBD5E1] hover:text-white hover:border-blue-500/60 transition-colors text-left truncate"
                              title={preset.description}
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: tpl.accentColor || '#2563EB' }}
                              />
                              <span className="truncate">{preset.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        Badge Tag
                      </label>
                      <input
                        type="text"
                        value={layer.badgeText || ''}
                        placeholder="e.g. BREAKING, LIVE SHOW, Q4"
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { badgeText: e.target.value })
                        }
                        className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </>
                )}

                {layer.kind === 'text' && (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1.5">
                        Text Overlay Style
                      </label>
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            { id: 'card', label: 'Card' },
                            { id: 'minimal', label: 'Clean' },
                            { id: 'banner', label: 'Banner' },
                            { id: 'quote', label: 'Quote' },
                          ] as { id: TextOverlayStyle; label: string }[]
                        ).map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() =>
                              onUpdateLayer(layer.id, {
                                textStyle: st.id,
                                bgColor:
                                  st.id === 'minimal'
                                    ? 'transparent'
                                    : layer.bgColor === 'transparent'
                                    ? 'rgba(15, 23, 42, 0.86)'
                                    : layer.bgColor,
                              })
                            }
                            className={`py-1.5 text-[11px] font-medium rounded border transition-colors ${
                              (layer.textStyle || 'card') === st.id
                                ? 'bg-blue-600/20 border-blue-500 text-white'
                                : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-[#94A3B8] mb-1">Alignment</label>
                        <div className="grid grid-cols-3 gap-1">
                          {(['left', 'center', 'right'] as const).map((al) => (
                            <button
                              key={al}
                              type="button"
                              onClick={() => onUpdateLayer(layer.id, { textAlign: al })}
                              className={`py-1 text-[11px] font-medium rounded border capitalize ${
                                (layer.textAlign || 'center') === al
                                  ? 'bg-blue-600/20 border-blue-500 text-white'
                                  : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8]'
                              }`}
                            >
                              {al}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-[#94A3B8]">Size</span>
                          <span className="font-mono text-[#E6EAF2] tabular-nums">
                            {layer.fontSize || 38}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={18}
                          max={72}
                          step={2}
                          value={layer.fontSize || 38}
                          onChange={(e) =>
                            onUpdateLayer(layer.id, { fontSize: Number(e.target.value) })
                          }
                          className="w-full studio-slider mt-1"
                        />
                      </div>
                    </div>

                    {(layer.textStyle || 'card') === 'banner' && (
                      <div>
                        <label className="block text-xs text-[#94A3B8] mb-1">Banner Tag</label>
                        <input
                          type="text"
                          value={layer.badgeText || ''}
                          placeholder="e.g. ANNOUNCEMENT, LIVE"
                          onChange={(e) =>
                            onUpdateLayer(layer.id, { badgeText: e.target.value })
                          }
                          className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    {layer.kind === 'lower_third' ? 'Speaker / Headline' : 'Headline Text'}
                  </label>
                  <input
                    type="text"
                    value={layer.title || ''}
                    onChange={(e) => onUpdateLayer(layer.id, { title: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                {layer.kind !== 'color_bars' && (
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">Subtitle</label>
                    <input
                      type="text"
                      value={layer.subtitle || ''}
                      onChange={(e) => onUpdateLayer(layer.id, { subtitle: e.target.value })}
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}
              </div>
            )}

            {layer.kind === 'clock' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Badge Label</label>
                  <input
                    type="text"
                    value={layer.title || ''}
                    onChange={(e) => onUpdateLayer(layer.id, { title: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Clock Mode</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['elapsed', 'countdown', 'wall'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          onUpdateLayer(layer.id, {
                            clockMode: m,
                            countdownStartedAtMs: m === 'countdown' ? Date.now() : undefined,
                          })
                        }
                        className={`py-1.5 text-[11px] font-medium rounded border capitalize ${
                          (layer.clockMode || 'elapsed') === m
                            ? 'bg-blue-600/15 border-blue-500 text-white'
                            : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8]'
                        }`}
                      >
                        {m === 'wall' ? 'Local' : m}
                      </button>
                    ))}
                  </div>
                </div>
                {(layer.clockMode || 'elapsed') === 'countdown' && (
                  <div className="space-y-2">
                    <label className="block text-xs text-[#94A3B8]">
                      Countdown Duration
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {[60, 180, 300, 600].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            onUpdateLayer(layer.id, {
                              countdownSeconds: sec,
                              countdownStartedAtMs: Date.now(),
                            })
                          }
                          className={`py-1.5 text-[11px] font-mono rounded border ${
                            (layer.countdownSeconds ?? 300) === sec
                              ? 'bg-blue-600/20 border-blue-500 text-white'
                              : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          {sec / 60}m
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(layer.id, { countdownStartedAtMs: Date.now() })
                      }
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-white rounded-lg border border-[#262E3F]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restart Countdown</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {layer.kind === 'fx_square' && (
              <div className="space-y-3.5 pt-1 border-t border-[#262E3F]">
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-medium text-[#E6EAF2]">
                    Square Custom Effect
                  </span>
                  <button
                    type="button"
                    onClick={snapToCenterSquare}
                    className="text-[11px] font-medium text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Center Square
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {SQUARE_FX_TYPES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateSquareFx({ fxType: item.id })}
                      className={`py-1.5 px-1.5 text-[11px] font-medium rounded-md border transition-colors ${
                        sfx.fxType === item.id
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#94A3B8]">Effect Intensity</span>
                    <span className="font-mono text-[#E6EAF2] tabular-nums">
                      {sfx.intensity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={2}
                    value={sfx.intensity}
                    onChange={(e) =>
                      updateSquareFx({ intensity: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                </div>

                {(sfx.fxType === 'tint' || sfx.fxType === 'custom') && (
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1.5">
                      Tint Color
                    </label>
                    <div className="flex items-center gap-2">
                      {['#2563EB', '#E11D48', '#16A34A', '#D97706', '#06B6D4', '#8B5CF6'].map(
                        (hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateSquareFx({ tintColor: hex })}
                            style={{ backgroundColor: hex }}
                            className={`w-5 h-5 rounded border-2 transition-transform ${
                              sfx.tintColor === hex
                                ? 'border-white scale-110'
                                : 'border-transparent'
                            }`}
                            aria-label={`Select tint color ${hex}`}
                          />
                        )
                      )}
                    </div>
                  </div>
                )}

                {sfx.fxType === 'custom' && (
                  <div className="space-y-2.5 pt-2 border-t border-[#262E3F]">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#94A3B8]">Brightness</span>
                        <span className="font-mono text-[#E6EAF2] tabular-nums">
                          {sfx.brightness}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={150}
                        step={2}
                        value={sfx.brightness}
                        onChange={(e) =>
                          updateSquareFx({ brightness: Number(e.target.value) })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#94A3B8]">Contrast</span>
                        <span className="font-mono text-[#E6EAF2] tabular-nums">
                          {sfx.contrast}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={150}
                        step={2}
                        value={sfx.contrast}
                        onChange={(e) =>
                          updateSquareFx({ contrast: Number(e.target.value) })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#94A3B8]">Saturation</span>
                        <span className="font-mono text-[#E6EAF2] tabular-nums">
                          {sfx.saturation ?? 100}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={200}
                        step={5}
                        value={sfx.saturation ?? 100}
                        onChange={(e) =>
                          updateSquareFx({ saturation: Number(e.target.value) })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#94A3B8]">Hue Shift</span>
                        <span className="font-mono text-[#E6EAF2] tabular-nums">
                          {sfx.hueRotate}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={sfx.hueRotate}
                        onChange={(e) =>
                          updateSquareFx({ hueRotate: Number(e.target.value) })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#94A3B8]">Blur</span>
                        <span className="font-mono text-[#E6EAF2] tabular-nums">
                          {sfx.blurPx}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={sfx.blurPx}
                        onChange={(e) =>
                          updateSquareFx({ blurPx: Number(e.target.value) })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#262E3F]">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#94A3B8]">Square Border</span>
                    <span className="font-mono text-[#E6EAF2] tabular-nums">
                      {sfx.borderWidth}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={1}
                    value={sfx.borderWidth}
                    onChange={(e) =>
                      updateSquareFx({ borderWidth: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                  {sfx.borderWidth > 0 && (
                    <div className="flex items-center gap-2 mt-2">
                      {BORDER_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateSquareFx({ borderColor: hex })}
                          style={{ backgroundColor: hex }}
                          className={`w-5 h-5 rounded border-2 transition-transform ${
                            sfx.borderColor === hex
                              ? 'border-blue-400 scale-110'
                              : 'border-[#262E3F]'
                          }`}
                          aria-label={`Square border color ${hex}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {layer.kind === 'color_source' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Primary Color
                    </label>
                    <input
                      type="color"
                      value={layer.bgColor || '#1E3A8A'}
                      onChange={(e) => onUpdateLayer(layer.id, { bgColor: e.target.value })}
                      className="w-full h-8 bg-[#0B0E14] border border-[#262E3F] rounded cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Gradient End
                    </label>
                    <input
                      type="color"
                      value={layer.colorGradientEnd || layer.bgColor || '#0F172A'}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { colorGradientEnd: e.target.value })
                      }
                      className="w-full h-8 bg-[#0B0E14] border border-[#262E3F] rounded cursor-pointer"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#94A3B8]">Gradient Angle</span>
                    <span className="font-mono text-[#E6EAF2] tabular-nums">
                      {layer.colorGradientAngle ?? 135}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={15}
                    value={layer.colorGradientAngle ?? 135}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { colorGradientAngle: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            {layer.kind === 'audio_visualizer' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <div className="pt-2">
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    Spectrum Mode
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['bars', 'mirror', 'wave'] as VisualizerStyle[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateLayer(layer.id, { visualizerStyle: st })}
                        className={`py-1.5 text-[11px] font-medium rounded-md border capitalize ${
                          (layer.visualizerStyle || 'bars') === st
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Audio Input Source
                  </label>
                  <select
                    value={layer.visualizerChannelId || 'master'}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { visualizerChannelId: e.target.value })
                    }
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="master">Master Stereo Bus</option>
                    <option value="ch-mic-1">Mic / Aux 1</option>
                    <option value="ch-desktop">Screen / Desktop Audio</option>
                    <option value="ch-media">Local Video Audio</option>
                    <option value="ch-ambient">Studio Bed Pad</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Display Label
                  </label>
                  <input
                    type="text"
                    value={layer.title || ''}
                    placeholder="e.g. LIVE AUDIO"
                    onChange={(e) => onUpdateLayer(layer.id, { title: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {layer.kind === 'scoreboard' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <div className="pt-2">
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Period / Match Clock Label
                  </label>
                  <input
                    type="text"
                    value={layer.matchPeriod || 'Q3 · LIVE'}
                    onChange={(e) => onUpdateLayer(layer.id, { matchPeriod: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="p-2.5 bg-[#0B0E14] border border-[#262E3F] rounded-lg space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={layer.homeTeam || 'HOME'}
                      onChange={(e) => onUpdateLayer(layer.id, { homeTeam: e.target.value })}
                      className="flex-1 min-w-0 bg-[#131720] border border-[#262E3F] rounded px-2 py-1 text-xs font-semibold text-white focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayer(layer.id, {
                            homeScore: Math.max(0, (layer.homeScore ?? 0) - 1),
                          })
                        }
                        className="p-1 bg-[#1B212E] hover:bg-[#262E3F] text-white rounded border border-[#262E3F]"
                        aria-label="Decrease home score"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-bold tabular-nums text-white">
                        {layer.homeScore ?? 0}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayer(layer.id, {
                            homeScore: (layer.homeScore ?? 0) + 1,
                          })
                        }
                        className="p-1 bg-blue-600 hover:bg-blue-500 text-white rounded"
                        aria-label="Increase home score"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={layer.awayTeam || 'AWAY'}
                      onChange={(e) => onUpdateLayer(layer.id, { awayTeam: e.target.value })}
                      className="flex-1 min-w-0 bg-[#131720] border border-[#262E3F] rounded px-2 py-1 text-xs font-semibold text-white focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayer(layer.id, {
                            awayScore: Math.max(0, (layer.awayScore ?? 0) - 1),
                          })
                        }
                        className="p-1 bg-[#1B212E] hover:bg-[#262E3F] text-white rounded border border-[#262E3F]"
                        aria-label="Decrease away score"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-bold tabular-nums text-white">
                        {layer.awayScore ?? 0}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayer(layer.id, {
                            awayScore: (layer.awayScore ?? 0) + 1,
                          })
                        }
                        className="p-1 bg-[#E11D48] hover:bg-[#BE123C] text-white rounded"
                        aria-label="Increase away score"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {layer.kind === 'alert_banner' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(layer.id, {
                        alertTriggeredAtMs: Date.now(),
                        goalCurrent: (layer.goalCurrent ?? 42) + 1,
                      })
                    }
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>Trigger Live Alert (+1)</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    Alert Event Type
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'follower', label: 'Follower' },
                        { id: 'subscriber', label: 'Subscriber' },
                        { id: 'donation', label: 'Stream Tip' },
                        { id: 'goal', label: 'Goal Bar' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onUpdateLayer(layer.id, { alertType: item.id })}
                        className={`py-1.5 text-[11px] font-medium rounded border ${
                          (layer.alertType || 'goal') === item.id
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Alert / Goal Message
                  </label>
                  <input
                    type="text"
                    value={layer.title || ''}
                    onChange={(e) => onUpdateLayer(layer.id, { title: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">Current</label>
                    <input
                      type="number"
                      min={0}
                      value={layer.goalCurrent ?? 42}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { goalCurrent: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">Target</label>
                    <input
                      type="number"
                      min={1}
                      value={layer.goalTarget ?? 100}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { goalTarget: Math.max(1, Number(e.target.value)) })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {layer.kind === 'slideshow' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <input
                  ref={slideInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length > 0) {
                      const added = files.map((f) => URL.createObjectURL(f));
                      onUpdateLayer(layer.id, {
                        slideUrls: [...(layer.slideUrls || []), ...added],
                      });
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div className="pt-2 flex items-center justify-between">
                  <span className="text-xs text-[#94A3B8]">
                    Slides ({(layer.slideUrls || []).length || 3} active)
                  </span>
                  <button
                    type="button"
                    onClick={() => slideInputRef.current?.click()}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-blue-600 hover:bg-blue-500 text-white rounded"
                  >
                    <ImagePlus className="w-3 h-3" />
                    <span>Add Images</span>
                  </button>
                </div>

                {(layer.slideUrls || []).length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {(layer.slideUrls || []).map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="flex items-center justify-between px-2 py-1 bg-[#0B0E14] border border-[#262E3F] rounded text-[11px] text-[#CBD5E1]"
                      >
                        <span className="truncate">Slide {idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (url.startsWith('blob:')) URL.revokeObjectURL(url);
                            onUpdateLayer(layer.id, {
                              slideUrls: (layer.slideUrls || []).filter((_, i) => i !== idx),
                            });
                          }}
                          className="p-0.5 text-[#94A3B8] hover:text-[#F43F5E]"
                          aria-label={`Remove slide ${idx + 1}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#94A3B8]">Slide Duration</span>
                    <span className="font-mono text-[#E6EAF2] tabular-nums">
                      {layer.slideIntervalSec ?? 4}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={15}
                    step={1}
                    value={layer.slideIntervalSec ?? 4}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { slideIntervalSec: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            {layer.kind === 'playlist' && (() => {
              const items: PlaylistItem[] =
                layer.playlistItems && layer.playlistItems.length > 0
                  ? layer.playlistItems
                  : [
                      {
                        id: 'pl-def-1',
                        name: 'Studio Broadcast Desk',
                        kind: 'image',
                        url: STUDIO_ASSETS.deskBackdrop,
                        durationSec: 5,
                      },
                      {
                        id: 'pl-def-2',
                        name: 'Host Camera Spotlight',
                        kind: 'image',
                        url: STUDIO_ASSETS.hostSample,
                        durationSec: 5,
                      },
                      {
                        id: 'pl-def-3',
                        name: 'Acoustic Stage Backdrop',
                        kind: 'image',
                        url: STUDIO_ASSETS.startingSoonBackdrop,
                        durationSec: 5,
                      },
                    ];
              const currentIdx = Math.max(0, Math.min(items.length - 1, layer.playlistIndex ?? 0));

              const jumpToIndex = (nextIdx: number) => {
                const wrapped = ((nextIdx % items.length) + items.length) % items.length;
                onUpdateLayer(layer.id, {
                  playlistItems: items,
                  playlistIndex: wrapped,
                  playlistAdvanceTriggerMs: Date.now(),
                });
              };

              return (
                <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                  <input
                    ref={playlistInputRef}
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length > 0) {
                        const added: PlaylistItem[] = files.map((file, idx) => ({
                          id: `pl-${Date.now()}-${idx}`,
                          name: file.name.replace(/\.[^.]+$/, '') || `Item ${idx + 1}`,
                          kind: file.type.startsWith('video/') ? 'video' : 'image',
                          url: URL.createObjectURL(file),
                          durationSec: layer.playlistIntervalSec ?? 5,
                        }));
                        const hadCustom = Boolean(layer.playlistItems && layer.playlistItems.length > 0);
                        onUpdateLayer(layer.id, {
                          playlistItems: hadCustom ? [...items, ...added] : added,
                          playlistIndex: hadCustom ? currentIdx : 0,
                          playlistAdvanceTriggerMs: Date.now(),
                        });
                      }
                      e.target.value = '';
                    }}
                  />

                  <div className="pt-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-[#E6EAF2]">
                      <ListVideo className="w-3.5 h-3.5 text-violet-400" />
                      <span>Playlist Queue ({items.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => playlistInputRef.current?.click()}
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors"
                    >
                      <ImagePlus className="w-3 h-3" />
                      <span>Add Media</span>
                    </button>
                  </div>

                  {/* Transport Bar */}
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => jumpToIndex(currentIdx - 1)}
                      className="flex items-center justify-center py-1.5 bg-[#0B0E14] hover:bg-[#1B212E] border border-[#262E3F] rounded-lg text-[#CBD5E1] hover:text-white"
                      title="Previous item"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(layer.id, { playlistPaused: !layer.playlistPaused })
                      }
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-lg border text-xs font-medium ${
                        layer.playlistPaused
                          ? 'bg-amber-600/20 border-amber-500 text-amber-300'
                          : 'bg-blue-600/20 border-blue-500 text-white'
                      }`}
                      title={layer.playlistPaused ? 'Resume playlist' : 'Pause playlist'}
                    >
                      {layer.playlistPaused ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        <Pause className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToIndex(currentIdx + 1)}
                      className="flex items-center justify-center py-1.5 bg-[#0B0E14] hover:bg-[#1B212E] border border-[#262E3F] rounded-lg text-[#CBD5E1] hover:text-white"
                      title="Next item"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(layer.id, { playlistLoop: !(layer.playlistLoop ?? true) })
                      }
                      className={`flex items-center justify-center py-1.5 rounded-lg border ${
                        layer.playlistLoop ?? true
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8]'
                      }`}
                      title="Toggle playlist loop"
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Queue Items List */}
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                    {items.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-xs ${
                          idx === currentIdx
                            ? 'bg-blue-600/15 border-blue-500/60 text-white'
                            : 'bg-[#0B0E14] border-[#262E3F] text-[#CBD5E1]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => jumpToIndex(idx)}
                          className="flex items-center gap-2 flex-1 min-w-0 text-left"
                        >
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#1B212E] text-sky-400 shrink-0 uppercase">
                            {item.kind === 'video' ? 'VID' : 'IMG'}
                          </span>
                          <span className="truncate font-medium">{item.name}</span>
                        </button>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = items.filter((_, i) => i !== idx);
                              onUpdateLayer(layer.id, {
                                playlistItems: next,
                                playlistIndex: Math.min(currentIdx, next.length - 1),
                                playlistAdvanceTriggerMs: Date.now(),
                              });
                            }}
                            className="p-1 text-[#94A3B8] hover:text-[#F43F5E] shrink-0"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-[#94A3B8]">Image Slide Duration</span>
                      <span className="font-mono text-[#E6EAF2] tabular-nums">
                        {layer.playlistIntervalSec ?? 5}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={20}
                      step={1}
                      value={layer.playlistIntervalSec ?? 5}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          playlistIntervalSec: Number(e.target.value),
                        })
                      }
                      className="w-full studio-slider"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg cursor-pointer">
                    <span className="text-xs text-[#E6EAF2]">Show Now-Playing Bar</span>
                    <input
                      type="checkbox"
                      checked={layer.playlistShowBar ?? true}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { playlistShowBar: e.target.checked })
                      }
                      className="accent-blue-500 w-3.5 h-3.5"
                    />
                  </label>
                </div>
              );
            })()}

            {layer.kind === 'web_overlay' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <div className="pt-2">
                  <label className="flex items-center gap-1.5 text-xs text-[#94A3B8] mb-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    <span>Website URL</span>
                  </label>
                  <input
                    type="url"
                    value={layer.webUrl || ''}
                    placeholder="https://dubblecast.live"
                    onChange={(e) => onUpdateLayer(layer.id, { webUrl: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    Web Overlay Layout
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'card', label: 'Browser Card' },
                        { id: 'banner', label: 'Link Banner' },
                        { id: 'qr_box', label: 'QR Box' },
                      ] as { id: WebOverlayLayout; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateLayer(layer.id, { webLayout: m.id })}
                        className={`py-1.5 text-[11px] font-medium rounded border ${
                          (layer.webLayout || 'card') === m.id
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Card Title / CTA
                  </label>
                  <input
                    type="text"
                    value={layer.title || ''}
                    onChange={(e) => onUpdateLayer(layer.id, { title: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                {(layer.webLayout || 'card') !== 'qr_box' && (
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Description / Subtitle
                    </label>
                    <input
                      type="text"
                      value={layer.subtitle || ''}
                      onChange={(e) => onUpdateLayer(layer.id, { subtitle: e.target.value })}
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg cursor-pointer">
                    <span className="text-xs text-[#E6EAF2]">Show Scannable QR Code</span>
                    <input
                      type="checkbox"
                      checked={layer.webShowQr ?? true}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { webShowQr: e.target.checked })
                      }
                      className="accent-blue-500 w-3.5 h-3.5"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg cursor-pointer">
                    <span className="text-xs text-[#E6EAF2]">Live Iframe Preview (Stage)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(layer.webEmbedIframe)}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { webEmbedIframe: e.target.checked })
                      }
                      className="accent-blue-500 w-3.5 h-3.5"
                    />
                  </label>
                </div>
              </div>
            )}

            {layer.kind === 'browser_widget' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <div className="pt-2">
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    Widget Mode
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'chat', label: 'Chat Box' },
                        { id: 'ticker', label: 'Ticker' },
                        { id: 'callout', label: 'Callout' },
                      ] as { id: WidgetMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateLayer(layer.id, { widgetMode: m.id })}
                        className={`py-1.5 text-[11px] font-medium rounded border ${
                          (layer.widgetMode || 'chat') === m.id
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Widget Header
                  </label>
                  <input
                    type="text"
                    value={layer.title || ''}
                    onChange={(e) => onUpdateLayer(layer.id, { title: e.target.value })}
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Messages / Feed Lines (1 per line)
                  </label>
                  <textarea
                    rows={4}
                    value={(layer.widgetLines || []).join('\n')}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, {
                        widgetLines: e.target.value.split('\n'),
                      })
                    }
                    className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 resize-y"
                  />
                </div>

                <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg cursor-pointer">
                  <span className="text-xs text-[#E6EAF2]">Auto-sync Live Chat Feed</span>
                  <input
                    type="checkbox"
                    checked={Boolean(layer.syncLiveComments)}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { syncLiveComments: e.target.checked })
                    }
                    className="accent-blue-500 w-3.5 h-3.5"
                  />
                </label>
              </div>
            )}

            {layer.kind === 'likes_views' && (
              <div className="space-y-3 pt-1 border-t border-[#262E3F]">
                <div className="pt-2">
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    Overlay Layout
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'bar', label: 'HUD Bar' },
                        { id: 'card', label: 'Card' },
                        { id: 'vertical', label: 'Vertical' },
                      ] as { id: StatsStyle; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdateLayer(layer.id, { statsStyle: s.id })}
                        className={`py-1.5 text-[11px] font-medium rounded border ${
                          (layer.statsStyle || 'bar') === s.id
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(layer.statsStyle || 'bar') === 'card' && (
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Header Title
                    </label>
                    <input
                      type="text"
                      value={layer.title || ''}
                      onChange={(e) => onUpdateLayer(layer.id, { title: e.target.value })}
                      placeholder="LIVE ENGAGEMENT"
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg cursor-pointer">
                    <span className="text-xs text-[#E6EAF2]">Sync Live Audience Counts</span>
                    <input
                      type="checkbox"
                      checked={layer.syncLiveStats ?? true}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { syncLiveStats: e.target.checked })
                      }
                      className="accent-blue-500 w-3.5 h-3.5"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg cursor-pointer">
                    <span className="text-xs text-[#E6EAF2]">Show Comments Count</span>
                    <input
                      type="checkbox"
                      checked={layer.showCommentsCount ?? true}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { showCommentsCount: e.target.checked })
                      }
                      className="accent-blue-500 w-3.5 h-3.5"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg cursor-pointer">
                    <span className="text-xs text-[#E6EAF2]">Floating Hearts on Like</span>
                    <input
                      type="checkbox"
                      checked={layer.showFloatingHearts ?? true}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, { showFloatingHearts: e.target.checked })
                      }
                      className="accent-rose-500 w-3.5 h-3.5"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#94A3B8] mb-1">
                      Base Views
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={layer.baseViews ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          baseViews: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#94A3B8] mb-1">
                      Base Likes
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={layer.baseLikes ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          baseLikes: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {(layer.kind === 'lower_third' ||
              layer.kind === 'clock' ||
              layer.kind === 'text' ||
              layer.kind === 'playlist' ||
              layer.kind === 'audio_visualizer' ||
              layer.kind === 'scoreboard' ||
              layer.kind === 'alert_banner' ||
              layer.kind === 'browser_widget' ||
              layer.kind === 'web_overlay' ||
              layer.kind === 'likes_views') && (
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1.5">Accent Color</label>
                <div className="flex items-center gap-2">
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateLayer(layer.id, { accentColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-md border-2 transition-transform ${
                        layer.accentColor === hex ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      aria-label={`Select accent color ${hex}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Opacity & Corner Radius */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#94A3B8]">Opacity</span>
                <span className="font-mono text-[#E6EAF2] tabular-nums">
                  {Math.round(layer.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.02}
                value={layer.opacity}
                onChange={(e) => onUpdateLayer(layer.id, { opacity: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#94A3B8]">Corner Radius</span>
                <span className="font-mono text-[#E6EAF2] tabular-nums">
                  {layer.borderRadius}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={48}
                step={2}
                value={layer.borderRadius}
                onChange={(e) => onUpdateLayer(layer.id, { borderRadius: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            {/* Transform Quick Actions */}
            <div className="pt-2 border-t border-[#262E3F] flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateLayer(layer.id, { flipX: !layer.flipX })}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-xs font-medium rounded-lg border transition-colors ${
                  layer.flipX
                    ? 'bg-blue-600/15 border-blue-500 text-white'
                    : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>Flip X</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateLayer(layer.id, { x: 0, y: 0, width: 1, height: 1 })
                }
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-xs font-medium rounded-lg bg-[#0B0E14] border border-[#262E3F] text-[#94A3B8] hover:text-white transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fit Full</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
