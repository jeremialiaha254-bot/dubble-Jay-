export type WorkspaceTab = 'studio' | 'destinations' | 'overlays' | 'recordings';

export type OrientationMode = 'landscape' | 'portrait';

export type TransitionType = 'cut' | 'fade' | 'slide';

export type LayerFilter =
  | 'none'
  | 'studio'
  | 'warm'
  | 'cool'
  | 'vivid'
  | 'cinema'
  | 'noir'
  | 'vintage';

export type CameraMaskShape = 'rect' | 'circle' | 'pill';

export interface CameraEffects {
  brightness: number; // 50..160 (default 100)
  contrast: number; // 50..200 (default 100)
  saturation: number; // 0..250 (default 100)
  exposure?: number; // -50..50 (default 0)
  warmth: number; // -50..50 (default 0)
  hueRotate?: number; // -180..180 (default 0)
  sepia?: number; // 0..100 (default 0)
  sharpness?: number; // 0..100 (default 0)
  blur?: number; // 0..16 (default 0)
  softGlow: number; // 0..100 (default 0)
  vignette: number; // 0..100 (default 0)
  zoom: number; // 1..2.0 (default 1)
  maskShape: CameraMaskShape;
  borderWidth: number; // 0..10
  borderColor: string;
  chromaKeyEnabled: boolean;
  chromaKeyColor: 'green' | 'blue';
  chromaKeySimilarity: number; // 10..100
}

export type SquareEffectType =
  | 'glow'
  | 'blur'
  | 'pixelate'
  | 'zoom'
  | 'tint'
  | 'mono'
  | 'invert'
  | 'custom';

export interface SquareEffectConfig {
  fxType: SquareEffectType;
  intensity: number; // 0..100
  tintColor: string;
  hueRotate: number; // -180..180
  brightness: number; // 50..150
  contrast: number; // 50..150
  saturation?: number; // 0..200
  blurPx: number; // 0..24
  borderWidth: number; // 0..8
  borderColor: string;
}

export type LowerThirdStyle =
  | 'classic'
  | 'breaking_news'
  | 'studio_show'
  | 'gaming'
  | 'sports'
  | 'minimal_glass'
  | 'ticker_bar'
  | 'spotlight';

export type LayerKind =
  | 'webcam'
  | 'screen'
  | 'image'
  | 'video'
  | 'playlist'
  | 'text'
  | 'lower_third'
  | 'clock'
  | 'color_bars'
  | 'fx_square'
  | 'color_source'
  | 'audio_visualizer'
  | 'scoreboard'
  | 'alert_banner'
  | 'slideshow'
  | 'browser_widget'
  | 'web_overlay'
  | 'likes_views'
  | 'camera_fx'
  | 'remote_phone';

export type VisualizerStyle = 'bars' | 'mirror' | 'wave';
export type WidgetMode = 'chat' | 'ticker' | 'callout';
export type StatsStyle = 'bar' | 'card' | 'vertical';
export type TextOverlayStyle = 'card' | 'minimal' | 'banner' | 'quote';
export type WebOverlayLayout = 'card' | 'banner' | 'qr_box';

export interface PlaylistItem {
  id: string;
  name: string;
  kind: 'image' | 'video';
  url: string;
  durationSec?: number;
}

