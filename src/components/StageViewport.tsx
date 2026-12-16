import React, { useEffect, useRef, useState } from 'react';
import {
  Aperture,
  Camera,
  Columns2,
  Disc,
  EyeOff,
  Globe,
  Grid3x3,
  MessageSquare,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Square,
  SwitchCamera,
  Video,
  X,
} from 'lucide-react';
import {
  CameraEffects,
  EncoderSettings,
  LayerFilter,
  OrientationMode,
  Scene,
  SceneLayer,
  StreamDestination,
  TransitionType,
} from '../types/studio';
import {
  drawSelectionAndGuides,
  getCanvasDimensions,
  MediaRegistry,
  renderProgramWithTransition,
  renderSceneToCanvas,
} from '../compositor/canvasRenderer';

interface StageViewportProps {
  programScene: Scene | undefined;
  previewScene: Scene | undefined;
  outgoingScene: Scene | undefined;
  transitionType: TransitionType;
  transitionStartMs: number | null;
  studioMode: boolean;
  onToggleStudioMode: () => void;
  orientation: OrientationMode;
  onChangeOrientation: (mode: OrientationMode) => void;
  encoder: EncoderSettings;
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
  onUpdateLayerTransform: (
    sceneId: string,
    layerId: string,
    patch: Partial<Pick<SceneLayer, 'x' | 'y' | 'width' | 'height'>>
  ) => void;
  onTriggerTransition: (type: TransitionType) => void;
  mediaRegistry: MediaRegistry;
  programCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  isLive: boolean;
  liveElapsedSec: number;
  isRecording: boolean;
  recordingElapsedSec: number;
  onToggleRecording: () => void;
  onOpenSettings: () => void;
  onSnapshot: () => void;
  onOpenCameraEffects: () => void;
  onOpenFxSquare: () => void;
  hasFxSquareActive?: boolean;
  cameraConnected: boolean;
  cameraFacingMode: 'user' | 'environment';
  onToggleCamera: () => void;
  onFlipCamera: () => void;
  onLayerDoubleClick?: (layer: SceneLayer) => void;
  viewerCount?: number;
  chatDockActive?: boolean;
  onOpenChatDock?: () => void;
  cameraFxLayer?: SceneLayer;
  onUpdateCameraFx?: (patch: Partial<SceneLayer>) => void;
  onToggleCameraFxLayer?: () => void;
  remotePhoneConnected?: boolean;
  onOpenConnectPhone?: () => void;
  destinations?: StreamDestination[];
  onToggleDestination?: (id: string) => void;
  onConnectDestination?: (id: string) => void;
  onConnectSocialBatch?: () => void;
  onOpenDestinations?: () => void;
  onCloseLayer?: (layerId: string) => void;
  onHideLayer?: (layerId: string) => void;
}

