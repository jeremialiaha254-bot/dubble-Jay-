import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ImagePlus,
  Mic,
  MicOff,
  Radio,
  X,
} from 'lucide-react';
import { StudioAudioEngine } from '../audio/audioEngine';
import {
  getCanvasDimensions,
  MediaRegistry,
  renderSceneToCanvas,
} from '../compositor/canvasRenderer';
import { STUDIO_ASSETS } from '../data/defaultStudio';
import {
  AudioChannel,
  EncoderSettings,
  OrientationMode,
  Scene,
  StreamDestination,
} from '../types/studio';

export interface CustomPreLiveConfig {
  useCustomScreen: boolean;
  sceneId: string;
  customTitle: string;
  customSubtitle: string;
  customImageUrl: string;
  showCountdown: boolean;
  autoRecord: boolean;
}

interface GoLiveConfirmModalProps {
  open: boolean;
  scenes: Scene[];
  programSceneId: string;
  orientation: OrientationMode;
  encoder: EncoderSettings;
  destinations: StreamDestination[];
  audioChannels: AudioChannel[];
  mediaRegistry: MediaRegistry;
  audioEngine?: StudioAudioEngine;
  onToggleDestination: (id: string) => void;
  onSoloDestination?: (id: string) => void;
  onConnectDestination?: (id: string) => void;
  onUpdateDestinationTitle: (id: string, title: string) => void;
  onEnableMinFive?: () => void;
  onConfirmGoLive: (config: CustomPreLiveConfig) => void;
  onClose: () => void;
}

