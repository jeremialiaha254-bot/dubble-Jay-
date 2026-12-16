import QRCode from 'qrcode';
import { CameraEffects, LayerFilter, OrientationMode, PlaylistItem, Scene, SceneLayer } from '../types/studio';

export interface PlaylistRuntimeState {
  index: number;
  startedAtMs: number;
  triggerMs?: number;
  video?: HTMLVideoElement;
  videoUrl?: string;
}

export interface MediaRegistry {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
  streams: Map<string, HTMLVideoElement>;
  countdownStarts: Map<string, number>;
  qrImages: Map<string, HTMLImageElement | 'pending'>;
  playlistStates: Map<string, PlaylistRuntimeState>;
  chromaCanvas?: HTMLCanvasElement;
  fxCanvas?: HTMLCanvasElement;
  pixelCanvas?: HTMLCanvasElement;
  onVideoCreated?: (layerId: string, video: HTMLVideoElement) => void;
  getAudioSpectrum?: (channelId?: string) => Uint8Array | null;
  liveEngagement?: {
    viewsCount: number;
    totalViews: number;
    likesCount: number;
    commentsCount: number;
    lastLikeAtMs: number;
    comments: { author: string; text: string; color?: string; timestampMs: number }[];
  };
}

export function createMediaRegistry(): MediaRegistry {
  return {
    images: new Map(),
    videos: new Map(),
    streams: new Map(),
    countdownStarts: new Map(),
    qrImages: new Map(),
    playlistStates: new Map(),
  };
}

const DEFAULT_PLAYLIST_ITEMS: PlaylistItem[] = [
  {
    id: 'pl-def-1',
    name: 'Studio Broadcast Desk',
    kind: 'image',
    url: '/src/assets/images/scene_desk_backdrop_1797402699794.jpg',
    durationSec: 5,
  },
  {
    id: 'pl-def-2',
    name: 'Host Camera Spotlight',
    kind: 'image',
    url: '/src/assets/images/host_camera_sample_1797402699670.jpg',
    durationSec: 5,
  },
  {
    id: 'pl-def-3',
    name: 'Acoustic Stage Backdrop',
    kind: 'image',
    url: '/src/assets/images/scene_starting_soon_1797402698456.jpg',
    durationSec: 5,
  },
];