type DragMode =
  | { kind: 'move'; layerId: string; startX: number; startY: number; origX: number; origY: number }
  | {
      kind: 'resize';
      corner: 'nw' | 'ne' | 'sw' | 'se';
      layerId: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    };

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(rem)}`;
}

function normalizeSafeWebUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function renderWebEmbedOverlays(scene: Scene | undefined) {
  if (!scene) return null;
  const webLayers = scene.layers.filter(
    (l) => l.visible && l.kind === 'web_overlay' && l.webEmbedIframe && l.webUrl
  );
  if (webLayers.length === 0) return null;

  return webLayers.map((layer) => {
    const safeUrl = normalizeSafeWebUrl(layer.webUrl);
    if (!safeUrl) return null;
    return (
      <div
        key={`iframe-${layer.id}`}
        style={{
          left: `${layer.x * 100}%`,
          top: `${layer.y * 100}%`,
          width: `${layer.width * 100}%`,
          height: `${layer.height * 100}%`,
          opacity: layer.opacity,
          borderRadius: `${Math.min(24, layer.borderRadius)}px`,
        }}
        className="absolute overflow-hidden border border-white/20 bg-[#0B0E14] pointer-events-none shadow-lg"
      >
        <div className="h-5 px-2 bg-[#182030] border-b border-white/10 flex items-center justify-between text-[10px] font-mono text-[#CBD5E1]">
          <span className="truncate">{safeUrl.replace(/^https?:\/\//, '')}</span>
          <span className="text-blue-400 font-bold shrink-0">LIVE WEB</span>
        </div>
        <iframe
          src={safeUrl}
          title={layer.title || 'Web Overlay'}
          sandbox="allow-scripts allow-forms allow-popups"
          referrerPolicy="no-referrer"
          className="w-full h-[calc(100%-1.25rem)] border-0 bg-white pointer-events-none"
        />
      </div>
    );
  });
}

export const StageViewport: React.FC<StageViewportProps> = ({
  programScene,
  previewScene,
  outgoingScene,
  transitionType,
  transitionStartMs,
  studioMode,
  onToggleStudioMode,
  orientation,
  onChangeOrientation,
  encoder,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayerTransform,
  onTriggerTransition,
  mediaRegistry,
  programCanvasRef,
  isLive,
  liveElapsedSec,
  isRecording,
  recordingElapsedSec,
  onToggleRecording,
  onOpenSettings,
  onSnapshot,
  onOpenCameraEffects,
  onOpenFxSquare,
  hasFxSquareActive,
  cameraConnected,
  cameraFacingMode,
  onToggleCamera,
  onFlipCamera,
  onLayerDoubleClick,
  viewerCount = 0,
  chatDockActive = false,
  onOpenChatDock,
  cameraFxLayer,
  onUpdateCameraFx,
  onToggleCameraFxLayer,
  remotePhoneConnected = false,
  onOpenConnectPhone,
  destinations = [],
  onToggleDestination,
  onConnectDestination,
  onConnectSocialBatch,
  onOpenDestinations,
  onCloseLayer,
  onHideLayer,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const guideOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const [showSafeGuides, setShowSafeGuides] = useState(false);
  const [fxOverlayOpen, setFxOverlayOpen] = useState(false);
  const [measuredFps, setMeasuredFps] = useState<number>(encoder.fps);
  const [stageBounds, setStageBounds] = useState<{ width: number; height: number }>({
    width: 800,
    height: 460,
  });

  const dims = getCanvasDimensions(orientation, encoder.resolution);

  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;

    const updateBounds = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageBounds({ width: rect.width, height: rect.height });
      }
    };

    updateBounds();
    const ro = new ResizeObserver(updateBounds);
    ro.observe(el);
    return () => ro.disconnect();
  }, [studioMode, orientation]);

  // Latest state refs for smooth rAF render loop without restarting loop on every drag tick
  const stateRef = useRef({
    programScene,
    previewScene,
    outgoingScene,
    transitionType,
    transitionStartMs,
    studioMode,
    selectedLayerId,
    showSafeGuides,
    liveElapsedSec,
    dims,
    encoder,
  });

  stateRef.current = {
    programScene,
    previewScene,
    outgoingScene,
    transitionType,
    transitionStartMs,
    studioMode,
    selectedLayerId,
    showSafeGuides,
    liveElapsedSec,
    dims,
    encoder,
  };

  useEffect(() => {
    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement('canvas');
    }

    let rafId = 0;
    let lastFrameTime = performance.now();
    let frameCounter = 0;
    let fpsWindowStart = performance.now();

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);

      const s = stateRef.current;
      const frameInterval = 1000 / s.encoder.fps;
      if (now - lastFrameTime < frameInterval * 0.85) {
        return;
      }
      lastFrameTime = now;

      frameCounter++;
      if (now - fpsWindowStart >= 1000) {
        setMeasuredFps(frameCounter);
        frameCounter = 0;
        fpsWindowStart = now;
      }

      const { width, height } = s.dims;
      const nowEpoch = Date.now();

      // Render Program Canvas
      const pCanvas = programCanvasRef.current;
      if (pCanvas) {
        if (pCanvas.width !== width || pCanvas.height !== height) {
          pCanvas.width = width;
          pCanvas.height = height;
        }
        const pCtx = pCanvas.getContext('2d');
        if (pCtx) {
          let progress = 1;
          if (s.transitionStartMs !== null && s.outgoingScene) {
            progress = Math.min(
              1,
              (nowEpoch - s.transitionStartMs) / Math.max(100, s.encoder.transitionDurationMs)
            );
          }

          if (s.studioMode || (progress < 1 && s.outgoingScene)) {
            renderProgramWithTransition(
              pCtx,
              s.programScene,
              s.outgoingScene,
              s.transitionType,
              progress,
              width,
              height,
              mediaRegistry,
              s.liveElapsedSec,
              nowEpoch,
              scratchCanvasRef.current!
            );
          } else {
            // Keep Program Canvas 100% pure broadcast output without editor handles/guides
            renderSceneToCanvas(
              pCtx,
              s.programScene,
              width,
              height,
              mediaRegistry,
              s.liveElapsedSec,
              nowEpoch
            );
          }
        }
      }

      // Render non-recorded interactive guides & selection boxes over Single Mode canvas
      if (!s.studioMode && guideOverlayCanvasRef.current) {
        const gCanvas = guideOverlayCanvasRef.current;
        if (gCanvas.width !== width || gCanvas.height !== height) {
          gCanvas.width = width;
          gCanvas.height = height;
        }
        const gCtx = gCanvas.getContext('2d');
        if (gCtx) {
          gCtx.clearRect(0, 0, width, height);
          if (s.showSafeGuides || s.selectedLayerId) {
            drawSelectionAndGuides(gCtx, s.programScene, width, height, {
              selectedLayerId: s.selectedLayerId,
              showSafeGuides: s.showSafeGuides,
            });
          }
        }
      }

      // Render Preview Canvas in Studio Mode
      if (s.studioMode && previewCanvasRef.current) {
        const pvCanvas = previewCanvasRef.current;
        if (pvCanvas.width !== width || pvCanvas.height !== height) {
          pvCanvas.width = width;
          pvCanvas.height = height;
        }
        const pvCtx = pvCanvas.getContext('2d');
        if (pvCtx) {
          renderSceneToCanvas(
            pvCtx,
            s.previewScene,
            width,
            height,
            mediaRegistry,
            s.liveElapsedSec,
            nowEpoch,
            {
              selectedLayerId: s.selectedLayerId,
              showSafeGuides: s.showSafeGuides,
            }
          );
        }
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [mediaRegistry, programCanvasRef]);

  const activeEditableScene = studioMode ? previewScene : programScene;

  const getNormalizedCoords = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    return {
      nx: (e.clientX - rect.left) / rect.width,
      ny: (e.clientY - rect.top) / rect.height,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeEditableScene) return;
    const canvas = e.currentTarget;
    const { nx, ny } = getNormalizedCoords(e, canvas);

    // Check resize handles on currently selected layer first
    if (selectedLayerId) {
      const sel = activeEditableScene.layers.find((l) => l.id === selectedLayerId);
      if (sel && !sel.locked && sel.visible) {
        const tolX = e.pointerType === 'touch' ? 0.055 : 0.025;
        const tolY = e.pointerType === 'touch' ? 0.065 : 0.035;
        const corners: { corner: 'nw' | 'ne' | 'sw' | 'se'; cx: number; cy: number }[] = [
          { corner: 'nw', cx: sel.x, cy: sel.y },
          { corner: 'ne', cx: sel.x + sel.width, cy: sel.y },
          { corner: 'sw', cx: sel.x, cy: sel.y + sel.height },
          { corner: 'se', cx: sel.x + sel.width, cy: sel.y + sel.height },
        ];
        const hitCorner = corners.find(
          (c) => Math.abs(nx - c.cx) <= tolX && Math.abs(ny - c.cy) <= tolY
        );
        if (hitCorner) {
          canvas.setPointerCapture(e.pointerId);
          dragRef.current = {
            kind: 'resize',
            corner: hitCorner.corner,
            layerId: sel.id,
            startX: nx,
            startY: ny,
            origX: sel.x,
            origY: sel.y,
            origW: sel.width,
            origH: sel.height,
          };
          return;
        }
      }
    }

    // Hit-test layers top-to-bottom (preferring foreground layers before full-frame camera_fx adjustment overlays)
    const reversed = [...activeEditableScene.layers].reverse();
    const hitsAtPoint = reversed.filter(
      (l) =>
        l.visible &&
        nx >= l.x &&
        nx <= l.x + l.width &&
        ny >= l.y &&
        ny <= l.y + l.height
    );
    const isFullFrameAdjustment = (l: SceneLayer) =>
      l.kind === 'camera_fx' && l.width >= 0.95 && l.height >= 0.95;
    const hit =
      hitsAtPoint.find((l) => !isFullFrameAdjustment(l)) || hitsAtPoint[0];

    if (hit) {
      onSelectLayer(hit.id);
      if (!hit.locked && !isFullFrameAdjustment(hit)) {
        canvas.setPointerCapture(e.pointerId);
        dragRef.current = {
          kind: 'move',
          layerId: hit.id,
          startX: nx,
          startY: ny,
          origX: hit.x,
          origY: hit.y,
        };
      }
    } else {
      onSelectLayer(null);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !activeEditableScene) return;
    const { nx, ny } = getNormalizedCoords(e, e.currentTarget);
    const dx = nx - drag.startX;
    const dy = ny - drag.startY;

    if (drag.kind === 'move') {
      onUpdateLayerTransform(activeEditableScene.id, drag.layerId, {
        x: Math.max(-0.5, Math.min(0.95, drag.origX + dx)),
        y: Math.max(-0.5, Math.min(0.95, drag.origY + dy)),
      });
    } else {
      let nextX = drag.origX;
      let nextY = drag.origY;
      let nextW = drag.origW;
      let nextH = drag.origH;
      const minSize = 0.06;

      if (drag.corner === 'se') {
        nextW = Math.max(minSize, drag.origW + dx);
        nextH = Math.max(minSize, drag.origH + dy);
      } else if (drag.corner === 'sw') {
        const clampedDx = Math.min(dx, drag.origW - minSize);
        nextX = drag.origX + clampedDx;
        nextW = drag.origW - clampedDx;
        nextH = Math.max(minSize, drag.origH + dy);
      } else if (drag.corner === 'ne') {
        const clampedDy = Math.min(dy, drag.origH - minSize);
        nextY = drag.origY + clampedDy;
        nextW = Math.max(minSize, drag.origW + dx);
        nextH = drag.origH - clampedDy;
      } else if (drag.corner === 'nw') {
        const clampedDx = Math.min(dx, drag.origW - minSize);
        const clampedDy = Math.min(dy, drag.origH - minSize);
        nextX = drag.origX + clampedDx;
        nextY = drag.origY + clampedDy;
        nextW = drag.origW - clampedDx;
        nextH = drag.origH - clampedDy;
      }

      onUpdateLayerTransform(activeEditableScene.id, drag.layerId, {
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
      });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      dragRef.current = null;
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeEditableScene || !onLayerDoubleClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const hit = [...activeEditableScene.layers]
      .reverse()
      .find(
        (l) =>
          l.visible &&
          nx >= l.x &&
          nx <= l.x + l.width &&
          ny >= l.y &&
          ny <= l.y + l.height
      );
    if (hit) {
      onLayerDoubleClick(hit);
    }
  };

  // Compute exact fitted canvas frame dimensions so 16:9 and 9:16 never clip
  const isNarrowStage = stageBounds.width < 640;
  const padX = isNarrowStage ? 16 : 24;
  const padY = isNarrowStage ? 16 : 24;
  const innerW = Math.max(160, stageBounds.width - padX);
  const innerH = Math.max(160, stageBounds.height - padY);

  const singleScale = Math.min(innerW / dims.width, innerH / dims.height);
  const singleFitW = Math.max(120, Math.floor(dims.width * singleScale));
  const singleFitH = Math.max(90, Math.floor(dims.height * singleScale));

  const stackVerticallyInStudio = isNarrowStage && orientation === 'landscape';
  const sideBySideCompactControls = isNarrowStage && orientation === 'portrait';

  let dualAvailW = innerW;
  let dualAvailH = innerH;
  if (stackVerticallyInStudio) {
    dualAvailW = innerW;
    dualAvailH = Math.max(100, (innerH - 92) / 2);
  } else if (sideBySideCompactControls) {
    dualAvailW = Math.max(100, (innerW - 12) / 2);
    dualAvailH = Math.max(120, innerH - 72);
  } else {
    dualAvailW = Math.max(140, (innerW - 128) / 2);
    dualAvailH = Math.max(120, innerH - 28);
  }
  const dualScale = Math.min(dualAvailW / dims.width, dualAvailH / dims.height);
  const dualFitW = Math.max(90, Math.floor(dims.width * dualScale));
  const dualFitH = Math.max(90, Math.floor(dims.height * dualScale));

  return (
    <section className="order-1 lg:order-2 flex flex-col flex-1 min-w-0 min-h-0 bg-[#0B0E14]">
      {/* Studio Workspace Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#131720] border-b border-[#262E3F]">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Dual Orientation Switcher (16:9 / 9:16) */}
          <div className="flex items-center p-0.5 bg-[#0B0E14] border border-[#262E3F] rounded-lg">
            <button
              type="button"
              onClick={() => onChangeOrientation('landscape')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                orientation === 'landscape'
                  ? 'bg-[#1B212E] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
              title="16:9 Landscape Output"
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>16:9</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeOrientation('portrait')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                orientation === 'portrait'
                  ? 'bg-[#1B212E] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
              title="9:16 Vertical Shorts / TikTok Output"
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>9:16</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleStudioMode}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              studioMode
                ? 'bg-blue-600/15 border-blue-500 text-white'
                : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Studio Mode</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSafeGuides((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showSafeGuides
                ? 'bg-blue-600/15 border-blue-500 text-white'
                : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Guides</span>
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              cameraConnected
                ? 'bg-emerald-600/20 border-emerald-500 text-white'
                : 'bg-blue-600 border-blue-500 text-white hover:bg-blue-500'
            }`}
            title={cameraConnected ? 'Stop real mobile/webcam feed' : 'Activate real phone or webcam camera'}
          >
            <Video className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{cameraConnected ? 'Camera Live' : 'Use Camera'}</span>
          </button>

          <button
            type="button"
            onClick={onFlipCamera}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white hover:border-blue-500/60 transition-colors whitespace-nowrap shrink-0"
            title={`Switch between Front & Rear phone camera (Current: ${
              cameraFacingMode === 'environment' ? 'Back' : 'Front'
            })`}
          >
            <SwitchCamera className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span>{cameraFacingMode === 'environment' ? 'Back Cam' : 'Front Cam'}</span>
          </button>

          {onOpenConnectPhone && (
            <button
              type="button"
              onClick={onOpenConnectPhone}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                remotePhoneConnected
                  ? 'bg-emerald-600/20 border-emerald-500 text-white'
                  : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white hover:border-blue-500/60'
              }`}
              title="Connect a second smartphone wirelessly over WebRTC"
            >
              <Smartphone
                className={`w-3.5 h-3.5 ${
                  remotePhoneConnected ? 'text-emerald-400' : 'text-blue-400'
                }`}
                aria-hidden="true"
              />
              <span>{remotePhoneConnected ? '2nd Phone Live' : 'Pair Phone'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setFxOverlayOpen((o) => !o);
              onOpenCameraEffects();
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              fxOverlayOpen || cameraFxLayer?.visible
                ? 'bg-blue-600/15 border-blue-500 text-white'
                : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white hover:border-blue-500/60'
            }`}
            title="Toggle real-time Camera Effect Overlay (contrast, saturation, color looks & glow)"
          >
            <Aperture className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span>Cam Effects</span>
          </button>

          <button
            type="button"
            onClick={onOpenFxSquare}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              hasFxSquareActive
                ? 'bg-blue-600/15 border-blue-500 text-white'
                : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
            }`}
            title="Select or add a custom effect square in the middle of the stage"
          >
            <Square className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span>FX Square</span>
          </button>

          {onOpenChatDock && (
            <button
              type="button"
              onClick={onOpenChatDock}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                chatDockActive
                  ? 'bg-blue-600/15 border-blue-500 text-white'
                  : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
              }`}
              title="Read live comments and see who is viewing you"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span className="tabular-nums">
                Chat{viewerCount > 0 ? ` · ${viewerCount}` : ''}
              </span>
            </button>
          )}
        </div>

        {/* Real Broadcast Status & Output Actions */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 text-xs text-[#94A3B8] font-mono tabular-nums">
            {isLive && (
              <span className="flex items-center gap-1.5 text-[#F43F5E] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#E11D48] animate-pulse" aria-hidden="true" />
                LIVE {formatDuration(liveElapsedSec)}
              </span>
            )}
            {isRecording && (
              <span className="flex items-center gap-1.5 text-amber-400 font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
                REC {formatDuration(recordingElapsedSec)}
              </span>
            )}
            <span className="hidden sm:inline">
              {dims.width}×{dims.height} · {measuredFps} fps
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleRecording}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              isRecording
                ? 'bg-[#E11D48] border-[#E11D48] text-white hover:bg-[#BE123C]'
                : 'bg-[#0B0E14] border-[#262E3F] text-[#E6EAF2] hover:bg-[#1B212E]'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>Stop Rec</span>
              </>
            ) : (
              <>
                <Disc className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                <span>Record</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onSnapshot}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#0B0E14] border border-[#262E3F] text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap shrink-0"
            title="Save PNG frame snapshot"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Snapshot</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#0B0E14] border border-[#262E3F] text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap shrink-0"
            title="Output & Encoder Settings"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Encoder</span>
          </button>
        </div>
      </div>

      {/* Direct In-App Website Switcher Bar (Zero RTMP) */}
      {destinations.length > 0 && onToggleDestination && (
        <div className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 bg-[#0F131C] border-b border-[#262E3F] overflow-x-auto shrink-0">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#94A3B8] whitespace-nowrap shrink-0 mr-1">
            <Globe className="w-3 h-3 text-blue-400" aria-hidden="true" />
            <span>{isLive ? 'Live Switch:' : 'Direct Switch:'}</span>
          </span>
          {destinations.map((dest) => (
            <div
              key={dest.id}
              className={`inline-flex items-center rounded-md border overflow-hidden shrink-0 transition-colors ${
                dest.enabled
                  ? isLive
                    ? 'bg-[#E11D48]/15 border-[#E11D48]/60 text-white'
                    : 'bg-emerald-600/15 border-emerald-500/50 text-emerald-200'
                  : 'bg-[#0B0E14] border-[#262E3F] text-[#64748B]'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleDestination(dest.id)}
                className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium whitespace-nowrap hover:text-white transition-colors"
                title={`Click to switch ${dest.label} ${dest.enabled ? 'OFF' : 'ON'} directly in-app`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    dest.enabled
                      ? isLive
                        ? 'bg-[#F43F5E] animate-pulse'
                        : 'bg-emerald-400'
                      : 'bg-[#475569]'
                  }`}
                  aria-hidden="true"
                />
                <span>{dest.label}</span>
              </button>
              {onConnectDestination && (
                <button
                  type="button"
                  onClick={() => onConnectDestination(dest.id)}
                  className={`px-1.5 py-1 text-[10px] font-semibold border-l whitespace-nowrap transition-colors ${
                    dest.accountConnected
                      ? 'border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15'
                      : 'border-[#262E3F] text-blue-300 bg-blue-600/15 hover:bg-blue-600/30'
                  }`}
                  title={
                    dest.accountConnected
                      ? `Connected as ${dest.accountHandle || dest.label} (click to manage)`
                      : `Accept in-app prompt to connect ${dest.label} (no RTMP needed)`
                  }
                >
                  {dest.accountConnected ? 'Linked' : 'Connect'}
                </button>
              )}
            </div>
          ))}
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            {onConnectSocialBatch &&
              destinations.some(
                (d) =>
                  ['facebook', 'tiktok', 'youtube', 'instagram'].includes(d.platform) &&
                  !d.accountConnected
              ) && (
                <button
                  type="button"
                  onClick={onConnectSocialBatch}
                  className="px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:text-white bg-emerald-600/15 hover:bg-emerald-600/30 border border-emerald-500/40 rounded-md whitespace-nowrap transition-colors"
                >
                  Connect Socials
                </button>
              )}
            {onOpenDestinations && (
              <button
                type="button"
                onClick={onOpenDestinations}
                className="px-2 py-1 text-[11px] font-medium text-blue-400 hover:text-blue-300 bg-[#0B0E14] border border-[#262E3F] rounded-md whitespace-nowrap"
              >
                Manage Sites
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Compositor Stage */}
      <div
        ref={stageContainerRef}
        className={`relative flex items-center justify-center p-2 sm:p-3 overflow-hidden ${
          studioMode
            ? 'h-[52vh] min-h-[340px] lg:h-auto lg:min-h-0 lg:flex-1'
            : 'h-[42vh] min-h-[250px] lg:h-auto lg:min-h-0 lg:flex-1'
        }`}
      >
        {studioMode ? (
          sideBySideCompactControls ? (
            <div className="flex flex-col items-center justify-center gap-2.5 w-full h-full">
              <div className="flex items-center justify-center gap-3 w-full">
                {/* Preview Canvas */}
                <div className="flex flex-col items-center justify-center">
                  <div className="flex items-center justify-between w-full mb-1 px-0.5">
                    <span className="text-[11px] font-semibold text-amber-400 truncate">
                      PVW · {previewScene?.name || 'None'}
                    </span>
                  </div>
                  <div
                    style={{ width: dualFitW, height: dualFitH }}
                    className="relative flex items-center justify-center bg-[#06080C] border border-[#262E3F] rounded-lg overflow-hidden shrink-0"
                  >
                    <canvas
                      ref={previewCanvasRef}
                      onPointerDown={handleCanvasPointerDown}
                      onPointerMove={handleCanvasPointerMove}
                      onPointerUp={handleCanvasPointerUp}
                      onDoubleClick={handleCanvasDoubleClick}
                      className="w-full h-full object-contain cursor-crosshair touch-none"
                    />
                    {renderWebEmbedOverlays(previewScene)}
                    {(() => {
                      const sel = selectedLayerId
                        ? previewScene?.layers.find((l) => l.id === selectedLayerId && l.visible)
                        : undefined;
                      if (!sel || (!onCloseLayer && !onHideLayer)) return null;
                      const topPct = Math.max(1.5, Math.min(88, sel.y * 100));
                      const rightPct = Math.max(1.5, Math.min(90, (1 - (sel.x + sel.width)) * 100));
                      return (
                        <div
                          style={{ top: `${topPct}%`, right: `${rightPct}%` }}
                          className="absolute z-20 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0B0E14]/92 border border-[#334155] shadow-lg backdrop-blur-sm"
                          onPointerDown={(e) => e.stopPropagation()}
                        >
                          <span className="text-[10px] font-medium text-[#E6EAF2] max-w-[110px] truncate px-1">
                            {sel.name}
                          </span>
                          {onHideLayer && (
                            <button
                              type="button"
                              onClick={() => onHideLayer(sel.id)}
                              className="p-0.5 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E]"
                              title={`Hide ${sel.name}`}
                              aria-label={`Hide ${sel.name}`}
                            >
                              <EyeOff className="w-3 h-3" />
                            </button>
                          )}
                          {onCloseLayer && (
                            <button
                              type="button"
                              onClick={() => onCloseLayer(sel.id)}
                              className="p-0.5 text-[#94A3B8] hover:text-white hover:bg-[#E11D48] rounded transition-colors"
                              title={`Close ${sel.name}`}
                              aria-label={`Close ${sel.name}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Program Canvas */}
                <div className="flex flex-col items-center justify-center">
                  <div className="flex items-center justify-between w-full mb-1 px-0.5">
                    <span className="text-[11px] font-semibold text-[#F43F5E] truncate">
                      PGM · {programScene?.name || 'None'}
                    </span>
                  </div>
                  <div
                    style={{ width: dualFitW, height: dualFitH }}
                    className="relative flex items-center justify-center bg-[#06080C] border border-[#262E3F] rounded-lg overflow-hidden shrink-0"
                  >
                    <canvas
                      ref={programCanvasRef}
                      className="w-full h-full object-contain"
                    />
                    {renderWebEmbedOverlays(programScene)}
                  </div>
                </div>
              </div>

              {/* Compact Transition Bar */}
              <div className="flex items-center justify-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onTriggerTransition('cut')}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#1B212E] hover:bg-[#262E3F] text-white border border-[#334155] rounded-lg transition-colors whitespace-nowrap"
                >
                  Cut
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerTransition('fade')}
                  className="px-4 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors whitespace-nowrap"
                >
                  Fade
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerTransition('slide')}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#1B212E] hover:bg-[#262E3F] text-white border border-[#334155] rounded-lg transition-colors whitespace-nowrap"
                >
                  Slide
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`flex ${
                stackVerticallyInStudio ? 'flex-col' : 'flex-row'
              } items-center justify-center gap-3 w-full h-full max-w-[1440px]`}
            >
              {/* Preview Canvas */}
              <div className="flex flex-col items-center justify-center shrink-0">
                <div
                  style={{ width: dualFitW }}
                  className="flex items-center justify-between gap-2 mb-1 px-0.5"
                >
                  <span className="text-xs font-semibold text-amber-400 truncate">
                    Preview · {previewScene?.name || 'None'}
                  </span>
                  <span className="text-[11px] text-[#64748B] hidden sm:inline shrink-0">
                    Drag or resize
                  </span>
                </div>
                <div
                  style={{ width: dualFitW, height: dualFitH }}
                  className="relative flex items-center justify-center bg-[#06080C] border border-[#262E3F] rounded-lg overflow-hidden"
                >
                  <canvas
                    ref={previewCanvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onDoubleClick={handleCanvasDoubleClick}
                    className="w-full h-full object-contain cursor-crosshair touch-none"
                  />
                  {renderWebEmbedOverlays(previewScene)}
                  {(() => {
                    const sel = selectedLayerId
                      ? previewScene?.layers.find((l) => l.id === selectedLayerId && l.visible)
                      : undefined;
                    if (!sel || (!onCloseLayer && !onHideLayer)) return null;
                    const topPct = Math.max(1.5, Math.min(88, sel.y * 100));
                    const rightPct = Math.max(1.5, Math.min(90, (1 - (sel.x + sel.width)) * 100));
                    return (
                      <div
                        style={{ top: `${topPct}%`, right: `${rightPct}%` }}
                        className="absolute z-20 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0B0E14]/92 border border-[#334155] shadow-lg backdrop-blur-sm"
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <span className="text-[10px] font-medium text-[#E6EAF2] max-w-[110px] truncate px-1">
                          {sel.name}
                        </span>
                        {onHideLayer && (
                          <button
                            type="button"
                            onClick={() => onHideLayer(sel.id)}
                            className="p-0.5 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E]"
                            title={`Hide ${sel.name}`}
                            aria-label={`Hide ${sel.name}`}
                          >
                            <EyeOff className="w-3 h-3" />
                          </button>
                        )}
                        {onCloseLayer && (
                          <button
                            type="button"
                            onClick={() => onCloseLayer(sel.id)}
                            className="p-0.5 text-[#94A3B8] hover:text-white hover:bg-[#E11D48] rounded transition-colors"
                            title={`Close ${sel.name}`}
                            aria-label={`Close ${sel.name}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Center Transition Controls */}
              <div
                className={`flex ${
                  stackVerticallyInStudio ? 'flex-row' : 'flex-col'
                } items-center justify-center gap-2 shrink-0 px-1`}
              >
                <button
                  type="button"
                  onClick={() => onTriggerTransition('cut')}
                  className="px-3 py-1.5 sm:py-2 text-xs font-semibold bg-[#1B212E] hover:bg-[#262E3F] text-white border border-[#334155] rounded-lg transition-colors whitespace-nowrap w-20 sm:w-24 text-center"
                >
                  Cut
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerTransition('fade')}
                  className="px-3 py-1.5 sm:py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors whitespace-nowrap w-20 sm:w-24 text-center"
                >
                  Fade
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerTransition('slide')}
                  className="px-3 py-1.5 sm:py-2 text-xs font-semibold bg-[#1B212E] hover:bg-[#262E3F] text-white border border-[#334155] rounded-lg transition-colors whitespace-nowrap w-20 sm:w-24 text-center"
                >
                  Slide
                </button>
              </div>

              {/* Program Canvas */}
              <div className="flex flex-col items-center justify-center shrink-0">
                <div
                  style={{ width: dualFitW }}
                  className="flex items-center justify-between gap-2 mb-1 px-0.5"
                >
                  <span className="text-xs font-semibold text-[#F43F5E] truncate">
                    Program · {programScene?.name || 'None'}
                  </span>
                  <span className="text-[11px] text-[#64748B] hidden sm:inline shrink-0">
                    Live Output
                  </span>
                </div>
                <div
                  style={{ width: dualFitW, height: dualFitH }}
                  className="relative flex items-center justify-center bg-[#06080C] border border-[#262E3F] rounded-lg overflow-hidden"
                >
                  <canvas
                    ref={programCanvasRef}
                    className="w-full h-full object-contain"
                  />
                  {renderWebEmbedOverlays(programScene)}
                </div>
              </div>
            </div>
          )
        ) : (
          <div
            style={{ width: singleFitW, height: singleFitH }}
            className="relative flex items-center justify-center bg-[#06080C] border border-[#262E3F] rounded-lg overflow-hidden shrink-0"
          >
            <canvas
              ref={programCanvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onDoubleClick={handleCanvasDoubleClick}
              className="w-full h-full object-contain cursor-crosshair touch-none"
            />
            {renderWebEmbedOverlays(programScene)}
            <canvas
              ref={guideOverlayCanvasRef}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
            {(() => {
              const sel = selectedLayerId
                ? programScene?.layers.find((l) => l.id === selectedLayerId && l.visible)
                : undefined;
              if (!sel || (!onCloseLayer && !onHideLayer)) return null;
              const topPct = Math.max(1.5, Math.min(88, sel.y * 100));
              const rightPct = Math.max(1.5, Math.min(90, (1 - (sel.x + sel.width)) * 100));
              return (
                <div
                  style={{ top: `${topPct}%`, right: `${rightPct}%` }}
                  className="absolute z-20 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0B0E14]/92 border border-[#334155] shadow-lg backdrop-blur-sm"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <span className="text-[10px] font-medium text-[#E6EAF2] max-w-[110px] truncate px-1">
                    {sel.name}
                  </span>
                  {onHideLayer && (
                    <button
                      type="button"
                      onClick={() => onHideLayer(sel.id)}
                      className="p-0.5 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E]"
                      title={`Hide ${sel.name}`}
                      aria-label={`Hide ${sel.name}`}
                    >
                      <EyeOff className="w-3 h-3" />
                    </button>
                  )}
                  {onCloseLayer && (
                    <button
                      type="button"
                      onClick={() => onCloseLayer(sel.id)}
                      className="p-0.5 text-[#94A3B8] hover:text-white hover:bg-[#E11D48] rounded transition-colors"
                      title={`Close ${sel.name}`}
                      aria-label={`Close ${sel.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Real-Time Camera Effect Overlay Drawer (Non-recorded live tuner HUD) */}
        {fxOverlayOpen && onUpdateCameraFx && (
          <div className="absolute bottom-2 inset-x-2 sm:inset-x-4 z-20 max-w-3xl mx-auto bg-[#0B0E14]/92 backdrop-blur-md border border-[#334155] rounded-xl p-3 shadow-2xl max-h-[52%] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#262E3F]">
              <div className="flex items-center gap-2">
                <Aperture className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <span className="font-display text-xs font-semibold text-white">
                  Real-Time Camera Effect Overlay
                </span>
                {onToggleCameraFxLayer && (
                  <button
                    type="button"
                    onClick={onToggleCameraFxLayer}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors ${
                      cameraFxLayer?.visible
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {cameraFxLayer?.visible ? 'Active' : 'Enable Overlay'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCameraFx({ x: 0, y: 0, width: 1, height: 1, visible: true })
                  }
                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                    !cameraFxLayer || cameraFxLayer.width > 0.75
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Full Frame
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCameraFx({ x: 0.5, y: 0, width: 0.5, height: 1, visible: true })
                  }
                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                    cameraFxLayer && cameraFxLayer.width <= 0.6
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  50% Split
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCameraFx({
                      filter: 'none',
                      effects: {
                        brightness: 100,
                        contrast: 100,
                        saturation: 100,
                        exposure: 0,
                        warmth: 0,
                        hueRotate: 0,
                        sharpness: 0,
                        softGlow: 0,
                        blur: 0,
                        vignette: 0,
                      },
                    })
                  }
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#94A3B8] hover:text-white rounded border border-[#262E3F] bg-[#131720]"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFxOverlayOpen(false)}
                  className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E]"
                  aria-label="Close camera effects overlay"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick Grade Looks */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2">
              {(
                [
                  { id: 'pop', label: 'Contrast + Sat', filter: 'vivid' as LayerFilter, contrast: 126, saturation: 145, sharpness: 25, brightness: 103 },
                  { id: 'none', label: 'Normal', filter: 'none' as LayerFilter, contrast: 100, saturation: 100, sharpness: 0, brightness: 100 },
                  { id: 'studio', label: 'Studio Crisp', filter: 'studio' as LayerFilter, contrast: 112, saturation: 112, sharpness: 20, brightness: 104 },
                  { id: 'warm', label: 'Warm', filter: 'warm' as LayerFilter, contrast: 106, saturation: 120, sharpness: 10, brightness: 102 },
                  { id: 'cool', label: 'Cool', filter: 'cool' as LayerFilter, contrast: 108, saturation: 110, sharpness: 15, brightness: 100 },
                  { id: 'cinema', label: 'Cinema', filter: 'cinema' as LayerFilter, contrast: 122, saturation: 118, sharpness: 15, brightness: 98 },
                  { id: 'noir', label: 'Noir B&W', filter: 'noir' as LayerFilter, contrast: 132, saturation: 0, sharpness: 20, brightness: 102 },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onUpdateCameraFx({
                      visible: true,
                      filter: preset.filter,
                      effects: {
                        ...(cameraFxLayer?.effects || {}),
                        contrast: preset.contrast,
                        saturation: preset.saturation,
                        sharpness: preset.sharpness,
                        brightness: preset.brightness,
                      },
                    })
                  }
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    cameraFxLayer?.filter === preset.filter &&
                    (preset.id !== 'pop' || (cameraFxLayer?.effects?.saturation ?? 100) >= 135)
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Real-Time Camera Adjustment Sliders */}
            {(() => {
              const fx: Partial<CameraEffects> = cameraFxLayer?.effects || {};
              const contrast = fx.contrast ?? 100;
              const saturation = fx.saturation ?? 100;
              const brightness = fx.brightness ?? 100;
              const exposure = fx.exposure ?? 0;
              const warmth = fx.warmth ?? 0;
              const sharpness = fx.sharpness ?? 0;
              const softGlow = fx.softGlow ?? 0;
              const vignette = fx.vignette ?? 0;

              const patchFx = (next: Partial<CameraEffects>) =>
                onUpdateCameraFx({
                  visible: true,
                  effects: {
                    ...fx,
                    ...next,
                  },
                });

              const sliders: {
                label: string;
                valText: string;
                min: number;
                max: number;
                step: number;
                value: number;
                onChange: (v: number) => void;
              }[] = [
                {
                  label: 'Contrast',
                  valText: `${contrast}%`,
                  min: 50,
                  max: 200,
                  step: 2,
                  value: contrast,
                  onChange: (v) => patchFx({ contrast: v }),
                },
                {
                  label: 'Saturation',
                  valText: `${saturation}%`,
                  min: 0,
                  max: 250,
                  step: 5,
                  value: saturation,
                  onChange: (v) => patchFx({ saturation: v }),
                },
                {
                  label: 'Brightness',
                  valText: `${brightness}%`,
                  min: 50,
                  max: 160,
                  step: 2,
                  value: brightness,
                  onChange: (v) => patchFx({ brightness: v }),
                },
                {
                  label: 'Exposure',
                  valText: exposure > 0 ? `+${exposure}` : `${exposure}`,
                  min: -50,
                  max: 50,
                  step: 2,
                  value: exposure,
                  onChange: (v) => patchFx({ exposure: v }),
                },
                {
                  label: 'Warmth',
                  valText: warmth > 0 ? `+${warmth}` : `${warmth}`,
                  min: -50,
                  max: 50,
                  step: 2,
                  value: warmth,
                  onChange: (v) => patchFx({ warmth: v }),
                },
                {
                  label: 'Sharpness',
                  valText: `${sharpness}%`,
                  min: 0,
                  max: 100,
                  step: 5,
                  value: sharpness,
                  onChange: (v) => patchFx({ sharpness: v }),
                },
                {
                  label: 'Soft Glow',
                  valText: `${softGlow}%`,
                  min: 0,
                  max: 100,
                  step: 5,
                  value: softGlow,
                  onChange: (v) => patchFx({ softGlow: v }),
                },
                {
                  label: 'Vignette',
                  valText: `${vignette}%`,
                  min: 0,
                  max: 100,
                  step: 5,
                  value: vignette,
                  onChange: (v) => patchFx({ vignette: v }),
                },
              ];

              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2">
                  {sliders.map((sl) => (
                    <div key={sl.label}>
                      <div className="flex items-center justify-between text-[11px] mb-0.5">
                        <span className="text-[#94A3B8]">{sl.label}</span>
                        <span className="font-mono text-[#E6EAF2] tabular-nums">
                          {sl.valText}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={sl.min}
                        max={sl.max}
                        step={sl.step}
                        value={sl.value}
                        onChange={(e) => sl.onChange(Number(e.target.value))}
                        className="w-full studio-slider"
                      />
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </section>
  );
};
