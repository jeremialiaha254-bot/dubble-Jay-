import React, { useRef, useState } from 'react';
import {
  Aperture,
  ArrowDown,
  ArrowUp,
  AudioWaveform,
  BellRing,
  Clock,
  Eye,
  EyeOff,
  Film,
  Globe,
  Heart,
  Image as ImageIcon,
  Images,
  Layers,
  ListVideo,
  Lock,
  MessageSquareText,
  MonitorUp,
  Palette,
  Plus,
  Smartphone,
  Square,
  Trash2,
  Trophy,
  Type,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import { LayerKind, Scene, SceneLayer } from '../types/studio';

interface SourcesDockProps {
  scene: Scene | undefined;
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
  onAddLayer: (kind: LayerKind, file?: File) => void;
  onToggleVisible: (layerId: string) => void;
  onToggleLock: (layerId: string) => void;
  onMoveLayer: (layerId: string, direction: 'up' | 'down') => void;
  onDeleteLayer: (layerId: string) => void;
  onOpenLowerThirds?: () => void;
}

const LAYER_ICONS: Record<LayerKind, React.ComponentType<{ className?: string }>> = {
  webcam: Video,
  screen: MonitorUp,
  image: ImageIcon,
  video: Film,
  playlist: ListVideo,
  text: Type,
  lower_third: Layers,
  clock: Clock,
  color_bars: Layers,
  fx_square: Square,
  color_source: Palette,
  audio_visualizer: AudioWaveform,
  scoreboard: Trophy,
  alert_banner: BellRing,
  slideshow: Images,
  browser_widget: MessageSquareText,
  web_overlay: Globe,
  likes_views: Heart,
  camera_fx: Aperture,
  remote_phone: Smartphone,
};

export const SourcesDock: React.FC<SourcesDockProps> = ({
  scene,
  selectedLayerId,
  onSelectLayer,
  onAddLayer,
  onToggleVisible,
  onToggleLock,
  onMoveLayer,
  onDeleteLayer,
  onOpenLowerThirds,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingMediaKind, setPendingMediaKind] = useState<'image' | 'video'>('image');

  const layersTopFirst = scene ? [...scene.layers].reverse() : [];

  const handleTriggerMediaPicker = (kind: 'image' | 'video') => {
    setPendingMediaKind(kind);
    setMenuOpen(false);
    if (fileInputRef.current) {
      fileInputRef.current.accept = kind === 'image' ? 'image/*' : 'video/*';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAddLayer(pendingMediaKind, file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 max-h-60 lg:max-h-none bg-[#131720]">
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="relative flex items-center justify-between px-3.5 py-2 border-b border-[#262E3F]">
        <h2 className="font-display text-xs font-semibold text-[#E6EAF2]">
          Sources
        </h2>
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded transition-colors"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add Source</span>
        </button>

        {menuOpen && (
          <div className="absolute right-3 top-10 z-30 w-56 max-h-[65vh] overflow-y-auto bg-[#1B212E] border border-[#334155] rounded-lg pb-1.5 shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between px-3 py-1.5 bg-[#131720] border-b border-[#262E3F]">
              <span className="text-[11px] font-semibold text-[#CBD5E1]">
                Add Source / Layer
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-0.5 text-[#94A3B8] hover:text-white rounded hover:bg-[#262E3F]"
                aria-label="Close add source menu"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('webcam');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Video className="w-3.5 h-3.5 text-blue-400" />
              <span>Video Capture (Camera)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('remote_phone');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
              <span>Connect Another Phone</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('screen');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <MonitorUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>Display / Window Capture</span>
            </button>
            <button
              type="button"
              onClick={() => handleTriggerMediaPicker('video')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Film className="w-3.5 h-3.5 text-amber-400" />
              <span>Media Source (Video)</span>
            </button>
            <button
              type="button"
              onClick={() => handleTriggerMediaPicker('image')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
              <span>Media Overlay (Image)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('playlist');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <ListVideo className="w-3.5 h-3.5 text-violet-400" />
              <span>Media Playlist Overlay</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('slideshow');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Images className="w-3.5 h-3.5 text-cyan-400" />
              <span>Image Slideshow</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('color_source');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Palette className="w-3.5 h-3.5 text-indigo-400" />
              <span>Color / Gradient Source</span>
            </button>
            <div className="my-1 border-t border-[#262E3F]" />
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('audio_visualizer');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <AudioWaveform className="w-3.5 h-3.5 text-blue-400" />
              <span>Audio Spectrum Visualizer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('scoreboard');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>Live Match Scoreboard</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('alert_banner');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <BellRing className="w-3.5 h-3.5 text-rose-400" />
              <span>Stream Alert / Goal Box</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('browser_widget');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-emerald-400" />
              <span>Live Comments Section</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('likes_views');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              <span>Likes &amp; Views Overlay</span>
            </button>
            <div className="my-1 border-t border-[#262E3F]" />
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('lower_third');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Lower Third Banner</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('text');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Type className="w-3.5 h-3.5 text-slate-300" />
              <span>Text Overlay</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('web_overlay');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Globe className="w-3.5 h-3.5 text-blue-400" />
              <span>Web Overlay (URL &amp; QR)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('clock');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Clock className="w-3.5 h-3.5 text-rose-400" />
              <span>Broadcast Timer / Clock</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('color_bars');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              <span>Studio Test Card</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('camera_fx');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Aperture className="w-3.5 h-3.5 text-sky-400" />
              <span>Camera Effect Overlay</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onAddLayer('fx_square');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#E6EAF2] hover:bg-[#262E3F] text-left"
            >
              <Square className="w-3.5 h-3.5 text-blue-400" />
              <span>Custom FX Square</span>
            </button>
            {onOpenLowerThirds && (
              <>
                <div className="my-1 border-t border-[#262E3F]" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLowerThirds();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-blue-400 hover:bg-[#262E3F] text-left font-medium"
                >
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  <span>Lower Thirds Library (14+)</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 p-2 space-y-1 overflow-y-auto">
        {layersTopFirst.length === 0 ? (
          <div className="py-8 px-4 text-center">
            <p className="text-xs text-[#94A3B8] mb-3">
              No sources in this scene yet.
            </p>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="px-3 py-1.5 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-white rounded-lg border border-[#262E3F]"
            >
              Add First Source
            </button>
          </div>
        ) : (
          layersTopFirst.map((layer: SceneLayer, idx) => {
            const Icon = LAYER_ICONS[layer.kind] || Layers;
            const isSelected = layer.id === selectedLayerId;

            return (
              <div
                key={layer.id}
                className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                  isSelected
                    ? 'bg-blue-600/15 text-white border border-blue-500/40'
                    : 'text-[#CBD5E1] hover:bg-[#1B212E] border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectLayer(layer.id)}
                  className="flex items-center gap-2 flex-1 min-w-0 text-left"
                >
                  <Icon className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                  <span
                    className={`truncate font-medium ${
                      !layer.visible ? 'opacity-50 line-through' : ''
                    }`}
                  >
                    {layer.name}
                  </span>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMoveLayer(layer.id, 'up')}
                    disabled={idx === 0}
                    className="p-1 text-[#94A3B8] hover:text-white disabled:opacity-25 rounded hover:bg-[#262E3F]"
                    title="Bring forward"
                    aria-label={`Bring ${layer.name} forward`}
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveLayer(layer.id, 'down')}
                    disabled={idx === layersTopFirst.length - 1}
                    className="p-1 text-[#94A3B8] hover:text-white disabled:opacity-25 rounded hover:bg-[#262E3F]"
                    title="Send backward"
                    aria-label={`Send ${layer.name} backward`}
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleVisible(layer.id)}
                    className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#262E3F]"
                    title={layer.visible ? 'Hide source' : 'Show source'}
                    aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                  >
                    {layer.visible ? (
                      <Eye className="w-3 h-3" />
                    ) : (
                      <EyeOff className="w-3 h-3 text-[#64748B]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLock(layer.id)}
                    className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#262E3F]"
                    title={layer.locked ? 'Unlock transform' : 'Lock transform'}
                    aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
                  >
                    {layer.locked ? (
                      <Lock className="w-3 h-3 text-amber-400" />
                    ) : (
                      <Unlock className="w-3 h-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLayer(layer.id)}
                    className="p-1 text-[#94A3B8] hover:text-[#F43F5E] rounded hover:bg-[#262E3F]"
                    title="Remove source"
                    aria-label={`Remove ${layer.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