function ensureQrImage(registry: MediaRegistry, url: string): HTMLImageElement | null {
  const normalized = url.trim() || 'https://dubblecast.live';
  const cached = registry.qrImages.get(normalized);
  if (cached && cached !== 'pending') {
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  if (cached === 'pending') return null;

  registry.qrImages.set(normalized, 'pending');
  QRCode.toDataURL(normalized, {
    width: 240,
    margin: 1,
    color: { dark: '#0B0E14', light: '#FFFFFF' },
  })
    .then((dataUrl) => {
      const img = new Image();
      img.onload = () => {
        registry.qrImages.set(normalized, img);
      };
      img.onerror = () => {
        registry.qrImages.delete(normalized);
      };
      img.src = dataUrl;
    })
    .catch(() => {
      registry.qrImages.delete(normalized);
    });
  return null;
}

function formatDisplayDomain(rawUrl?: string): { host: string; full: string } {
  const full = (rawUrl || 'https://dubblecast.live').trim();
  const withProto = /^https?:\/\//i.test(full) ? full : `https://${full}`;
  try {
    const parsed = new URL(withProto);
    const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
    return {
      host: `${parsed.hostname}${path}`,
      full: withProto,
    };
  } catch {
    return {
      host: full.replace(/^https?:\/\//i, ''),
      full: withProto,
    };
  }
}

export function getCanvasDimensions(
  orientation: OrientationMode,
  resolution: '1080p' | '720p'
): { width: number; height: number } {
  if (resolution === '1080p') {
    return orientation === 'landscape'
      ? { width: 1920, height: 1080 }
      : { width: 1080, height: 1920 };
  }
  return orientation === 'landscape'
    ? { width: 1280, height: 720 }
    : { width: 720, height: 1280 };
}

function getFilterString(
  filter: LayerFilter | string,
  effects?: Partial<CameraEffects>
): string {
  const parts: string[] = [];

  switch (filter) {
    case 'warm':
      parts.push('sepia(0.24) saturate(1.18) contrast(1.04)');
      break;
    case 'cool':
      parts.push('hue-rotate(-10deg) saturate(1.08) contrast(1.04)');
      break;
    case 'studio':
      parts.push('contrast(1.08) brightness(1.04) saturate(1.06)');
      break;
    case 'cinema':
      parts.push('contrast(1.16) saturate(1.12) sepia(0.14) brightness(0.96)');
      break;
    case 'noir':
    case 'mono':
      parts.push('grayscale(1) contrast(1.18)');
      break;
    case 'vintage':
      parts.push('sepia(0.42) contrast(0.95) brightness(1.02) saturate(0.88)');
      break;
    case 'vivid':
      parts.push('saturate(1.38) contrast(1.1)');
      break;
    default:
      break;
  }

  if (effects) {
    const exposureFactor =
      effects.exposure !== undefined && effects.exposure !== 0
        ? Math.max(0.4, 1 + effects.exposure / 100)
        : 1;
    const baseBrightness =
      effects.brightness !== undefined ? effects.brightness / 100 : 1;
    const totalBrightness = baseBrightness * exposureFactor;
    if (Math.abs(totalBrightness - 1) > 0.005) {
      parts.push(`brightness(${totalBrightness.toFixed(2)})`);
    }
    if (effects.contrast !== undefined && effects.contrast !== 100) {
      parts.push(`contrast(${(effects.contrast / 100).toFixed(2)})`);
    }
    if (effects.saturation !== undefined && effects.saturation !== 100) {
      parts.push(`saturate(${(effects.saturation / 100).toFixed(2)})`);
    }
    if (effects.hueRotate !== undefined && effects.hueRotate !== 0) {
      parts.push(`hue-rotate(${effects.hueRotate}deg)`);
    }
    if (effects.sepia !== undefined && effects.sepia > 0) {
      parts.push(`sepia(${(effects.sepia / 100).toFixed(2)})`);
    }
    if (effects.blur !== undefined && effects.blur > 0) {
      parts.push(`blur(${effects.blur.toFixed(1)}px)`);
    }
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function ensureImageLoaded(
  registry: MediaRegistry,
  url: string
): HTMLImageElement | null {
  if (!url) return null;
  let img = registry.images.get(url);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    registry.images.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function ensureVideoElement(
  registry: MediaRegistry,
  layer: SceneLayer
): HTMLVideoElement | null {
  if (!layer.mediaUrl) return null;
  let video = registry.videos.get(layer.id);
  if (!video || video.dataset.src !== layer.mediaUrl) {
    video = document.createElement('video');
    video.dataset.src = layer.mediaUrl;
    video.src = layer.mediaUrl;
    video.loop = layer.mediaLoop ?? true;
    // Must be unmuted when routed into Web Audio createMediaElementSource so audio plays through mixer
    video.muted = !registry.onVideoCreated;
    video.playsInline = true;
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.crossOrigin = 'anonymous';
    registry.videos.set(layer.id, video);
    registry.onVideoCreated?.(layer.id, video);
    video.play().catch(() => {});
  }
  video.loop = layer.mediaLoop ?? true;
  if (layer.mediaPaused && !video.paused) {
    video.pause();
  } else if (!layer.mediaPaused && video.paused) {
    video.play().catch(() => {});
  }
  return video.readyState >= 2 ? video : null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function defineLayerMaskPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  maskShape?: CameraEffects['maskShape']
) {
  if (maskShape === 'circle') {
    const r = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
    ctx.closePath();
    return true;
  }
  if (maskShape === 'pill') {
    drawRoundedRectPath(ctx, x, y, w, h, Math.min(w, h) / 2);
    return true;
  }
  if (radius > 0) {
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    return true;
  }
  return false;
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1
) {
  const srcAspect = srcW / srcH;
  const dstAspect = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcAspect > dstAspect) {
    sw = srcH * dstAspect;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstAspect;
    sy = (srcH - sh) / 2;
  }

  const safeZoom = Math.max(1, Math.min(2.5, zoom));
  if (safeZoom > 1) {
    const zw = sw / safeZoom;
    const zh = sh / safeZoom;
    sx += (sw - zw) / 2;
    sy += (sh - zh) / 2;
    sw = zw;
    sh = zh;
  }

  ctx.drawImage(media, sx, sy, sw, sh, dx, dy, dw, dh);
}

function applyChromaKey(
  registry: MediaRegistry,
  media: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  keyColor: 'green' | 'blue',
  similarity: number
): HTMLCanvasElement | null {
  if (!registry.chromaCanvas) {
    registry.chromaCanvas = document.createElement('canvas');
  }
  const cCanvas = registry.chromaCanvas;
  const targetW = Math.min(360, srcW);
  const targetH = Math.max(1, Math.round((targetW / srcW) * srcH));
  if (cCanvas.width !== targetW || cCanvas.height !== targetH) {
    cCanvas.width = targetW;
    cCanvas.height = targetH;
  }
  const cCtx = cCanvas.getContext('2d', { willReadFrequently: true });
  if (!cCtx) return null;

  cCtx.drawImage(media, 0, 0, targetW, targetH);
  try {
    const frame = cCtx.getImageData(0, 0, targetW, targetH);
    const data = frame.data;
    const threshold = (similarity / 100) * 140;
    const feather = 28;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const dom = keyColor === 'green' ? g - Math.max(r, b) : b - Math.max(r, g);
      if (dom > 12) {
        const diff = dom - 12;
        if (diff > threshold) {
          data[i + 3] = 0;
        } else if (diff > threshold - feather) {
          const ratio = 1 - (diff - (threshold - feather)) / feather;
          data[i + 3] = Math.round(data[i + 3] * Math.max(0, Math.min(1, ratio)));
        }
      }
    }
    cCtx.putImageData(frame, 0, 0);
    return cCanvas;
  } catch {
    return null;
  }
}

function drawVisualMediaWithEffects(
  ctx: CanvasRenderingContext2D,
  registry: MediaRegistry,
  media: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  x: number,
  y: number,
  w: number,
  h: number,
  layer: SceneLayer,
  scaleFactor: number
) {
  const fx = layer.effects;
  const zoom = fx?.zoom ?? 1;

  let drawTarget: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement = media;
  let targetW = srcW;
  let targetH = srcH;

  if (fx?.chromaKeyEnabled) {
    const keyed = applyChromaKey(
      registry,
      media,
      srcW,
      srcH,
      fx.chromaKeyColor || 'green',
      fx.chromaKeySimilarity ?? 42
    );
    if (keyed) {
      drawTarget = keyed;
      targetW = keyed.width;
      targetH = keyed.height;
    }
  }

  ctx.filter = getFilterString(layer.filter, fx);
  drawCoverMedia(ctx, drawTarget, targetW, targetH, x, y, w, h, zoom);

  // Clarity / sharpness micro-contrast pass
  if (fx?.sharpness && fx.sharpness > 0) {
    ctx.save();
    ctx.filter = `${getFilterString(layer.filter, fx)} contrast(${(1 + (fx.sharpness / 100) * 0.45).toFixed(2)})`;
    ctx.globalAlpha = Math.min(0.28, (fx.sharpness / 100) * 0.25);
    ctx.globalCompositeOperation = 'overlay';
    drawCoverMedia(ctx, drawTarget, targetW, targetH, x, y, w, h, zoom);
    ctx.restore();
  }

  // Soft beauty glow pass
  if (fx?.softGlow && fx.softGlow > 0) {
    ctx.save();
    const blurPx = Math.max(2, (fx.softGlow / 100) * 14 * scaleFactor);
    ctx.filter = `${getFilterString(layer.filter, fx)} blur(${blurPx.toFixed(1)}px)`;
    ctx.globalAlpha = Math.min(0.45, (fx.softGlow / 100) * 0.42);
    ctx.globalCompositeOperation = 'screen';
    drawCoverMedia(ctx, drawTarget, targetW, targetH, x, y, w, h, zoom);
    ctx.restore();
  }

  // Color temperature warmth/cool tint
  if (fx?.warmth && fx.warmth !== 0) {
    ctx.save();
    ctx.filter = 'none';
    const intensity = Math.abs(fx.warmth) / 50;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle =
      fx.warmth > 0
        ? `rgba(251, 146, 60, ${(intensity * 0.36).toFixed(2)})`
        : `rgba(56, 189, 248, ${(intensity * 0.36).toFixed(2)})`;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  // Vignette overlay
  if (fx?.vignette && fx.vignette > 0) {
    ctx.save();
    ctx.filter = 'none';
    const cx = x + w / 2;
    const cy = y + h / 2;
    const innerR = Math.min(w, h) * 0.25;
    const outerR = Math.hypot(w / 2, h / 2);
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${((fx.vignette / 100) * 0.85).toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
}

function formatClockSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function formatCompactCount(n: number): string {
  const val = Math.max(0, Math.floor(n));
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
  return String(val);
}

function drawCanvasHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  const topY = cy - size * 0.28;
  ctx.moveTo(cx, cy + size * 0.45);
  ctx.bezierCurveTo(
    cx - size * 0.72,
    cy + size * 0.05,
    cx - size * 0.65,
    topY - size * 0.42,
    cx,
    topY + size * 0.05
  );
  ctx.bezierCurveTo(
    cx + size * 0.65,
    topY - size * 0.42,
    cx + size * 0.72,
    cy + size * 0.05,
    cx,
    cy + size * 0.45
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCanvasEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  stroke: string
) {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.fillStyle = stroke;
  ctx.lineWidth = Math.max(1.4, size * 0.14);
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.55, cy);
  ctx.quadraticCurveTo(cx, cy - size * 0.46, cx + size * 0.55, cy);
  ctx.quadraticCurveTo(cx, cy + size * 0.46, cx - size * 0.55, cy);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawColorBars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title?: string
) {
  const palette = ['#1E293B', '#0F172A', '#1E3A8A', '#111827', '#334155', '#0B0E14'];
  const barW = w / palette.length;
  palette.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(x + i * barW, y, Math.ceil(barW), h * 0.78);
  });

  // Lower studio calibration band
  ctx.fillStyle = '#090C11';
  ctx.fillRect(x, y + h * 0.78, w, h * 0.22);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);

  if (title) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.font = `600 ${Math.round(Math.max(16, Math.min(w, h) * 0.032))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + w / 2, y + h * 0.44);
  }
}

function drawScrollingOrFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  nowMs: number,
  alwaysScroll = false
) {
  if (!text || rw <= 10) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();

  const measured = ctx.measureText(text).width;
  const cy = ry + rh / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  if (alwaysScroll || measured > rw - 8) {
    const gap = 48;
    const totalCycle = measured + gap;
    const speedPxPerSec = 58;
    const offset = ((nowMs / 1000) * speedPxPerSec) % totalCycle;
    const drawX = rx - offset;
    ctx.fillText(text, drawX, cy);
    ctx.fillText(text, drawX + totalCycle, cy);
  } else {
    ctx.fillText(text, rx, cy, rw);
  }
  ctx.restore();
}

function drawLowerThird(
  ctx: CanvasRenderingContext2D,
  layer: SceneLayer,
  x: number,
  y: number,
  w: number,
  h: number,
  scaleFactor: number,
  nowMs: number
) {
  ctx.filter = 'none';
  const style = layer.lowerThirdStyle || 'classic';
  const accent = layer.accentColor || '#2563EB';
  const bg = layer.bgColor || '#0F172A';
  const textCol = layer.textColor || '#F8FAFC';
  const title = layer.title || 'Speaker Name';
  const subtitle = layer.subtitle || '';
  const badge = (layer.badgeText || '').trim();

  if (style === 'breaking_news') {
    const topH = h * 0.56;
    const botH = h - topH;

    // Top main headline background
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x, y, w, topH);

    // Bottom sub-ticker strip
    ctx.fillStyle = '#131C2E';
    ctx.fillRect(x, y + topH, w, botH);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y + topH, w, Math.max(2, 2.5 * scaleFactor));

    // Left urgent badge block
    const badgeLabel = badge || 'BREAKING';
    ctx.font = `800 ${Math.round(Math.max(11, 14 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    const badgeTextW = ctx.measureText(badgeLabel).width;
    const badgeW = Math.min(w * 0.34, Math.max(96 * scaleFactor, badgeTextW + 38 * scaleFactor));

    ctx.fillStyle = accent;
    ctx.fillRect(x, y, badgeW, topH);

    // Subtle live pulse dot inside badge
    const pulse = 0.55 + 0.45 * Math.sin(nowMs / 240);
    ctx.save();
    ctx.globalAlpha *= pulse;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x + 15 * scaleFactor, y + topH / 2, 3.8 * scaleFactor, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, x + 25 * scaleFactor, y + topH / 2, badgeW - 32 * scaleFactor);

    // Headline text
    const titleX = x + badgeW + 14 * scaleFactor;
    const titleW = Math.max(20, w - badgeW - 24 * scaleFactor);
    ctx.fillStyle = textCol;
    ctx.font = `800 ${Math.round(Math.max(14, 21 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(title, titleX, y + topH / 2, titleW);

    // Bottom ticker text (auto-scrolls smoothly if wider than bar)
    if (subtitle) {
      ctx.fillStyle = '#E2E8F0';
      ctx.font = `600 ${Math.round(Math.max(11, 13.5 * scaleFactor))}px "DM Sans", sans-serif`;
      drawScrollingOrFittedText(
        ctx,
        subtitle,
        x + 14 * scaleFactor,
        y + topH + 2 * scaleFactor,
        w - 28 * scaleFactor,
        botH - 2 * scaleFactor,
        nowMs,
        false
      );
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1 * scaleFactor;
    ctx.strokeRect(x, y, w, h);
    return;
  }

  if (style === 'ticker_bar') {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    const badgeLabel = badge || 'LIVE WIRE';
    ctx.font = `800 ${Math.round(Math.max(11, 13.5 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    const badgeW = Math.min(w * 0.28, Math.max(92 * scaleFactor, ctx.measureText(badgeLabel).width + 28 * scaleFactor));

    ctx.fillStyle = accent;
    ctx.fillRect(x, y, badgeW, h);

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, x + badgeW / 2, y + h / 2, badgeW - 14 * scaleFactor);

    // Top crisp accent hairline
    ctx.fillStyle = accent;
    ctx.fillRect(x + badgeW, y, w - badgeW, Math.max(2, 2.5 * scaleFactor));

    const combinedCrawl = subtitle ? `${title}   •   ${subtitle}` : title;
    ctx.fillStyle = textCol;
    ctx.font = `600 ${Math.round(Math.max(12, 16 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    drawScrollingOrFittedText(
      ctx,
      combinedCrawl,
      x + badgeW + 16 * scaleFactor,
      y + 2 * scaleFactor,
      w - badgeW - 28 * scaleFactor,
      h - 2 * scaleFactor,
      nowMs,
      true
    );

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1 * scaleFactor;
    ctx.strokeRect(x, y, w, h);
    return;
  }

  if (style === 'studio_show') {
    const slant = Math.min(18 * scaleFactor, w * 0.05);
    const barW = Math.max(10 * scaleFactor, w * 0.024);

    // Card background with sleek dark gradient
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, bg);
    grad.addColorStop(1, '#182235');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Left slanted accent ribbon
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + barW + slant, y);
    ctx.lineTo(x + barW, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();

    // Top specular accent line
    ctx.fillStyle = accent;
    ctx.fillRect(x + barW + slant, y, w - barW - slant, Math.max(2, 2 * scaleFactor));

    const padX = barW + slant + 16 * scaleFactor;
    let titleY = y + h * 0.37;

    if (badge) {
      ctx.font = `700 ${Math.round(Math.max(10, 11.5 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      const bw = ctx.measureText(badge).width + 16 * scaleFactor;
      const bh = Math.max(16 * scaleFactor, h * 0.22);
      ctx.fillStyle = accent;
      ctx.fillRect(x + padX, y + h * 0.13, bw, bh);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, x + padX + bw / 2, y + h * 0.13 + bh / 2, bw - 8 * scaleFactor);
      titleY = y + h * 0.53;
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textCol;
    ctx.font = `700 ${Math.round(Math.max(14, 22 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(title, x + padX, titleY, w - padX - 16 * scaleFactor);

    if (subtitle) {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${Math.round(Math.max(11, 13.5 * scaleFactor))}px "DM Sans", sans-serif`;
      ctx.fillText(
        subtitle,
        x + padX,
        y + h * (badge ? 0.8 : 0.7),
        w - padX - 16 * scaleFactor
      );
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1 * scaleFactor;
    ctx.strokeRect(x, y, w, h);
    return;
  }

  if (style === 'gaming') {
    const cut = Math.min(16 * scaleFactor, h * 0.26);

    // Chamfered tech HUD frame
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + cut, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - cut);
    ctx.lineTo(x + w - cut, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + cut);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = '#080C15';
    ctx.fillRect(x, y, w, h);

    // Left angled HUD tag block
    const tagLabel = badge || 'IN GAME';
    ctx.font = `800 ${Math.round(Math.max(10, 12.5 * scaleFactor))}px "JetBrains Mono", monospace`;
    const tagW = Math.min(w * 0.3, Math.max(82 * scaleFactor, ctx.measureText(tagLabel).width + 24 * scaleFactor));

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tagW + cut * 0.7, y);
    ctx.lineTo(x + tagW, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagLabel, x + tagW * 0.48, y + h / 2, tagW - 10 * scaleFactor);

    // Bottom subtle accent HUD bar
    ctx.fillStyle = accent;
    ctx.fillRect(x + tagW, y + h - 3 * scaleFactor, w - tagW, 3 * scaleFactor);

    const textX = x + tagW + cut * 0.7 + 14 * scaleFactor;
    const textW = Math.max(20, w - (textX - x) - 18 * scaleFactor);
    ctx.textAlign = 'left';
    ctx.fillStyle = textCol;
    ctx.font = `800 ${Math.round(Math.max(13, 20 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(title, textX, y + h * (subtitle ? 0.38 : 0.5), textW);

    if (subtitle) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 ${Math.round(Math.max(10.5, 13 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.fillText(subtitle, textX, y + h * 0.71, textW);
    }
    ctx.restore();

    // Outer HUD stroke
    ctx.beginPath();
    ctx.moveTo(x + cut, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - cut);
    ctx.lineTo(x + w - cut, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + cut);
    ctx.closePath();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.5, 1.8 * scaleFactor);
    ctx.stroke();
    return;
  }

  if (style === 'sports') {
    const topH = h * 0.58;
    const botH = h - topH;

    // Upper stadium slate bar
    ctx.fillStyle = '#0B1324';
    ctx.fillRect(x, y, w, topH);

    // Lower stats / match info bar
    ctx.fillStyle = '#060A13';
    ctx.fillRect(x, y + topH, w, botH);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y + topH, w, 1 * scaleFactor);

    // Left bold quarter / live badge
    const badgeLabel = badge || 'LIVE';
    ctx.font = `700 ${Math.round(Math.max(10.5, 13 * scaleFactor))}px "JetBrains Mono", monospace`;
    const badgeW = Math.min(w * 0.3, Math.max(88 * scaleFactor, ctx.measureText(badgeLabel).width + 24 * scaleFactor));

    ctx.fillStyle = accent;
    ctx.fillRect(x, y, badgeW, topH);

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, x + badgeW / 2, y + topH / 2, badgeW - 10 * scaleFactor);

    // Matchup / Athlete Headline
    const tx = x + badgeW + 16 * scaleFactor;
    const tw = Math.max(20, w - badgeW - 24 * scaleFactor);
    ctx.textAlign = 'left';
    ctx.fillStyle = textCol;
    ctx.font = `800 ${Math.round(Math.max(14, 21 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(title, tx, y + topH / 2, tw);

    if (subtitle) {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `600 ${Math.round(Math.max(10.5, 13 * scaleFactor))}px "DM Sans", sans-serif`;
      ctx.fillText(subtitle, x + 16 * scaleFactor, y + topH + botH / 2, w - 32 * scaleFactor);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1 * scaleFactor;
    ctx.strokeRect(x, y, w, h);
    return;
  }

  if (style === 'minimal_glass') {
    ctx.fillStyle = bg || 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(x, y, w, h);

    // Subtle inset accent dot/pill bar
    const padX = 18 * scaleFactor;
    ctx.fillStyle = accent;
    ctx.fillRect(x + padX, y + h * 0.22, 4 * scaleFactor, h * 0.56);

    const textX = x + padX + 14 * scaleFactor;
    const textW = Math.max(20, w - (textX - x) - 18 * scaleFactor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    if (badge) {
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(Math.max(9.5, 11 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(badge, textX, y + h * 0.22, textW);
    }

    ctx.fillStyle = textCol;
    ctx.font = `700 ${Math.round(Math.max(13.5, 20 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(title, textX, y + h * (badge ? 0.5 : 0.37), textW);

    if (subtitle) {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${Math.round(Math.max(10.5, 13 * scaleFactor))}px "DM Sans", sans-serif`;
      ctx.fillText(subtitle, textX, y + h * (badge ? 0.77 : 0.7), textW);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1 * scaleFactor;
    ctx.strokeRect(x, y, w, h);
    return;
  }

  if (style === 'spotlight') {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    // Left accent band + bottom accent strip
    const bandW = 6 * scaleFactor;
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, bandW, h);
    ctx.fillRect(x, y + h - 3 * scaleFactor, w, 3 * scaleFactor);

    const padX = bandW + 16 * scaleFactor;
    const textW = Math.max(20, w - padX - 16 * scaleFactor);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const tagText = badge || 'FEATURED';
    ctx.font = `700 ${Math.round(Math.max(10, 11 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    const tagW = ctx.measureText(tagText).width + 16 * scaleFactor;
    const tagH = Math.max(16 * scaleFactor, h * 0.23);
    ctx.fillStyle = accent;
    ctx.fillRect(x + padX, y + h * 0.13, tagW, tagH);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(tagText, x + padX + tagW / 2, y + h * 0.13 + tagH / 2, tagW - 8 * scaleFactor);

    ctx.textAlign = 'left';
    ctx.fillStyle = textCol;
    ctx.font = `700 ${Math.round(Math.max(14, 21 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(title, x + padX, y + h * 0.54, textW);

    if (subtitle) {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${Math.round(Math.max(10.5, 13 * scaleFactor))}px "DM Sans", sans-serif`;
      ctx.fillText(subtitle, x + padX, y + h * 0.8, textW);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1 * scaleFactor;
    ctx.strokeRect(x, y, w, h);
    return;
  }

  // 'classic' default two-line broadcast bar
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  const accentW = Math.max(6 * scaleFactor, w * 0.015);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, accentW, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1 * scaleFactor;
  ctx.strokeRect(x, y, w, h);

  const padX = accentW + 18 * scaleFactor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  let titleStartX = x + padX;
  if (badge) {
    ctx.font = `700 ${Math.round(Math.max(10, 11.5 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    const bw = ctx.measureText(badge).width + 14 * scaleFactor;
    const bh = Math.max(18 * scaleFactor, h * 0.26);
    const by = y + h * 0.36 - bh / 2;
    ctx.fillStyle = accent;
    ctx.fillRect(titleStartX, by, bw, bh);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(badge, titleStartX + bw / 2, by + bh / 2, bw - 6 * scaleFactor);
    titleStartX += bw + 10 * scaleFactor;
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = textCol;
  ctx.font = `700 ${Math.round(23 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(title, titleStartX, y + h * 0.37, Math.max(20, x + w - titleStartX - 14 * scaleFactor));

  if (subtitle) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 ${Math.round(14 * scaleFactor)}px "DM Sans", sans-serif`;
    ctx.fillText(subtitle, x + padX, y + h * 0.7, w - padX * 1.3);
  }
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: SceneLayer,
  canvasW: number,
  canvasH: number,
  registry: MediaRegistry,
  elapsedStreamSec: number,
  nowMs: number
) {
  if (!layer.visible) return;

  const x = layer.x * canvasW;
  const y = layer.y * canvasH;
  const w = layer.width * canvasW;
  const h = layer.height * canvasH;
  const scaleFactor = Math.min(canvasW, canvasH) / 720;
  const radius = (layer.borderRadius || 0) * scaleFactor;
  const maskShape = layer.effects?.maskShape;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));

  const hasMask = defineLayerMaskPath(ctx, x, y, w, h, radius, maskShape);
  if (hasMask) {
    ctx.clip();
  }

  if (layer.flipX) {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.translate(-x, -y);
  }

  ctx.filter = getFilterString(layer.filter, layer.effects);

  if (layer.kind === 'webcam' || layer.kind === 'screen' || layer.kind === 'remote_phone') {
    const videoEl = registry.streams.get(layer.id) || registry.streams.get(layer.kind);
    if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      drawVisualMediaWithEffects(
        ctx,
        registry,
        videoEl,
        videoEl.videoWidth,
        videoEl.videoHeight,
        x,
        y,
        w,
        h,
        layer,
        scaleFactor
      );
    } else if (layer.kind === 'webcam' && layer.mediaUrl) {
      const standbyImg = ensureImageLoaded(registry, layer.mediaUrl);
      if (standbyImg) {
        drawVisualMediaWithEffects(
          ctx,
          registry,
          standbyImg,
          standbyImg.naturalWidth,
          standbyImg.naturalHeight,
          x,
          y,
          w,
          h,
          layer,
          scaleFactor
        );
      } else {
        ctx.filter = 'none';
        ctx.fillStyle = '#131720';
        ctx.fillRect(x, y, w, h);
      }
      ctx.save();
      ctx.filter = 'none';
      const pillW = Math.min(w * 0.86, 210 * scaleFactor);
      const pillH = Math.max(24 * scaleFactor, 26 * scaleFactor);
      const px = x + (w - pillW) / 2;
      const py = y + h - pillH - 12 * scaleFactor;
      ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
      ctx.fillRect(px, py, pillW, pillH);
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.55)';
      ctx.lineWidth = Math.max(1, scaleFactor);
      ctx.strokeRect(px, py, pillW, pillH);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = `600 ${Math.round(Math.max(10.5, 11.5 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Camera Standby · Tap Use Camera', x + w / 2, py + pillH / 2, pillW - 12 * scaleFactor);
      ctx.restore();
    } else {
      ctx.filter = 'none';
      ctx.fillStyle = '#131720';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = layer.kind === 'remote_phone' ? '#2563EB' : '#262E3F';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 ${Math.round(16 * scaleFactor)}px "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        layer.kind === 'webcam'
          ? 'Camera Standby · Tap Use Camera'
          : layer.kind === 'remote_phone'
          ? '2nd Phone Standby · Tap Pair Phone'
          : 'Screen Share Standby',
        x + w / 2,
        y + h / 2,
        w * 0.86
      );
    }
  } else if (layer.kind === 'image') {
    const img = layer.mediaUrl ? ensureImageLoaded(registry, layer.mediaUrl) : null;
    if (img) {
      drawVisualMediaWithEffects(
        ctx,
        registry,
        img,
        img.naturalWidth,
        img.naturalHeight,
        x,
        y,
        w,
        h,
        layer,
        scaleFactor
      );
    } else {
      ctx.fillStyle = '#161B26';
      ctx.fillRect(x, y, w, h);
    }
  } else if (layer.kind === 'video') {
    const video = ensureVideoElement(registry, layer);
    if (video && video.videoWidth > 0) {
      drawVisualMediaWithEffects(
        ctx,
        registry,
        video,
        video.videoWidth,
        video.videoHeight,
        x,
        y,
        w,
        h,
        layer,
        scaleFactor
      );
    } else {
      ctx.fillStyle = '#161B26';
      ctx.fillRect(x, y, w, h);
    }
  } else if (layer.kind === 'color_bars') {
    ctx.filter = 'none';
    drawColorBars(ctx, x, y, w, h, layer.title);
  } else if (layer.kind === 'text') {
    ctx.filter = 'none';
    const textStyle = layer.textStyle || 'card';
    const align = layer.textAlign || (textStyle === 'banner' || textStyle === 'quote' ? 'left' : 'center');
    const accent = layer.accentColor || '#2563EB';
    const textCol = layer.textColor || '#F8FAFC';
    const titleSize = (layer.fontSize || 38) * scaleFactor;
    const hasSub = Boolean(layer.subtitle && layer.subtitle.trim().length > 0);
    const pad = 20 * scaleFactor;
    const textX =
      align === 'left' ? x + pad : align === 'right' ? x + w - pad : x + w / 2;

    if (textStyle === 'minimal') {
      if (layer.bgColor && layer.bgColor !== 'transparent') {
        ctx.fillStyle = layer.bgColor;
        ctx.fillRect(x, y, w, h);
      }
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
      ctx.shadowBlur = 12 * scaleFactor;
      ctx.shadowOffsetY = 2 * scaleFactor;
      ctx.fillStyle = textCol;
      ctx.font = `800 ${Math.round(titleSize)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.title || 'Headline', textX, y + h * (hasSub ? 0.38 : 0.5), w - pad * 2);

      if (hasSub) {
        ctx.fillStyle = accent;
        ctx.font = `700 ${Math.round(Math.max(13, titleSize * 0.42))}px "DM Sans", sans-serif`;
        ctx.fillText(layer.subtitle || '', textX, y + h * 0.7, w - pad * 2);
      }
      ctx.restore();
    } else if (textStyle === 'banner') {
      ctx.fillStyle = layer.bgColor || 'rgba(11, 14, 20, 0.9)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, 6 * scaleFactor, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = Math.max(1, scaleFactor);
      ctx.strokeRect(x, y, w, h);

      const contentLeft = x + 18 * scaleFactor;
      let titleY = y + h * (hasSub ? 0.44 : 0.5);
      if (layer.badgeText) {
        ctx.font = `800 ${Math.round(Math.max(9.5, 11 * scaleFactor))}px "JetBrains Mono", monospace`;
        const bw = ctx.measureText(layer.badgeText).width + 14 * scaleFactor;
        const bh = Math.max(16 * scaleFactor, h * 0.22);
        ctx.fillStyle = accent;
        ctx.fillRect(contentLeft, y + h * 0.14, bw, bh);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(layer.badgeText, contentLeft + bw / 2, y + h * 0.14 + bh / 2, bw - 6 * scaleFactor);
        titleY = y + h * (hasSub ? 0.56 : 0.64);
      }

      ctx.fillStyle = textCol;
      ctx.font = `700 ${Math.round(Math.min(titleSize, h * 0.36))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.title || 'Broadcast Banner', textX, titleY, w - pad * 2);

      if (hasSub) {
        ctx.fillStyle = '#CBD5E1';
        ctx.font = `500 ${Math.round(Math.max(12, Math.min(titleSize * 0.44, h * 0.2)))}px "DM Sans", sans-serif`;
        ctx.fillText(layer.subtitle || '', textX, y + h * 0.8, w - pad * 2);
      }
    } else if (textStyle === 'quote') {
      ctx.fillStyle = layer.bgColor || 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, 5 * scaleFactor, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = Math.max(1, scaleFactor);
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(Math.max(28, 42 * scaleFactor))}px Georgia, serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('“', x + 18 * scaleFactor, y + 8 * scaleFactor);

      ctx.fillStyle = textCol;
      ctx.font = `600 ${Math.round(Math.min(titleSize * 0.72, h * 0.28))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(
        layer.title || 'Great audio is half the picture.',
        align === 'left' ? x + 46 * scaleFactor : textX,
        y + h * (hasSub ? 0.44 : 0.5),
        w - 64 * scaleFactor
      );

      if (hasSub) {
        ctx.fillStyle = '#94A3B8';
        ctx.font = `600 ${Math.round(Math.max(12, 14 * scaleFactor))}px "DM Sans", sans-serif`;
        ctx.fillText(
          layer.subtitle || '— Guest Speaker',
          align === 'left' ? x + 46 * scaleFactor : textX,
          y + h * 0.75,
          w - 64 * scaleFactor
        );
      }
    } else {
      ctx.fillStyle = layer.bgColor || 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, w, 3 * scaleFactor);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5 * scaleFactor;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = textCol;
      ctx.font = `700 ${Math.round(titleSize)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.title || 'Headline', textX, y + h * (hasSub ? 0.4 : 0.5), w - pad * 2);

      if (hasSub) {
        ctx.fillStyle = '#CBD5E1';
        ctx.font = `500 ${Math.round(Math.max(14, titleSize * 0.44))}px "DM Sans", sans-serif`;
        ctx.fillText(layer.subtitle || '', textX, y + h * 0.68, w - pad * 2);
      }
    }
  } else if (layer.kind === 'lower_third') {
    drawLowerThird(ctx, layer, x, y, w, h, scaleFactor, nowMs);
  } else if (layer.kind === 'clock') {
    ctx.filter = 'none';
    ctx.fillStyle = layer.bgColor || '#0F172A';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1 * scaleFactor;
    ctx.strokeRect(x, y, w, h);

    let timeText = '00:00';
    if (layer.clockMode === 'wall') {
      const d = new Date(nowMs);
      timeText = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } else if (layer.clockMode === 'countdown') {
      let startMs = layer.countdownStartedAtMs ?? registry.countdownStarts.get(layer.id);
      if (startMs === undefined) {
        startMs = nowMs;
        registry.countdownStarts.set(layer.id, startMs);
      }
      const elapsedCountdown = Math.max(0, (nowMs - startMs) / 1000);
      const remaining = Math.max(0, (layer.countdownSeconds ?? 300) - elapsedCountdown);
      timeText = formatClockSeconds(remaining);
    } else {
      timeText = formatClockSeconds(elapsedStreamSec);
    }

    const labelW = w * 0.42;
    ctx.fillStyle = layer.accentColor || '#E11D48';
    ctx.fillRect(x, y, labelW, h);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layer.title || 'ON AIR', x + labelW / 2, y + h / 2, labelW * 0.88);

    ctx.fillStyle = layer.textColor || '#F8FAFC';
    ctx.font = `600 ${Math.round(18 * scaleFactor)}px "JetBrains Mono", monospace`;
    ctx.fillText(timeText, x + labelW + (w - labelW) / 2, y + h / 2, (w - labelW) * 0.88);
  } else if (layer.kind === 'fx_square') {
    const sfx = layer.squareFx || {};
    const fxType = sfx.fxType || 'glow';
    const intensity = sfx.intensity ?? 60;
    const norm = Math.max(0, Math.min(1, intensity / 100));

    const sx = Math.max(0, Math.floor(x));
    const sy = Math.max(0, Math.floor(y));
    const sw = Math.max(1, Math.min(canvasW - sx, Math.ceil(w)));
    const sh = Math.max(1, Math.min(canvasH - sy, Math.ceil(h)));

    if (!registry.fxCanvas) {
      registry.fxCanvas = document.createElement('canvas');
    }
    const fxCanvas = registry.fxCanvas;
    if (fxCanvas.width !== sw || fxCanvas.height !== sh) {
      fxCanvas.width = sw;
      fxCanvas.height = sh;
    }
    const fxCtx = fxCanvas.getContext('2d');

    if (fxCtx && sw > 1 && sh > 1) {
      fxCtx.clearRect(0, 0, sw, sh);
      fxCtx.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);

      if (fxType === 'pixelate') {
        if (!registry.pixelCanvas) {
          registry.pixelCanvas = document.createElement('canvas');
        }
        const pCanvas = registry.pixelCanvas;
        const blocks = Math.max(6, Math.round(42 - norm * 32));
        const pw = Math.max(4, blocks);
        const ph = Math.max(4, Math.round((sh / sw) * blocks));
        pCanvas.width = pw;
        pCanvas.height = ph;
        const pCtx = pCanvas.getContext('2d');
        if (pCtx) {
          pCtx.imageSmoothingEnabled = true;
          pCtx.drawImage(fxCanvas, 0, 0, sw, sh, 0, 0, pw, ph);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(pCanvas, 0, 0, pw, ph, x, y, w, h);
          ctx.imageSmoothingEnabled = true;
        }
      } else if (fxType === 'zoom') {
        const zoomFactor = 1 + norm * 1.4;
        const zw = sw / zoomFactor;
        const zh = sh / zoomFactor;
        const zx = (sw - zw) / 2;
        const zy = (sh - zh) / 2;
        ctx.drawImage(fxCanvas, zx, zy, zw, zh, x, y, w, h);
      } else if (fxType === 'blur') {
        const blurPx = Math.max(1, norm * 22 * scaleFactor);
        ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
        ctx.drawImage(fxCanvas, 0, 0, sw, sh, x, y, w, h);
        ctx.filter = 'none';
      } else if (fxType === 'invert') {
        ctx.filter = `invert(${Math.round(norm * 100)}%)`;
        ctx.drawImage(fxCanvas, 0, 0, sw, sh, x, y, w, h);
        ctx.filter = 'none';
      } else if (fxType === 'mono') {
        ctx.filter = `grayscale(${Math.round(norm * 100)}%) contrast(${Math.round(100 + norm * 45)}%)`;
        ctx.drawImage(fxCanvas, 0, 0, sw, sh, x, y, w, h);
        ctx.filter = 'none';
      } else if (fxType === 'tint') {
        ctx.filter = `saturate(${(1 + norm * 0.4).toFixed(2)})`;
        ctx.drawImage(fxCanvas, 0, 0, sw, sh, x, y, w, h);
        ctx.filter = 'none';
        ctx.save();
        ctx.globalCompositeOperation = 'color';
        ctx.globalAlpha = Math.max(0.15, norm * 0.75);
        ctx.fillStyle = sfx.tintColor || '#2563EB';
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      } else if (fxType === 'custom') {
        const b = sfx.brightness ?? 100;
        const c = sfx.contrast ?? 100;
        const sat = sfx.saturation ?? 100;
        const hRot = sfx.hueRotate ?? 0;
        const bl = (sfx.blurPx ?? 0) * scaleFactor;
        ctx.filter = `brightness(${(b / 100).toFixed(2)}) contrast(${(c / 100).toFixed(2)}) saturate(${(sat / 100).toFixed(2)}) hue-rotate(${hRot}deg) blur(${bl.toFixed(1)}px)`;
        ctx.drawImage(fxCanvas, 0, 0, sw, sh, x, y, w, h);
        ctx.filter = 'none';
        if (norm > 0 && sfx.tintColor) {
          ctx.save();
          ctx.globalCompositeOperation = 'soft-light';
          ctx.globalAlpha = norm * 0.55;
          ctx.fillStyle = sfx.tintColor;
          ctx.fillRect(x, y, w, h);
          ctx.restore();
        }
      } else {
        // 'glow' default: subtle studio glow + crisp contrast boost
        ctx.filter = `brightness(${(1 + norm * 0.14).toFixed(2)}) contrast(${(1 + norm * 0.12).toFixed(2)}) saturate(${(1 + norm * 0.2).toFixed(2)})`;
        ctx.drawImage(fxCanvas, 0, 0, sw, sh, x, y, w, h);
        ctx.filter = `blur(${(8 * scaleFactor).toFixed(1)}px)`;
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = norm * 0.32;
        ctx.drawImage(fxCanvas, 0, 0, sw, sh, x, y, w, h);
        ctx.filter = 'none';
      }
    }
  } else if (layer.kind === 'camera_fx') {
    const fx = layer.effects || {};
    const zoom = fx.zoom ?? 1;
    const sx = Math.max(0, Math.floor(x));
    const sy = Math.max(0, Math.floor(y));
    const sw = Math.max(1, Math.min(canvasW - sx, Math.ceil(w)));
    const sh = Math.max(1, Math.min(canvasH - sy, Math.ceil(h)));

    if (!registry.fxCanvas) {
      registry.fxCanvas = document.createElement('canvas');
    }
    const fxCanvas = registry.fxCanvas;
    if (fxCanvas.width !== sw || fxCanvas.height !== sh) {
      fxCanvas.width = sw;
      fxCanvas.height = sh;
    }
    const fxCtx = fxCanvas.getContext('2d');

    if (fxCtx && sw > 1 && sh > 1) {
      fxCtx.clearRect(0, 0, sw, sh);
      fxCtx.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);

      const scaledFx = fx.blur ? { ...fx, blur: fx.blur * scaleFactor } : fx;
      const filterStr = getFilterString(layer.filter, scaledFx);
      ctx.filter = filterStr;
      drawCoverMedia(ctx, fxCanvas, sw, sh, x, y, w, h, zoom);
      ctx.filter = 'none';

      // Clarity / sharpness highlight pass
      if (fx.sharpness && fx.sharpness > 0) {
        ctx.save();
        ctx.filter = `${filterStr === 'none' ? '' : `${filterStr} `}contrast(${(1 + (fx.sharpness / 100) * 0.45).toFixed(2)})`;
        ctx.globalAlpha = Math.min(0.28, (fx.sharpness / 100) * 0.25);
        ctx.globalCompositeOperation = 'overlay';
        drawCoverMedia(ctx, fxCanvas, sw, sh, x, y, w, h, zoom);
        ctx.restore();
      }

      // Soft beauty glow pass
      if (fx.softGlow && fx.softGlow > 0) {
        ctx.save();
        const blurPx = Math.max(2, (fx.softGlow / 100) * 14 * scaleFactor);
        ctx.filter = `${filterStr === 'none' ? '' : `${filterStr} `}blur(${blurPx.toFixed(1)}px)`;
        ctx.globalAlpha = Math.min(0.45, (fx.softGlow / 100) * 0.42);
        ctx.globalCompositeOperation = 'screen';
        drawCoverMedia(ctx, fxCanvas, sw, sh, x, y, w, h, zoom);
        ctx.restore();
      }

      // Color temperature warmth/cool shift
      if (fx.warmth && fx.warmth !== 0) {
        ctx.save();
        ctx.filter = 'none';
        const intensity = Math.abs(fx.warmth) / 50;
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle =
          fx.warmth > 0
            ? `rgba(251, 146, 60, ${(intensity * 0.36).toFixed(2)})`
            : `rgba(56, 189, 248, ${(intensity * 0.36).toFixed(2)})`;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }

      // Vignette falloff
      if (fx.vignette && fx.vignette > 0) {
        ctx.save();
        ctx.filter = 'none';
        const cx = x + w / 2;
        const cy = y + h / 2;
        const innerR = Math.min(w, h) * 0.25;
        const outerR = Math.hypot(w / 2, h / 2);
        const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${((fx.vignette / 100) * 0.85).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
    }
  } else if (layer.kind === 'color_source') {
    ctx.filter = 'none';
    const startCol = layer.bgColor || '#1E3A8A';
    const endCol = layer.colorGradientEnd;
    if (endCol && endCol !== startCol) {
      const rad = ((layer.colorGradientAngle ?? 135) * Math.PI) / 180;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const halfSpan = (Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * h) / 2;
      const dx = Math.cos(rad) * halfSpan;
      const dy = Math.sin(rad) * halfSpan;
      const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      grad.addColorStop(0, startCol);
      grad.addColorStop(1, endCol);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = startCol;
    }
    ctx.fillRect(x, y, w, h);
  } else if (layer.kind === 'audio_visualizer') {
    ctx.filter = 'none';
    const bg = layer.bgColor || 'rgba(11, 14, 20, 0.78)';
    const accent = layer.accentColor || '#3B82F6';
    const style = layer.visualizerStyle || 'bars';

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = Math.max(1, scaleFactor);
    ctx.strokeRect(x, y, w, h);

    const spectrum = registry.getAudioSpectrum?.(layer.visualizerChannelId);
    const barCount = style === 'wave' ? 36 : 28;
    const padX = 14 * scaleFactor;
    const padY = 12 * scaleFactor;
    const innerW = Math.max(20, w - padX * 2);
    const innerH = Math.max(16, h - padY * 2);
    const baseY = y + h - padY;

    // Sample normalized energy levels (0..1) from real Web Audio FFT bins
    const levels: number[] = [];
    for (let i = 0; i < barCount; i++) {
      let val = 0;
      if (spectrum && spectrum.length > 0) {
        const binIdx = Math.min(spectrum.length - 1, Math.floor((i / barCount) * (spectrum.length * 0.68)));
        val = spectrum[binIdx] / 255;
      }
      levels.push(Math.max(0.04, Math.min(1, val)));
    }

    if (style === 'wave') {
      ctx.beginPath();
      const midY = y + h / 2;
      for (let i = 0; i < barCount; i++) {
        const px = x + padX + (i / (barCount - 1)) * innerW;
        const sign = i % 2 === 0 ? 1 : -1;
        const amp = levels[i] * (innerH * 0.44);
        const py = midY + sign * amp;
        if (i === 0) ctx.moveTo(px, py);
        else {
          const prevX = x + padX + ((i - 1) / (barCount - 1)) * innerW;
          const prevSign = (i - 1) % 2 === 0 ? 1 : -1;
          const prevPy = midY + prevSign * levels[i - 1] * (innerH * 0.44);
          ctx.quadraticCurveTo(prevX, prevPy, (prevX + px) / 2, (prevPy + py) / 2);
        }
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, 3 * scaleFactor);
      ctx.stroke();
    } else if (style === 'mirror') {
      const gap = Math.max(2 * scaleFactor, innerW * 0.012);
      const colW = Math.max(2, (innerW - gap * (barCount - 1)) / barCount);
      const centerY = y + h / 2;
      ctx.fillStyle = accent;
      for (let i = 0; i < barCount; i++) {
        const bh = Math.max(4 * scaleFactor, levels[i] * innerH * 0.92);
        const bx = x + padX + i * (colW + gap);
        ctx.fillRect(bx, centerY - bh / 2, colW, bh);
      }
    } else {
      const gap = Math.max(2 * scaleFactor, innerW * 0.012);
      const colW = Math.max(2, (innerW - gap * (barCount - 1)) / barCount);
      const grad = ctx.createLinearGradient(x, y + padY, x, baseY);
      grad.addColorStop(0, '#F43F5E');
      grad.addColorStop(0.45, accent);
      grad.addColorStop(1, '#38BDF8');

      for (let i = 0; i < barCount; i++) {
        const bh = Math.max(3 * scaleFactor, levels[i] * innerH);
        const bx = x + padX + i * (colW + gap);
        const by = baseY - bh;
        ctx.fillStyle = grad;
        ctx.fillRect(bx, by, colW, bh);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(bx, Math.max(y + padY, by - 2.5 * scaleFactor), colW, 2 * scaleFactor);
      }
    }

    if (layer.title) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.font = `600 ${Math.round(Math.max(9.5, 11 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(layer.title, x + 12 * scaleFactor, y + 8 * scaleFactor, w * 0.6);
    }
  } else if (layer.kind === 'scoreboard') {
    ctx.filter = 'none';
    const bg = layer.bgColor || '#0B1120';
    const homeCol = layer.accentColor || '#2563EB';
    const awayCol = layer.awayColor || '#E11D48';
    const homeName = layer.homeTeam || 'HOME';
    const awayName = layer.awayTeam || 'AWAY';
    const homeScore = layer.homeScore ?? 0;
    const awayScore = layer.awayScore ?? 0;
    const period = layer.matchPeriod || 'LIVE';

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    const periodW = Math.min(w * 0.22, Math.max(66 * scaleFactor, w * 0.18));
    const sideW = (w - periodW) / 2;
    const stripeW = Math.max(6 * scaleFactor, sideW * 0.05);
    const scoreW = Math.max(36 * scaleFactor, sideW * 0.28);

    // Home team color bar + name + score
    ctx.fillStyle = homeCol;
    ctx.fillRect(x, y, stripeW, h);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + sideW - scoreW, y, scoreW, h);

    ctx.fillStyle = layer.textColor || '#F8FAFC';
    ctx.font = `700 ${Math.round(Math.max(12, 16 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(homeName, x + stripeW + 10 * scaleFactor, y + h / 2, Math.max(20, sideW - scoreW - stripeW - 16 * scaleFactor));

    ctx.font = `800 ${Math.round(Math.max(16, 24 * scaleFactor))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(String(homeScore), x + sideW - scoreW / 2, y + h / 2, scoreW - 6 * scaleFactor);

    // Center Period / Match Clock block
    const midX = x + sideW;
    ctx.fillStyle = '#182235';
    ctx.fillRect(midX, y, periodW, h);
    ctx.fillStyle = '#94A3B8';
    ctx.font = `700 ${Math.round(Math.max(10, 12.5 * scaleFactor))}px "JetBrains Mono", monospace`;
    ctx.fillText(period, midX + periodW / 2, y + h / 2, periodW - 10 * scaleFactor);

    // Away team score + name + color bar
    const awayX = midX + periodW;
    ctx.fillStyle = awayCol;
    ctx.fillRect(x + w - stripeW, y, stripeW, h);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(awayX, y, scoreW, h);

    ctx.fillStyle = layer.textColor || '#F8FAFC';
    ctx.font = `800 ${Math.round(Math.max(16, 24 * scaleFactor))}px "JetBrains Mono", monospace`;
    ctx.fillText(String(awayScore), awayX + scoreW / 2, y + h / 2, scoreW - 6 * scaleFactor);

    ctx.font = `700 ${Math.round(Math.max(12, 16 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(
      awayName,
      x + w - stripeW - 10 * scaleFactor,
      y + h / 2,
      Math.max(20, sideW - scoreW - stripeW - 16 * scaleFactor)
    );

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = Math.max(1, scaleFactor);
    ctx.strokeRect(x, y, w, h);
  } else if (layer.kind === 'alert_banner') {
    ctx.filter = 'none';
    const bg = layer.bgColor || 'rgba(15, 23, 42, 0.92)';
    const accent = layer.accentColor || '#2563EB';
    const textCol = layer.textColor || '#F8FAFC';
    const triggeredAgo = layer.alertTriggeredAtMs ? nowMs - layer.alertTriggeredAtMs : Infinity;
    const isAnimatingAlert = triggeredAgo >= 0 && triggeredAgo < 4500;

    if (isAnimatingAlert) {
      const pulse = 0.65 + 0.35 * Math.sin(nowMs / 120);
      ctx.save();
      ctx.fillStyle = accent;
      ctx.globalAlpha *= 0.24 * pulse;
      ctx.fillRect(x - 6 * scaleFactor, y - 6 * scaleFactor, w + 12 * scaleFactor, h + 12 * scaleFactor);
      ctx.restore();
    }

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    const topStripeH = Math.max(3, 3.5 * scaleFactor);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, w, topStripeH);

    const tagMap: Record<string, string> = {
      follower: 'NEW FOLLOWER',
      subscriber: 'NEW SUBSCRIBER',
      donation: 'STREAM TIP',
      goal: 'LIVE GOAL',
    };
    const tagLabel = isAnimatingAlert
      ? tagMap[layer.alertType || 'subscriber'] || 'LIVE ALERT'
      : layer.badgeText || tagMap[layer.alertType || 'goal'] || 'STREAM GOAL';

    const pad = 16 * scaleFactor;
    ctx.font = `800 ${Math.round(Math.max(10, 11.5 * scaleFactor))}px "JetBrains Mono", monospace`;
    const tagW = ctx.measureText(tagLabel).width + 16 * scaleFactor;
    const tagH = Math.max(16 * scaleFactor, h * 0.24);
    ctx.fillStyle = accent;
    ctx.fillRect(x + pad, y + h * 0.14, tagW, tagH);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagLabel, x + pad + tagW / 2, y + h * 0.14 + tagH / 2, tagW - 6 * scaleFactor);

    ctx.textAlign = 'left';
    ctx.fillStyle = textCol;
    ctx.font = `700 ${Math.round(Math.max(13, 19 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      layer.title || 'Alex Rivera just joined the stream!',
      x + pad,
      y + h * 0.52,
      w - pad * 2
    );

    const cur = layer.goalCurrent ?? 42;
    const tgt = Math.max(1, layer.goalTarget ?? 100);
    const pct = Math.max(0, Math.min(1, cur / tgt));

    const barX = x + pad;
    const barW = Math.max(20, w - pad * 2);
    const barY = y + h * 0.74;
    const barH = Math.max(7 * scaleFactor, h * 0.1);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = accent;
    ctx.fillRect(barX, barY, barW * pct, barH);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `600 ${Math.round(Math.max(10, 11.5 * scaleFactor))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(`${cur} / ${tgt} (${Math.round(pct * 100)}%)`, x + w - pad, y + h * 0.14 + tagH / 2);

    ctx.strokeStyle = isAnimatingAlert ? accent : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = isAnimatingAlert ? Math.max(2, 2.5 * scaleFactor) : Math.max(1, scaleFactor);
    ctx.strokeRect(x, y, w, h);
  } else if (layer.kind === 'slideshow') {
    const slides =
      layer.slideUrls && layer.slideUrls.length > 0
        ? layer.slideUrls
        : [
            '/src/assets/images/scene_desk_backdrop_1797402699794.jpg',
            '/src/assets/images/scene_starting_soon_1797402698456.jpg',
            '/src/assets/images/host_camera_sample_1797402699670.jpg',
          ];
    const intervalMs = Math.max(1500, (layer.slideIntervalSec ?? 4) * 1000);
    const totalCycle = intervalMs * slides.length;
    const cyclePos = nowMs % totalCycle;
    const currentIdx = Math.floor(cyclePos / intervalMs) % slides.length;
    const nextIdx = (currentIdx + 1) % slides.length;
    const slideElapsed = cyclePos % intervalMs;
    const fadeWindow = Math.min(700, intervalMs * 0.25);
    const fadeProgress =
      slides.length > 1 && slideElapsed > intervalMs - fadeWindow
        ? (slideElapsed - (intervalMs - fadeWindow)) / fadeWindow
        : 0;

    const currentImg = ensureImageLoaded(registry, slides[currentIdx]);
    if (currentImg) {
      drawVisualMediaWithEffects(
        ctx,
        registry,
        currentImg,
        currentImg.naturalWidth,
        currentImg.naturalHeight,
        x,
        y,
        w,
        h,
        layer,
        scaleFactor
      );
    } else {
      ctx.fillStyle = '#131720';
      ctx.fillRect(x, y, w, h);
    }

    if (fadeProgress > 0 && nextIdx !== currentIdx) {
      const nextImg = ensureImageLoaded(registry, slides[nextIdx]);
      if (nextImg) {
        ctx.save();
        ctx.globalAlpha *= fadeProgress;
        drawVisualMediaWithEffects(
          ctx,
          registry,
          nextImg,
          nextImg.naturalWidth,
          nextImg.naturalHeight,
          x,
          y,
          w,
          h,
          layer,
          scaleFactor
        );
        ctx.restore();
      }
    }
  } else if (layer.kind === 'playlist') {
    const items =
      layer.playlistItems && layer.playlistItems.length > 0
        ? layer.playlistItems
        : DEFAULT_PLAYLIST_ITEMS;

    let state = registry.playlistStates.get(layer.id);
    if (!state) {
      state = {
        index: Math.max(0, Math.min(items.length - 1, layer.playlistIndex ?? 0)),
        startedAtMs: nowMs,
        triggerMs: layer.playlistAdvanceTriggerMs,
      };
      registry.playlistStates.set(layer.id, state);
    }

    if (
      layer.playlistAdvanceTriggerMs !== undefined &&
      layer.playlistAdvanceTriggerMs !== state.triggerMs
    ) {
      state.index = Math.max(0, Math.min(items.length - 1, layer.playlistIndex ?? 0));
      state.startedAtMs = nowMs;
      state.triggerMs = layer.playlistAdvanceTriggerMs;
    }

    if (state.index >= items.length) {
      state.index = 0;
      state.startedAtMs = nowMs;
    }

    const activeItem = items[state.index];
    const loopPlaylist = layer.playlistLoop ?? true;
    const isPaused = Boolean(layer.playlistPaused);
    let itemProgress = 0;

    if (activeItem.kind === 'video') {
      if (!state.video || state.videoUrl !== activeItem.url) {
        if (state.video) {
          state.video.pause();
          state.video.removeAttribute('src');
        }
        const vid = document.createElement('video');
        vid.src = activeItem.url;
        vid.loop = items.length === 1 && loopPlaylist;
        vid.muted = !registry.onVideoCreated;
        vid.playsInline = true;
        vid.setAttribute('playsinline', 'true');
        vid.setAttribute('webkit-playsinline', 'true');
        vid.crossOrigin = 'anonymous';
        state.video = vid;
        state.videoUrl = activeItem.url;
        registry.videos.set(layer.id, vid);
        registry.onVideoCreated?.(layer.id, vid);
        if (!isPaused) {
          vid.play().catch(() => {});
        }
      }

      const vid = state.video;
      vid.loop = items.length === 1 && loopPlaylist;
      if (isPaused && !vid.paused) {
        vid.pause();
      } else if (!isPaused && vid.paused && !vid.ended) {
        vid.play().catch(() => {});
      }

      if (vid.ended && items.length > 1) {
        if (state.index + 1 < items.length || loopPlaylist) {
          state.index = (state.index + 1) % items.length;
          state.startedAtMs = nowMs;
        }
      }

      if (vid.readyState >= 2 && vid.videoWidth > 0) {
        drawVisualMediaWithEffects(
          ctx,
          registry,
          vid,
          vid.videoWidth,
          vid.videoHeight,
          x,
          y,
          w,
          h,
          layer,
          scaleFactor
        );
      } else {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x, y, w, h);
      }

      if (vid.duration && isFinite(vid.duration) && vid.duration > 0) {
        itemProgress = Math.max(0, Math.min(1, vid.currentTime / vid.duration));
      }
    } else {
      if (state.video && !state.video.paused) {
        state.video.pause();
      }
      const durationMs = Math.max(
        1500,
        (activeItem.durationSec ?? layer.playlistIntervalSec ?? 5) * 1000
      );
      const elapsedMs = Math.max(0, nowMs - state.startedAtMs);
      itemProgress = Math.max(0, Math.min(1, elapsedMs / durationMs));

      if (!isPaused && elapsedMs >= durationMs) {
        if (state.index + 1 < items.length || loopPlaylist) {
          state.index = (state.index + 1) % items.length;
          state.startedAtMs = nowMs;
          itemProgress = 0;
        }
      }

      const img = ensureImageLoaded(registry, activeItem.url);
      if (img) {
        drawVisualMediaWithEffects(
          ctx,
          registry,
          img,
          img.naturalWidth,
          img.naturalHeight,
          x,
          y,
          w,
          h,
          layer,
          scaleFactor
        );
      } else {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x, y, w, h);
      }
    }

    if (layer.playlistShowBar ?? true) {
      ctx.filter = 'none';
      const barH = Math.max(24 * scaleFactor, Math.min(34 * scaleFactor, h * 0.14));
      const barY = y + h - barH;
      const accent = layer.accentColor || '#2563EB';
      ctx.fillStyle = 'rgba(7, 9, 13, 0.84)';
      ctx.fillRect(x, barY, w, barH);

      const badgeText = isPaused ? 'PAUSED' : 'PLAYLIST';
      const badgeW = Math.min(w * 0.3, 76 * scaleFactor);
      ctx.fillStyle = isPaused ? '#D97706' : accent;
      ctx.fillRect(x, barY, badgeW, barH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(Math.max(9, 10.5 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, x + badgeW / 2, barY + barH / 2, badgeW - 6 * scaleFactor);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = `600 ${Math.round(Math.max(10.5, 12 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(
        `${state.index + 1}/${items.length} · ${activeItem.name}`,
        x + badgeW + 10 * scaleFactor,
        barY + barH / 2,
        Math.max(20, w - badgeW - 18 * scaleFactor)
      );

      // Thin progress bar along top edge of ticker
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, barY, w, Math.max(2, 2.5 * scaleFactor));
      ctx.fillStyle = accent;
      ctx.fillRect(x, barY, w * itemProgress, Math.max(2, 2.5 * scaleFactor));
    }
  } else if (layer.kind === 'web_overlay') {
    ctx.filter = 'none';
    const layout = layer.webLayout || 'card';
    const bg = layer.bgColor || 'rgba(11, 14, 20, 0.92)';
    const accent = layer.accentColor || '#2563EB';
    const textCol = layer.textColor || '#F8FAFC';
    const showQr = layer.webShowQr ?? true;
    const { host, full } = formatDisplayDomain(layer.webUrl);
    const qrImg = showQr ? ensureQrImage(registry, full) : null;

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    if (layout === 'qr_box') {
      const headerH = Math.max(24 * scaleFactor, Math.min(34 * scaleFactor, h * 0.17));
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, w, headerH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(Math.max(10, 12 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.title || 'SCAN TO VISIT', x + w / 2, y + headerH / 2, w - 16 * scaleFactor);

      const footerH = Math.max(22 * scaleFactor, h * 0.16);
      const qrBoxSize = Math.max(36, Math.min(w - 24 * scaleFactor, h - headerH - footerH - 16 * scaleFactor));
      const qrX = x + (w - qrBoxSize) / 2;
      const qrY = y + headerH + (h - headerH - footerH - qrBoxSize) / 2;

      ctx.fillStyle = '#FFFFFF';
      drawRoundedRectPath(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 6 * scaleFactor);
      ctx.fill();
      if (qrImg) {
        ctx.drawImage(qrImg, qrX + 4 * scaleFactor, qrY + 4 * scaleFactor, qrBoxSize - 8 * scaleFactor, qrBoxSize - 8 * scaleFactor);
      }

      ctx.fillStyle = textCol;
      ctx.font = `600 ${Math.round(Math.max(10, 11.5 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(host, x + w / 2, y + h - footerH / 2, w - 16 * scaleFactor);
    } else if (layout === 'banner') {
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, 5 * scaleFactor, h);

      const qrSize = showQr ? Math.max(28, h - 14 * scaleFactor) : 0;
      const rightPad = showQr ? qrSize + 18 * scaleFactor : 16 * scaleFactor;
      const textLeft = x + 16 * scaleFactor;
      const textMaxW = Math.max(40, w - (textLeft - x) - rightPad);

      // URL pill tag
      ctx.font = `700 ${Math.round(Math.max(9.5, 11 * scaleFactor))}px "JetBrains Mono", monospace`;
      const urlW = Math.min(textMaxW, ctx.measureText(host).width + 16 * scaleFactor);
      const urlH = Math.max(16 * scaleFactor, h * 0.24);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
      drawRoundedRectPath(ctx, textLeft, y + h * 0.14, urlW, urlH, 4 * scaleFactor);
      ctx.fill();
      ctx.fillStyle = '#93C5FD';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(host, textLeft + 8 * scaleFactor, y + h * 0.14 + urlH / 2, urlW - 14 * scaleFactor);

      ctx.fillStyle = textCol;
      ctx.font = `700 ${Math.round(Math.max(13, 18 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(layer.title || 'Check Out Our Live Page', textLeft, y + h * 0.54, textMaxW);

      if (layer.subtitle) {
        ctx.fillStyle = '#94A3B8';
        ctx.font = `500 ${Math.round(Math.max(10.5, 12.5 * scaleFactor))}px "DM Sans", sans-serif`;
        ctx.fillText(layer.subtitle, textLeft, y + h * 0.8, textMaxW);
      }

      if (showQr) {
        const qrX = x + w - qrSize - 8 * scaleFactor;
        const qrY = y + (h - qrSize) / 2;
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRectPath(ctx, qrX, qrY, qrSize, qrSize, 4 * scaleFactor);
        ctx.fill();
        if (qrImg) {
          ctx.drawImage(qrImg, qrX + 2 * scaleFactor, qrY + 2 * scaleFactor, qrSize - 4 * scaleFactor, qrSize - 4 * scaleFactor);
        }
      }
    } else {
      // 'card' modern browser window web overlay
      const topBarH = Math.max(24 * scaleFactor, Math.min(34 * scaleFactor, h * 0.2));
      ctx.fillStyle = '#182030';
      ctx.fillRect(x, y, w, topBarH);

      // Browser dots
      const dotY = y + topBarH / 2;
      const dotColors = ['#F43F5E', '#F59E0B', '#10B981'];
      dotColors.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x + (14 + i * 11) * scaleFactor, dotY, 3.2 * scaleFactor, 0, Math.PI * 2);
        ctx.fill();
      });

      // Address bar pill
      const addrX = x + 52 * scaleFactor;
      const addrW = Math.max(40, w - 114 * scaleFactor);
      const addrH = topBarH * 0.64;
      ctx.fillStyle = '#0B0E14';
      drawRoundedRectPath(ctx, addrX, y + (topBarH - addrH) / 2, addrW, addrH, 4 * scaleFactor);
      ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${Math.round(Math.max(9.5, 11 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(host, addrX + 8 * scaleFactor, dotY, addrW - 16 * scaleFactor);

      // Live Web badge
      ctx.fillStyle = accent;
      drawRoundedRectPath(ctx, x + w - 54 * scaleFactor, y + (topBarH - addrH) / 2, 44 * scaleFactor, addrH, 4 * scaleFactor);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(Math.max(8.5, 9.5 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('WEB', x + w - 32 * scaleFactor, dotY);

      const bodyY = y + topBarH;
      const bodyH = Math.max(20, h - topBarH);
      const qrSize = showQr ? Math.max(40, Math.min(bodyH - 22 * scaleFactor, w * 0.28)) : 0;
      const pad = 16 * scaleFactor;
      const textMaxW = Math.max(40, w - pad * 2 - (showQr ? qrSize + 14 * scaleFactor : 0));

      ctx.fillStyle = accent;
      ctx.fillRect(x, bodyY, 4 * scaleFactor, bodyH);

      ctx.textAlign = 'left';
      ctx.fillStyle = textCol;
      ctx.font = `700 ${Math.round(Math.max(14, 20 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(layer.title || 'Featured Website', x + pad, bodyY + bodyH * 0.34, textMaxW);

      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 ${Math.round(Math.max(11, 13.5 * scaleFactor))}px "DM Sans", sans-serif`;
      ctx.fillText(
        layer.subtitle || `Visit ${host} for live updates & resources`,
        x + pad,
        bodyY + bodyH * 0.62,
        textMaxW
      );

      // Subtle action tag
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(Math.max(10, 11.5 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.fillText(layer.badgeText || 'OPEN LINK →', x + pad, bodyY + bodyH * 0.84, textMaxW);

      if (showQr) {
        const qrX = x + w - qrSize - pad;
        const qrY = bodyY + (bodyH - qrSize) / 2;
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRectPath(ctx, qrX, qrY, qrSize, qrSize, 6 * scaleFactor);
        ctx.fill();
        if (qrImg) {
          ctx.drawImage(qrImg, qrX + 4 * scaleFactor, qrY + 4 * scaleFactor, qrSize - 8 * scaleFactor, qrSize - 8 * scaleFactor);
        }
      }
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = Math.max(1, scaleFactor);
    ctx.strokeRect(x, y, w, h);
  } else if (layer.kind === 'browser_widget') {
    ctx.filter = 'none';
    const mode = layer.widgetMode || 'chat';
    const bg = layer.bgColor || 'rgba(11, 14, 20, 0.86)';
    const accent = layer.accentColor || '#2563EB';
    const textCol = layer.textColor || '#F8FAFC';
    const liveFeed =
      layer.syncLiveComments && registry.liveEngagement?.comments?.length
        ? registry.liveEngagement.comments.map((c) => `${c.author}: ${c.text}`)
        : null;
    const lines =
      liveFeed ||
      (layer.widgetLines && layer.widgetLines.length > 0
        ? layer.widgetLines
        : [
            '@alex_stream: Audio & camera look razor sharp!',
            '@maya_live: Greetings from London, tuning in live',
            '@dev_studio: Loving the multi-stream scene transitions',
          ]);

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    if (mode === 'ticker') {
      const badgeW = Math.min(w * 0.28, 120 * scaleFactor);
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, badgeW, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(Math.max(10.5, 13 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.title || 'LIVE CHAT', x + badgeW / 2, y + h / 2, badgeW - 12 * scaleFactor);

      ctx.fillStyle = textCol;
      ctx.font = `600 ${Math.round(Math.max(12, 15 * scaleFactor))}px "DM Sans", sans-serif`;
      drawScrollingOrFittedText(
        ctx,
        lines.join('   •   '),
        x + badgeW + 14 * scaleFactor,
        y,
        w - badgeW - 24 * scaleFactor,
        h,
        nowMs,
        true
      );
    } else if (mode === 'callout') {
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, 5 * scaleFactor, h);
      const pad = 16 * scaleFactor;
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(Math.max(10, 12 * scaleFactor))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.title || 'PINNED COMMENT', x + pad, y + h * 0.26, w - pad * 2);

      ctx.fillStyle = textCol;
      ctx.font = `600 ${Math.round(Math.max(13, 18 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(lines[lines.length - 1] || lines[0] || '', x + pad, y + h * 0.62, w - pad * 2);
    } else {
      // 'chat' OBS Chat Box overlay
      const headerH = Math.max(26 * scaleFactor, Math.min(36 * scaleFactor, h * 0.18));
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, w, headerH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(Math.max(11, 13 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const headerText = layer.syncLiveComments
        ? `${layer.title || 'Live Comments'} (${registry.liveEngagement?.commentsCount ?? lines.length})`
        : layer.title || 'Live Stream Chat';
      ctx.fillText(headerText, x + 12 * scaleFactor, y + headerH / 2, w - 24 * scaleFactor);

      const bodyH = Math.max(20, h - headerH - 12 * scaleFactor);
      const visibleLines = lines.slice(-5);
      const rowH = bodyH / Math.max(1, visibleLines.length);
      const handleColors = ['#60A5FA', '#34D399', '#F472B6', '#FBBF24', '#A78BFA'];

      visibleLines.forEach((rawLine, idx) => {
        const ry = y + headerH + 8 * scaleFactor + idx * rowH + rowH / 2;
        const colonIdx = rawLine.indexOf(':');
        ctx.font = `600 ${Math.round(Math.max(11, 13.5 * scaleFactor))}px "DM Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        if (colonIdx > 0 && colonIdx < 24) {
          const handle = rawLine.slice(0, colonIdx + 1);
          const msg = rawLine.slice(colonIdx + 1);
          ctx.fillStyle = handleColors[idx % handleColors.length];
          ctx.fillText(handle, x + 12 * scaleFactor, ry, w * 0.38);
          const hw = Math.min(w * 0.38, ctx.measureText(handle).width);
          ctx.fillStyle = textCol;
          ctx.fillText(msg, x + 16 * scaleFactor + hw, ry, Math.max(20, w - hw - 28 * scaleFactor));
        } else {
          ctx.fillStyle = textCol;
          ctx.fillText(rawLine, x + 12 * scaleFactor, ry, w - 24 * scaleFactor);
        }
      });
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = Math.max(1, scaleFactor);
    ctx.strokeRect(x, y, w, h);
  } else if (layer.kind === 'likes_views') {
    ctx.filter = 'none';
    const style = layer.statsStyle || 'bar';
    const bg = layer.bgColor || 'rgba(11, 14, 20, 0.86)';
    const accent = layer.accentColor || '#E11D48';
    const textCol = layer.textColor || '#F8FAFC';
    const syncLive = layer.syncLiveStats ?? true;
    const live = registry.liveEngagement;
    const viewsVal = syncLive
      ? (layer.baseViews ?? 0) + (live?.totalViews ?? 0)
      : (layer.baseViews ?? 0);
    const likesVal = syncLive
      ? (layer.baseLikes ?? 0) + (live?.likesCount ?? 0)
      : (layer.baseLikes ?? 0);
    const commentsVal = live?.commentsCount ?? 0;
    const showComments = layer.showCommentsCount ?? true;
    const showHearts = layer.showFloatingHearts ?? true;

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = Math.max(1, scaleFactor);
    ctx.strokeRect(x, y, w, h);

    if (style === 'vertical') {
      const items: { label: string; value: string; kind: 'eye' | 'heart' | 'dot'; col: string }[] = [
        { label: 'VIEWS', value: formatCompactCount(viewsVal), kind: 'eye', col: '#38BDF8' },
        { label: 'LIKES', value: formatCompactCount(likesVal), kind: 'heart', col: accent },
      ];
      if (showComments) {
        items.push({ label: 'CHAT', value: formatCompactCount(commentsVal), kind: 'dot', col: '#34D399' });
      }
      const rowH = h / items.length;
      items.forEach((item, i) => {
        const cy = y + i * rowH + rowH / 2;
        const iconX = x + 20 * scaleFactor;
        if (item.kind === 'eye') {
          drawCanvasEye(ctx, iconX, cy, 14 * scaleFactor, item.col);
        } else if (item.kind === 'heart') {
          drawCanvasHeart(ctx, iconX, cy, 14 * scaleFactor, item.col);
        } else {
          ctx.fillStyle = item.col;
          ctx.fillRect(iconX - 4 * scaleFactor, cy - 4 * scaleFactor, 8 * scaleFactor, 8 * scaleFactor);
        }
        ctx.fillStyle = textCol;
        ctx.font = `700 ${Math.round(Math.max(13, 18 * scaleFactor))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.value, iconX + 16 * scaleFactor, cy, w * 0.42);

        ctx.fillStyle = '#94A3B8';
        ctx.font = `600 ${Math.round(Math.max(9.5, 11 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(item.label, x + w - 14 * scaleFactor, cy, w * 0.35);

        if (i < items.length - 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(x + 10 * scaleFactor, y + (i + 1) * rowH, w - 20 * scaleFactor, 1);
        }
      });
    } else if (style === 'card') {
      const headerH = Math.max(22 * scaleFactor, h * 0.32);
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, w, headerH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(Math.max(10, 12 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.title || 'LIVE ENGAGEMENT', x + 12 * scaleFactor, y + headerH / 2, w - 24 * scaleFactor);

      const bodyY = y + headerH;
      const bodyH = h - headerH;
      const cols = showComments ? 3 : 2;
      const colW = w / cols;

      const drawStatCell = (idx: number, value: string, sub: string, kind: 'eye' | 'heart' | 'chat', col: string) => {
        const cx = x + idx * colW + colW / 2;
        const iconY = bodyY + bodyH * 0.36;
        if (kind === 'eye') drawCanvasEye(ctx, cx - 22 * scaleFactor, iconY, 13 * scaleFactor, col);
        else if (kind === 'heart') drawCanvasHeart(ctx, cx - 22 * scaleFactor, iconY, 13 * scaleFactor, col);
        else {
          ctx.fillStyle = col;
          ctx.fillRect(cx - 26 * scaleFactor, iconY - 4 * scaleFactor, 8 * scaleFactor, 8 * scaleFactor);
        }
        ctx.fillStyle = textCol;
        ctx.font = `800 ${Math.round(Math.max(13, 18 * scaleFactor))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(value, cx - 8 * scaleFactor, iconY, colW * 0.56);

        ctx.fillStyle = '#94A3B8';
        ctx.font = `600 ${Math.round(Math.max(9.5, 11 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(sub, cx, bodyY + bodyH * 0.74, colW * 0.84);
      };

      drawStatCell(0, formatCompactCount(viewsVal), 'VIEWS', 'eye', '#38BDF8');
      drawStatCell(1, formatCompactCount(likesVal), 'LIKES', 'heart', accent);
      if (showComments) {
        drawStatCell(2, formatCompactCount(commentsVal), 'COMMENTS', 'chat', '#34D399');
      }
    } else {
      // 'bar' compact horizontal HUD
      const cols = showComments ? 3 : 2;
      const colW = w / cols;
      const cy = y + h / 2;

      const drawBarCol = (idx: number, val: string, label: string, kind: 'eye' | 'heart' | 'chat', col: string) => {
        const startX = x + idx * colW + 14 * scaleFactor;
        if (kind === 'eye') drawCanvasEye(ctx, startX + 7 * scaleFactor, cy, 13 * scaleFactor, col);
        else if (kind === 'heart') drawCanvasHeart(ctx, startX + 7 * scaleFactor, cy, 13 * scaleFactor, col);
        else {
          ctx.fillStyle = col;
          ctx.fillRect(startX + 3 * scaleFactor, cy - 4 * scaleFactor, 8 * scaleFactor, 8 * scaleFactor);
        }

        ctx.fillStyle = textCol;
        ctx.font = `700 ${Math.round(Math.max(12, 16 * scaleFactor))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(val, startX + 20 * scaleFactor, cy, colW * 0.44);

        ctx.fillStyle = '#94A3B8';
        ctx.font = `600 ${Math.round(Math.max(9.5, 10.5 * scaleFactor))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(label, x + (idx + 1) * colW - 12 * scaleFactor, cy, colW * 0.36);

        if (idx > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x + idx * colW, y + h * 0.22, 1, h * 0.56);
        }
      };

      drawBarCol(0, formatCompactCount(viewsVal), 'VIEWS', 'eye', '#38BDF8');
      drawBarCol(1, formatCompactCount(likesVal), 'LIKES', 'heart', accent);
      if (showComments) {
        drawBarCol(2, formatCompactCount(commentsVal), 'CHAT', 'chat', '#34D399');
      }
    }

    // Real-time floating heart burst when a like arrives
    if (showHearts && live?.lastLikeAtMs) {
      const elapsed = nowMs - live.lastLikeAtMs;
      if (elapsed >= 0 && elapsed < 2200) {
        const progress = elapsed / 2200;
        const burstColors = [accent, '#FB7185', '#F43F5E'];
        for (let i = 0; i < 3; i++) {
          const localP = Math.max(0, Math.min(1, progress - i * 0.12));
          if (localP <= 0) continue;
          const hx = x + w * (0.65 + i * 0.1) + Math.sin(localP * 6 + i) * 10 * scaleFactor;
          const hy = y - localP * 54 * scaleFactor;
          ctx.save();
          ctx.globalAlpha *= 1 - localP;
          drawCanvasHeart(ctx, hx, hy, (14 - i * 2) * scaleFactor, burstColors[i % burstColors.length]);
          ctx.restore();
        }
      }
    }
  }

  ctx.restore();

  const effectiveBorderW =
    layer.kind === 'fx_square'
      ? (layer.squareFx?.borderWidth ?? 2)
      : (layer.effects?.borderWidth ?? 0);
  const effectiveBorderColor =
    layer.kind === 'fx_square'
      ? (layer.squareFx?.borderColor || '#3B82F6')
      : (layer.effects?.borderColor || '#FFFFFF');

  if (effectiveBorderW > 0) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    const drewPath = defineLayerMaskPath(ctx, x, y, w, h, radius, maskShape);
    if (!drewPath) {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
    }
    ctx.strokeStyle = effectiveBorderColor;
    ctx.lineWidth = effectiveBorderW * scaleFactor;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawSelectionAndGuides(
  ctx: CanvasRenderingContext2D,
  scene: Scene | undefined,
  width: number,
  height: number,
  options?: {
    selectedLayerId?: string | null;
    showSafeGuides?: boolean;
  }
) {
  if (options?.showSafeGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    // Action safe (90%)
    ctx.strokeRect(width * 0.05, height * 0.05, width * 0.9, height * 0.9);
    // Center crosshair
    ctx.beginPath();
    ctx.moveTo(width / 2 - 14, height / 2);
    ctx.lineTo(width / 2 + 14, height / 2);
    ctx.moveTo(width / 2, height / 2 - 14);
    ctx.lineTo(width / 2, height / 2 + 14);
    ctx.stroke();
    ctx.restore();
  }

  if (options?.selectedLayerId && scene) {
    const selected = scene.layers.find((l) => l.id === options.selectedLayerId);
    if (selected) {
      const sx = selected.x * width;
      const sy = selected.y * height;
      const sw = selected.width * width;
      const sh = selected.height * height;

      ctx.save();
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = Math.max(2, Math.min(width, height) / 360);
      ctx.strokeRect(sx, sy, sw, sh);

      const handleSize = Math.max(10, Math.min(width, height) / 72);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#2563EB';
      const corners = [
        [sx, sy],
        [sx + sw, sy],
        [sx, sy + sh],
        [sx + sw, sy + sh],
      ];
      for (const [cx, cy] of corners) {
        ctx.fillRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
        ctx.strokeRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
      }
      ctx.restore();
    }
  }
}

export function renderSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  scene: Scene | undefined,
  width: number,
  height: number,
  registry: MediaRegistry,
  elapsedStreamSec: number,
  nowMs: number,
  options?: {
    selectedLayerId?: string | null;
    showSafeGuides?: boolean;
  }
) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#090C12';
  ctx.fillRect(0, 0, width, height);

  if (scene) {
    for (const layer of scene.layers) {
      drawLayer(ctx, layer, width, height, registry, elapsedStreamSec, nowMs);
    }
  }

  if (options?.showSafeGuides || options?.selectedLayerId) {
    drawSelectionAndGuides(ctx, scene, width, height, options);
  }
}

export function renderProgramWithTransition(
  ctx: CanvasRenderingContext2D,
  activeScene: Scene | undefined,
  outgoingScene: Scene | undefined,
  transitionType: 'cut' | 'fade' | 'slide',
  transitionProgress: number, // 0..1, 1 means finished
  width: number,
  height: number,
  registry: MediaRegistry,
  elapsedStreamSec: number,
  nowMs: number,
  scratchCanvas: HTMLCanvasElement
) {
  if (!outgoingScene || transitionProgress >= 1 || transitionType === 'cut') {
    renderSceneToCanvas(ctx, activeScene, width, height, registry, elapsedStreamSec, nowMs);
    return;
  }

  if (scratchCanvas.width !== width || scratchCanvas.height !== height) {
    scratchCanvas.width = width;
    scratchCanvas.height = height;
  }
  const sCtx = scratchCanvas.getContext('2d');
  if (!sCtx) {
    renderSceneToCanvas(ctx, activeScene, width, height, registry, elapsedStreamSec, nowMs);
    return;
  }

  // Draw outgoing scene to main ctx
  renderSceneToCanvas(ctx, outgoingScene, width, height, registry, elapsedStreamSec, nowMs);
  // Draw incoming scene to scratchCanvas
  renderSceneToCanvas(sCtx, activeScene, width, height, registry, elapsedStreamSec, nowMs);

  ctx.save();
  if (transitionType === 'fade') {
    ctx.globalAlpha = transitionProgress;
    ctx.drawImage(scratchCanvas, 0, 0);
  } else if (transitionType === 'slide') {
    const ease = 1 - Math.pow(1 - transitionProgress, 3);
    const offsetX = (1 - ease) * width;
    ctx.drawImage(scratchCanvas, offsetX, 0);
  }
  ctx.restore();
}