export interface SceneLayer {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  /** Normalized 0..1 coordinates relative to canvas width/height */
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number; // 0..1
  borderRadius: number; // px at 720p scale
  flipX: boolean;
  filter: LayerFilter;
  effects?: Partial<CameraEffects>;
  squareFx?: Partial<SquareEffectConfig>;
  /** For image/video layers */
  mediaUrl?: string;
  mediaLoop?: boolean;
  mediaPaused?: boolean;
  /** For playlist layers */
  playlistItems?: PlaylistItem[];
  playlistIndex?: number;
  playlistPaused?: boolean;
  playlistLoop?: boolean;
  playlistShowBar?: boolean;
  playlistIntervalSec?: number;
  playlistAdvanceTriggerMs?: number;
  /** For webcam layers */
  deviceId?: string;
  facingMode?: 'user' | 'environment';
  /** For text / lower_third / clock layers */
  title?: string;
  subtitle?: string;
  badgeText?: string;
  lowerThirdStyle?: LowerThirdStyle;
  textStyle?: TextOverlayStyle;
  textAlign?: 'left' | 'center' | 'right';
  accentColor?: string;
  textColor?: string;
  bgColor?: string;
  fontSize?: number;
  clockMode?: 'wall' | 'elapsed' | 'countdown';
  countdownSeconds?: number;
  countdownStartedAtMs?: number;
  /** For color_source */
  colorGradientEnd?: string;
  colorGradientAngle?: number;
  /** For audio_visualizer */
  visualizerStyle?: VisualizerStyle;
  visualizerChannelId?: string; // 'master' | channelId
  /** For scoreboard */
  homeTeam?: string;
  awayTeam?: string;
  homeScore?: number;
  awayScore?: number;
  matchPeriod?: string;
  awayColor?: string;
  /** For alert_banner */
  alertType?: 'follower' | 'subscriber' | 'donation' | 'goal';
  goalCurrent?: number;
  goalTarget?: number;
  alertTriggeredAtMs?: number;
  /** For slideshow */
  slideUrls?: string[];
  slideIntervalSec?: number;
  /** For browser_widget */
  widgetMode?: WidgetMode;
  widgetLines?: string[];
  syncLiveComments?: boolean;
  /** For web_overlay */
  webUrl?: string;
  webShowQr?: boolean;
  webLayout?: WebOverlayLayout;
  webEmbedIframe?: boolean;
  /** For likes_views */
  statsStyle?: StatsStyle;
  syncLiveStats?: boolean;
  showCommentsCount?: boolean;
  showFloatingHearts?: boolean;
  baseViews?: number;
  baseLikes?: number;
}

export interface Scene {
  id: string;
  name: string;
  orientation?: OrientationMode;
  layers: SceneLayer[];
}

export type AudioSourceKind = 'mic' | 'desktop' | 'media' | 'ambient_pad' | 'test_tone' | 'remote_phone';

export interface RemotePhoneState {
  roomId: string;
  status: 'idle' | 'waiting' | 'connecting' | 'connected' | 'error';
  deviceLabel: string;
  facingMode: 'user' | 'environment';
  audioMuted: boolean;
  videoPaused: boolean;
}

export interface AudioChannel {
  id: string;
  name: string;
  kind: AudioSourceKind;
  volume: number; // 0..1.5 (1.0 = 0dB)
  muted: boolean;
  solo: boolean;
  active: boolean;
  deviceId?: string;
}

export type StreamPlatform =
  | 'youtube'
  | 'twitch'
  | 'kick'
  | 'tiktok'
  | 'facebook'
  | 'instagram'
  | 'x_live'
  | 'linkedin'
  | 'rumble'
  | 'custom_rtmp';

export interface StreamDestination {
  id: string;
  platform: StreamPlatform;
  label: string;
  websiteUrl?: string;
  connectionMode?: 'direct' | 'rtmp';
  accountConnected?: boolean;
  accountHandle?: string;
  audienceVisibility?: 'public' | 'followers' | 'unlisted';
  connectedAtMs?: number;
  enabled: boolean;
  ingestUrl?: string;
  streamKey?: string;
  streamTitle: string;
  category: string;
  orientation: 'auto' | 'landscape' | 'portrait';
  bitrateKbps: number;
  status: 'standby' | 'connecting' | 'live' | 'error';
  viewers?: number;
}

export interface EncoderSettings {
  resolution: '1080p' | '720p';
  fps: 30 | 60;
  videoBitrateKbps: number;
  audioBitrateKbps: 128 | 192 | 320;
  transitionDurationMs: number;
}

export interface RecordingItem {
  id: string;
  filename: string;
  url: string;
  createdAt: string;
  durationSec: number;
  sizeBytes: number;
  resolutionLabel: string;
}

export interface OverlayPreset {
  id: string;
  name: string;
  category:
    | 'lower_third'
    | 'media'
    | 'playlist'
    | 'text'
    | 'web'
    | 'badge'
    | 'timer'
    | 'frame'
    | 'engagement'
    | 'camera_fx';
  topic?: 'news' | 'studio' | 'gaming' | 'sports' | 'creator';
  description: string;
  layerTemplate: Omit<SceneLayer, 'id'>;
}

export type AudiencePlatform = 'twitch' | 'youtube' | 'kick' | 'tiktok' | 'host' | 'room';

export interface LiveComment {
  id: string;
  author: string;
  text: string;
  platform: AudiencePlatform;
  timestampMs: number;
  color?: string;
  role?: 'host' | 'mod' | 'sub' | 'viewer';
  pinned?: boolean;
}

export interface ActiveViewer {
  id: string;
  name: string;
  platform: AudiencePlatform;
  role?: 'host' | 'mod' | 'sub' | 'viewer';
  joinedAtMs: number;
  lastSeenMs: number;
  messageCount: number;
}