export const GoLiveConfirmModal: React.FC<GoLiveConfirmModalProps> = ({
  open,
  scenes,
  programSceneId,
  orientation,
  encoder,
  destinations,
  audioChannels,
  mediaRegistry,
  audioEngine,
  onToggleDestination,
  onSoloDestination,
  onConnectDestination,
  onUpdateDestinationTitle,
  onEnableMinFive,
  onConfirmGoLive,
  onClose,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedSceneId, setSelectedSceneId] = useState(programSceneId);
  const [useCustomScreen, setUseCustomScreen] = useState(false);
  const [customTitle, setCustomTitle] = useState('Live Broadcast Starting');
  const [customSubtitle, setCustomSubtitle] = useState(
    'Multi-website broadcast across YouTube, Twitch, Kick, TikTok & Facebook'
  );
  const [customImageUrl, setCustomImageUrl] = useState(
    STUDIO_ASSETS.startingSoonBackdrop
  );
  const [showCountdown, setShowCountdown] = useState(true);
  const [autoRecord, setAutoRecord] = useState(false);
  const [masterMeter, setMasterMeter] = useState<{ peak: number; db: number }>({
    peak: 0,
    db: -60,
  });

  useEffect(() => {
    if (open) {
      setSelectedSceneId(programSceneId);
    }
  }, [open, programSceneId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !audioEngine) return;
    const id = setInterval(() => {
      setMasterMeter(audioEngine.getMasterMeter());
    }, 60);
    return () => clearInterval(id);
  }, [open, audioEngine]);

  const dims = getCanvasDimensions(orientation, encoder.resolution);

  // Live preview loop inside confirmation display
  useEffect(() => {
    if (!open) return;
    let rafId = 0;

    const renderPreview = () => {
      rafId = requestAnimationFrame(renderPreview);
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.width = dims.width;
        canvas.height = dims.height;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const targetScene: Scene | undefined = useCustomScreen
        ? {
            id: 'preview-custom-slate',
            name: 'Custom Pre-Live Screen',
            layers: [
              {
                id: 'custom-slate-bg',
                name: 'Custom Backdrop',
                kind: 'image',
                visible: true,
                locked: false,
                x: 0,
                y: 0,
                width: 1,
                height: 1,
                opacity: 1,
                borderRadius: 0,
                flipX: false,
                filter: 'warm',
                mediaUrl: customImageUrl,
              },
              {
                id: 'custom-slate-text',
                name: 'Custom Headline',
                kind: 'text',
                visible: true,
                locked: false,
                x: 0.08,
                y: 0.32,
                width: 0.84,
                height: 0.25,
                opacity: 0.96,
                borderRadius: 10,
                flipX: false,
                filter: 'none',
                title: customTitle || 'Live Broadcast',
                subtitle: customSubtitle,
                textColor: '#F8FAFC',
                bgColor: 'rgba(11, 14, 20, 0.78)',
                fontSize: 42,
              },
              ...(showCountdown
                ? [
                    {
                      id: 'custom-slate-timer',
                      name: 'Standby Clock',
                      kind: 'clock' as const,
                      visible: true,
                      locked: false,
                      x: 0.38,
                      y: 0.62,
                      width: 0.24,
                      height: 0.1,
                      opacity: 0.95,
                      borderRadius: 8,
                      flipX: false,
                      filter: 'none' as const,
                      title: 'STARTING',
                      clockMode: 'countdown' as const,
                      countdownSeconds: 180,
                      accentColor: '#2563EB',
                      textColor: '#F8FAFC',
                      bgColor: '#0F172A',
                    },
                  ]
                : []),
            ],
          }
        : scenes.find((s) => s.id === selectedSceneId) || scenes[0];

      renderSceneToCanvas(
        ctx,
        targetScene,
        dims.width,
        dims.height,
        mediaRegistry,
        0,
        Date.now()
      );
    };

    rafId = requestAnimationFrame(renderPreview);
    return () => cancelAnimationFrame(rafId);
  }, [
    open,
    useCustomScreen,
    selectedSceneId,
    scenes,
    customTitle,
    customSubtitle,
    customImageUrl,
    showCountdown,
    dims.width,
    dims.height,
    mediaRegistry,
  ]);

  if (!open) return null;

  const enabledDestinations = destinations.filter((d) => d.enabled);
  const anySolo = audioChannels.some((c) => c.solo);
  const liveAudioCount = audioChannels.filter(
    (c) => c.active && !(c.muted || (anySolo && !c.solo))
  ).length;
  const allAudioMuted = liveAudioCount === 0;

  const handleUploadCustomSlide = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (customImageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(customImageUrl);
      }
      const url = URL.createObjectURL(file);
      setCustomImageUrl(url);
      setUseCustomScreen(true);
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="go-live-confirm-title"
      onClick={onClose}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadCustomSlide}
        className="hidden"
      />

      <div
        className="w-full max-w-4xl bg-[#131720] border border-[#262E3F] rounded-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#262E3F]">
          <div>
            <h2
              id="go-live-confirm-title"
              className="font-display text-base font-bold text-[#F8FAFC]"
            >
              Confirm Output Screen Before Going Live
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Verify your starting scene or custom screen and switch websites directly in-app (no RTMP needed).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#94A3B8] hover:text-white rounded-md hover:bg-[#1B212E] transition-colors"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Live Screen Confirmation Display */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center p-0.5 bg-[#0B0E14] border border-[#262E3F] rounded-lg">
                <button
                  type="button"
                  onClick={() => setUseCustomScreen(false)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    !useCustomScreen
                      ? 'bg-[#1B212E] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Active Scene
                </button>
                <button
                  type="button"
                  onClick={() => setUseCustomScreen(true)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    useCustomScreen
                      ? 'bg-blue-600 text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Custom Screen
                </button>
              </div>

              <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                {dims.width}×{dims.height} · {encoder.fps} fps
              </span>
            </div>

            {/* Real-Time Canvas Preview Display */}
            <div className="bg-[#06080C] border border-[#262E3F] rounded-lg overflow-hidden flex items-center justify-center p-1">
              <div
                className={
                  orientation === 'portrait'
                    ? 'aspect-[9/16] h-[260px] sm:h-[300px] max-w-full'
                    : 'aspect-video w-full max-h-[300px]'
                }
              >
                <canvas
                  ref={previewCanvasRef}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Screen Selector or Custom Screen Editor */}
            {!useCustomScreen ? (
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1.5">
                  Starting Scene to Broadcast
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {scenes.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setSelectedSceneId(sc.id)}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border truncate transition-colors ${
                        selectedSceneId === sc.id
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {sc.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-[#0B0E14] border border-[#262E3F] rounded-lg p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Screen Headline
                    </label>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full bg-[#131720] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Subtitle / Topic
                    </label>
                    <input
                      type="text"
                      value={customSubtitle}
                      onChange={(e) => setCustomSubtitle(e.target.value)}
                      className="w-full bg-[#131720] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-white border border-[#262E3F] rounded-lg transition-colors"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Upload Custom Slide</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomImageUrl(
                          customImageUrl === STUDIO_ASSETS.startingSoonBackdrop
                            ? STUDIO_ASSETS.deskBackdrop
                            : STUDIO_ASSETS.startingSoonBackdrop
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-white bg-[#131720] border border-[#262E3F] rounded-lg"
                    >
                      Swap Studio Backdrop
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showCountdown}
                      onChange={(e) => setShowCountdown(e.target.checked)}
                      className="rounded border-[#334155] bg-[#131720] accent-blue-600"
                    />
                    <span>Show 3m Countdown</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Right: Pre-Flight Audio & Multi-Stream Checklist */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Audio Check */}
              <div className="bg-[#0B0E14] border border-[#262E3F] rounded-lg p-3.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[#E6EAF2]">
                    Audio Readiness
                  </span>
                  {allAudioMuted ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-amber-400">
                      <MicOff className="w-3.5 h-3.5" />
                      <span>All Muted</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                      <Mic className="w-3.5 h-3.5" />
                      <span>{liveAudioCount} Live</span>
                    </span>
                  )}
                </div>
                {allAudioMuted ? (
                  <p className="flex items-start gap-1.5 text-xs text-amber-300/90 mt-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      No microphone or audio source is active yet. You can still go live silently or connect a mic in the Audio Mixer.
                    </span>
                  </p>
                ) : (
                  <div className="space-y-1.5 mt-1">
                    <p className="text-xs text-[#94A3B8]">
                      Mixed stereo bus ready at {encoder.audioBitrateKbps} kbps.
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-[#131720] border border-[#262E3F] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-75 ${
                            masterMeter.peak > 0.85
                              ? 'bg-[#E11D48]'
                              : masterMeter.peak > 0.6
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                          }`}
                          style={{ width: `${Math.round(masterMeter.peak * 100)}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums w-11 text-right">
                        {masterMeter.db} dB
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Direct In-App Destinations */}
              <div className="bg-[#0B0E14] border border-[#262E3F] rounded-lg p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[#E6EAF2] block">
                      Direct In-App Websites ({enabledDestinations.length} active)
                    </span>
                    <span className="text-[10px] text-[#94A3B8]">
                      No RTMP needed — switch sites anytime, even while live
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {enabledDestinations.length < 5 && onEnableMinFive && (
                      <button
                        type="button"
                        onClick={onEnableMinFive}
                        className="px-2 py-0.5 text-[11px] font-semibold text-emerald-300 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 rounded transition-colors"
                      >
                        Enable 5+
                      </button>
                    )}
                    <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                      {encoder.videoBitrateKbps} kbps
                    </span>
                  </div>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {destinations.map((dest) => (
                    <div
                      key={dest.id}
                      className={`p-2.5 rounded-lg border transition-colors ${
                        dest.enabled
                          ? 'bg-[#131720] border-blue-500/40'
                          : 'bg-[#0B0E14] border-[#262E3F] opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-[#F8FAFC] truncate block">
                            {dest.label}
                          </span>
                          {dest.accountConnected && dest.accountHandle && (
                            <span className="text-[10px] text-emerald-400 truncate block">
                              {dest.accountHandle}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onConnectDestination && (
                            <button
                              type="button"
                              onClick={() => onConnectDestination(dest.id)}
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors ${
                                dest.accountConnected
                                  ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-300'
                                  : 'bg-blue-600/20 border-blue-500/50 text-blue-300 hover:bg-blue-600/35'
                              }`}
                            >
                              {dest.accountConnected ? 'Linked' : 'Connect'}
                            </button>
                          )}
                          {onSoloDestination && (
                            <button
                              type="button"
                              onClick={() => onSoloDestination(dest.id)}
                              className="px-2 py-0.5 text-[11px] font-medium rounded border bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white transition-colors"
                              title={`Switch to only ${dest.label}`}
                            >
                              Only
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleDestination(dest.id)}
                            className={`flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border ${
                              dest.enabled
                                ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                                : 'bg-[#131720] border-[#262E3F] text-[#94A3B8]'
                            }`}
                          >
                            {dest.enabled && <Check className="w-3 h-3" />}
                            <span>{dest.enabled ? 'Ready' : 'Off'}</span>
                          </button>
                        </div>
                      </div>
                      {dest.enabled && (
                        <input
                          type="text"
                          value={dest.streamTitle}
                          onChange={(e) =>
                            onUpdateDestinationTitle(dest.id, e.target.value)
                          }
                          placeholder="Stream title..."
                          className="mt-2 w-full bg-[#0B0E14] border border-[#262E3F] rounded px-2 py-1 text-[11px] text-[#E6EAF2] focus:outline-none focus:border-blue-500"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 bg-[#0B0E14] border border-[#262E3F] rounded-lg text-xs text-[#E6EAF2] cursor-pointer">
              <input
                type="checkbox"
                checked={autoRecord}
                onChange={(e) => setAutoRecord(e.target.checked)}
                className="rounded border-[#334155] bg-[#131720] accent-blue-600"
              />
              <span>Automatically record local WebM backup while live</span>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-[#0B0E14] border-t border-[#262E3F]">
          <span className="text-xs text-[#94A3B8] truncate">
            {enabledDestinations.length === 0
              ? 'Select at least one website to broadcast'
              : `Broadcasting to ${enabledDestinations.length} website${
                  enabledDestinations.length === 1 ? '' : 's'
                }: ${enabledDestinations.map((d) => d.label).join(', ')}`}
          </span>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white bg-[#131720] hover:bg-[#1B212E] border border-[#262E3F] rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={enabledDestinations.length === 0}
              onClick={() =>
                onConfirmGoLive({
                  useCustomScreen,
                  sceneId: selectedSceneId,
                  customTitle,
                  customSubtitle,
                  customImageUrl,
                  showCountdown,
                  autoRecord,
                })
              }
              className="flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Confirm &amp; Go Live</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
