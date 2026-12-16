import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StudioAudioEngine } from './audio/audioEngine';
import { AudienceWatchView } from './components/AudienceWatchView';
import { AudioMixerDock } from './components/AudioMixerDock';
import { ChatViewersDock } from './components/ChatViewersDock';
import { ConnectPhoneModal } from './components/ConnectPhoneModal';
import { ConnectPlatformModal } from './components/ConnectPlatformModal';
import { DestinationsView, WebsitePresetOption } from './components/DestinationsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OverlaysView } from './components/OverlaysView';
import { PhoneCameraSenderView } from './components/PhoneCameraSenderView';
import { RecordingsView } from './components/RecordingsView';
import { ScenesDock } from './components/ScenesDock';
import { SourcePropertiesPanel } from './components/SourcePropertiesPanel';
import { SourcesDock } from './components/SourcesDock';
import { StageViewport } from './components/StageViewport';
import { StreamSettingsModal } from './components/StreamSettingsModal';
import { TopBar } from './components/TopBar';
import { CustomPreLiveConfig, GoLiveConfirmModal } from './components/GoLiveConfirmModal';
import { createMediaRegistry, getCanvasDimensions } from './compositor/canvasRenderer';
import {
  DEFAULT_AUDIO_CHANNELS,
  DEFAULT_DESTINATIONS,
  DEFAULT_ENCODER,
  DEFAULT_SCENES,
  STUDIO_ASSETS,
} from './data/defaultStudio';
import {
  ActiveViewer,
  AudioChannel,
  EncoderSettings,
  LayerKind,
  LiveComment,
  OrientationMode,
  OverlayPreset,
  RecordingItem,
  RemotePhoneState,
  Scene,
  SceneLayer,
  StreamDestination,
  TransitionType,
  WorkspaceTab,
} from './types/studio';

const STORAGE_KEYS = {
  scenes: 'prismcast_scenes_v1',
  destinations: 'prismcast_destinations_v1',
  encoder: 'prismcast_encoder_v1',
  phoneRoom: 'prismcast_phone_room_v1',
};

const PHONE_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

function generatePairingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function loadOrCreatePhoneRoomCode(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.phoneRoom);
    if (existing && /^[A-Z0-9]{4,12}$/.test(existing)) {
      return existing;
    }
    const created = generatePairingCode();
    localStorage.setItem(STORAGE_KEYS.phoneRoom, created);
    return created;
  } catch {
    return generatePairingCode();
  }
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [scenes, setScenes] = useState<Scene[]>(() => {
    const loaded = loadStored(STORAGE_KEYS.scenes, DEFAULT_SCENES).map((s) => ({
      ...s,
      layers: s.layers.map((l) => {
        if (
          (l.id === 'layer-main-host' || l.id === 'layer-pip-cam') &&
          l.kind === 'image'
        ) {
          return {
            ...l,
            kind: 'webcam' as const,
            facingMode: 'user' as const,
            name: l.id === 'layer-main-host' ? 'Host Camera' : 'PiP Host Camera',
          };
        }
        return l;
      }),
    }));
    const hasFxSquare = loaded.some((s) => s.layers.some((l) => l.kind === 'fx_square'));
    if (!hasFxSquare && loaded.length > 0) {
      const fxDefault = DEFAULT_SCENES[0].layers.find((l) => l.kind === 'fx_square');
      if (fxDefault) {
        return loaded.map((s, idx) =>
          idx === 0 ? { ...s, layers: [...s.layers, fxDefault] } : s
        );
      }
    }
    return loaded;
  });
  const [programSceneId, setProgramSceneId] = useState<string>(
    () => scenes[0]?.id || DEFAULT_SCENES[0].id
  );
  const [previewSceneId, setPreviewSceneId] = useState<string>(
    () => scenes[1]?.id || scenes[0]?.id || DEFAULT_SCENES[0].id
  );
  const [outgoingScene, setOutgoingScene] = useState<Scene | undefined>(undefined);
  const [transitionType, setTransitionType] = useState<TransitionType>('fade');
  const [transitionStartMs, setTransitionStartMs] = useState<number | null>(null);

  const [studioMode, setStudioMode] = useState(false);
  const [orientation, setOrientation] = useState<OrientationMode>('landscape');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'basic' | 'effects'>('basic');
  const [rightDockTab, setRightDockTab] = useState<'inspector' | 'audience'>('inspector');
  const [isAudienceMode, setIsAudienceMode] = useState(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'audience'
  );
  const [phoneSenderRoomId, setPhoneSenderRoomId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('connectPhone');
    if (!raw) return null;
    const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return clean.length >= 4 ? clean.slice(0, 12) : null;
  });
  const [connectPhoneModalOpen, setConnectPhoneModalOpen] = useState(false);
  const [remotePhone, setRemotePhone] = useState<RemotePhoneState>(() => ({
    roomId: loadOrCreatePhoneRoomCode(),
    status: 'idle',
    deviceLabel: 'Second Phone',
    facingMode: 'environment',
    audioMuted: false,
    videoPaused: false,
  }));
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [viewers, setViewers] = useState<ActiveViewer[]>([]);
  const [totalViews, setTotalViews] = useState(0);
  const [likesCount, setLikesCount] = useState(0);
  const [lastLikeAtMs, setLastLikeAtMs] = useState(0);
  const [twitchChannel, setTwitchChannel] = useState('');
  const [twitchStatus, setTwitchStatus] = useState<
    'disconnected' | 'connecting' | 'connected' | 'error'
  >('disconnected');

  const [encoder, setEncoder] = useState<EncoderSettings>(() =>
    loadStored(STORAGE_KEYS.encoder, DEFAULT_ENCODER)
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [goLiveConfirmOpen, setGoLiveConfirmOpen] = useState(false);
  const [connectModalDestId, setConnectModalDestId] = useState<string | null>(null);
  const [connectBatchOpen, setConnectBatchOpen] = useState(false);

  const [destinations, setDestinations] = useState<StreamDestination[]>(() => {
    const stored = loadStored(STORAGE_KEYS.destinations, DEFAULT_DESTINATIONS);
    const enriched: StreamDestination[] = stored.map((d) => {
      const def = DEFAULT_DESTINATIONS.find((x) => x.id === d.id || x.platform === d.platform);
      return {
        ...d,
        connectionMode: d.connectionMode || 'direct',
        websiteUrl: d.websiteUrl || def?.websiteUrl || '',
        status: 'standby',
      };
    });

    try {
      const migrated = localStorage.getItem('dubblecast_5sites_init_v1');
      if (!migrated) {
        const merged: StreamDestination[] = [...enriched];
        for (const def of DEFAULT_DESTINATIONS) {
          if (!merged.some((d) => d.id === def.id || d.platform === def.platform)) {
            merged.push(def);
          }
        }
        let enabledCount = merged.filter((d) => d.enabled).length;
        const next = merged.map((d) => {
          if (d.enabled) return d;
          if (enabledCount < 5) {
            enabledCount += 1;
            return { ...d, enabled: true };
          }
          return d;
        });
        localStorage.setItem('dubblecast_5sites_init_v1', '1');
        localStorage.setItem('dubblecast_ig_init_v1', '1');
        return next;
      }

      const igMigrated = localStorage.getItem('dubblecast_ig_init_v1');
      if (!igMigrated) {
        localStorage.setItem('dubblecast_ig_init_v1', '1');
        const igDefault = DEFAULT_DESTINATIONS.find((d) => d.platform === 'instagram');
        if (igDefault && !enriched.some((d) => d.platform === 'instagram')) {
          const customIdx = enriched.findIndex((d) => d.platform === 'custom_rtmp');
          if (customIdx >= 0) {
            return [
              ...enriched.slice(0, customIdx),
              igDefault,
              ...enriched.slice(customIdx),
            ];
          }
          return [...enriched, igDefault];
        }
      }
    } catch {
      // ignore storage errors
    }

    return enriched;
  });
  const [audioChannels, setAudioChannels] = useState<AudioChannel[]>(DEFAULT_AUDIO_CHANNELS);
  const [monitorEnabled, setMonitorEnabled] = useState(false);

  const [isLive, setIsLive] = useState(false);
  const [liveElapsedSec, setLiveElapsedSec] = useState(0);
  const [liveBitrateKbps, setLiveBitrateKbps] = useState(0);
  const [liveEncodedBytes, setLiveEncodedBytes] = useState(0);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);

  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraConnected, setCameraConnected] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('user');
  const [notice, setNotice] = useState<string | null>(null);

  const programCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hiddenVideoHostRef = useRef<HTMLDivElement | null>(null);
  const mediaRegistry = useMemo(() => createMediaRegistry(), []);
  const audioEngine = useMemo(() => new StudioAudioEngine(), []);
  const activeStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingStartRef = useRef<number>(0);
  const twitchWsRef = useRef<WebSocket | null>(null);
  const audienceRoomRef = useRef<BroadcastChannel | null>(null);
  const seenViewerIdsRef = useRef<Set<string>>(new Set());
  const phoneWsRef = useRef<WebSocket | null>(null);
  const phonePcRef = useRef<RTCPeerConnection | null>(null);
  const phonePendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const remoteAudioSinkRef = useRef<HTMLAudioElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  // Persist scenes (stripping ephemeral blob: URLs)
  useEffect(() => {
    try {
      const serializable = scenes.map((s) => ({
        ...s,
        layers: s.layers.map((l) => ({
          ...l,
          mediaUrl: l.mediaUrl?.startsWith('blob:') ? undefined : l.mediaUrl,
          slideUrls: l.slideUrls?.filter((u) => !u.startsWith('blob:')),
          playlistItems: l.playlistItems?.filter((item) => !item.url.startsWith('blob:')),
        })),
      }));
      localStorage.setItem(STORAGE_KEYS.scenes, JSON.stringify(serializable));
    } catch {
      // ignore storage quota errors
    }
  }, [scenes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.destinations, JSON.stringify(destinations));
    } catch {
      // ignore
    }
  }, [destinations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.encoder, JSON.stringify(encoder));
    } catch {
      // ignore
    }
  }, [encoder]);

  // Enumerate cameras if available
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(list.filter((d) => d.kind === 'videoinput'));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    return () => {
      activeStreamsRef.current.forEach((stream) => {
        stream.getTracks().forEach((t) => t.stop());
      });
      audioEngine.dispose();
    };
  }, [refreshDevices, audioEngine]);

  // Route local video layer audio into Web Audio Mixer, mount DOM host, and expose FFT spectrum
  useEffect(() => {
    mediaRegistry.onVideoCreated = (_layerId, videoEl) => {
      if (hiddenVideoHostRef.current && !videoEl.parentNode) {
        hiddenVideoHostRef.current.appendChild(videoEl);
      }
      const ok = audioEngine.attachMediaElement('ch-media', videoEl);
      if (ok) {
        setAudioChannels((prev) =>
          prev.map((c) => (c.id === 'ch-media' ? { ...c, active: true } : c))
        );
      }
    };
    mediaRegistry.getAudioSpectrum = (channelId) => audioEngine.getSpectrumData(channelId);
    return () => {
      mediaRegistry.onVideoCreated = undefined;
      mediaRegistry.getAudioSpectrum = undefined;
    };
  }, [mediaRegistry, audioEngine]);

  // Real-time Audience Room sync via BroadcastChannel + stale viewer pruning
  useEffect(() => {
    if (isAudienceMode || typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('prismcast_audience_room_v1');
    audienceRoomRef.current = ch;

    ch.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      const now = Date.now();
      if (msg.type === 'viewer_heartbeat' && msg.viewer?.id) {
        setViewers((prev) => {
          const existing = prev.find((v) => v.id === msg.viewer.id);
          if (existing) {
            return prev.map((v) =>
              v.id === msg.viewer.id
                ? { ...v, name: msg.viewer.name, lastSeenMs: now }
                : v
            );
          }
          return [
            ...prev,
            {
              id: msg.viewer.id,
              name: msg.viewer.name,
              platform: 'room',
              role: 'viewer',
              joinedAtMs: now,
              lastSeenMs: now,
              messageCount: 0,
            },
          ];
        });
      } else if (msg.type === 'viewer_leave' && msg.viewerId) {
        setViewers((prev) => prev.filter((v) => v.id !== msg.viewerId));
      } else if (msg.type === 'viewer_comment' && msg.text) {
        const nextComment: LiveComment = {
          id: makeId('cmt'),
          author: msg.author || 'Guest Viewer',
          text: String(msg.text),
          platform: 'room',
          timestampMs: Number(msg.timestampMs || now),
          color: '#34D399',
          role: 'viewer',
        };
        setComments((prev) => [...prev.slice(-199), nextComment]);
        setViewers((prev) =>
          prev.map((v) =>
            v.id === msg.viewerId
              ? { ...v, lastSeenMs: now, messageCount: v.messageCount + 1 }
              : v
          )
        );
      } else if (msg.type === 'viewer_like') {
        setLikesCount((c) => c + 1);
        setLastLikeAtMs(now);
        if (msg.viewerId) {
          setViewers((prev) =>
            prev.map((v) => (v.id === msg.viewerId ? { ...v, lastSeenMs: now } : v))
          );
        }
      }
    };

    const pruneId = setInterval(() => {
      const now = Date.now();
      setViewers((prev) =>
        prev.filter((v) =>
          v.platform === 'room' ? now - v.lastSeenMs < 12000 : now - v.lastSeenMs < 300000
        )
      );
    }, 4000);

    return () => {
      clearInterval(pruneId);
      ch.close();
      audienceRoomRef.current = null;
    };
  }, [isAudienceMode]);

  // Track cumulative unique views across Audience Room & connected chat viewers
  useEffect(() => {
    let newlySeen = 0;
    for (const v of viewers) {
      if (!seenViewerIdsRef.current.has(v.id)) {
        seenViewerIdsRef.current.add(v.id);
        newlySeen += 1;
      }
    }
    if (newlySeen > 0) {
      setTotalViews((prev) => prev + newlySeen);
    }
  }, [viewers]);

  // Sync live comments, views, and likes into canvas compositor registry
  useEffect(() => {
    mediaRegistry.liveEngagement = {
      viewsCount: viewers.length,
      totalViews,
      likesCount,
      commentsCount: comments.length,
      lastLikeAtMs,
      comments: comments.slice(-20).map((c) => ({
        author: c.author,
        text: c.text,
        color: c.color,
        timestampMs: c.timestampMs,
      })),
    };
  }, [mediaRegistry, viewers.length, totalViews, likesCount, comments, lastLikeAtMs]);

  // Broadcast live studio title, viewer count, views, likes, and comments to Audience Watch tabs
  useEffect(() => {
    if (isAudienceMode || !audienceRoomRef.current) return;
    const primaryTitle =
      destinations.find((d) => d.enabled)?.streamTitle || 'DUBBLE CAST STUDIO Multi-Stream';
    audienceRoomRef.current.postMessage({
      type: 'studio_state',
      isLive,
      streamTitle: primaryTitle,
      elapsedSec: liveElapsedSec,
      viewerCount: viewers.length,
      totalViews,
      likesCount,
      comments: comments.slice(-60),
    });
  }, [
    isAudienceMode,
    isLive,
    destinations,
    liveElapsedSec,
    viewers.length,
    totalViews,
    likesCount,
    comments,
  ]);

  // Cleanup Twitch IRC WebSocket on unmount
  useEffect(() => {
    return () => {
      if (twitchWsRef.current) {
        try {
          twitchWsRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Live timer & real MediaRecorder encoder throughput monitor
  useEffect(() => {
    if (!isLive) {
      setLiveElapsedSec(0);
      setLiveBitrateKbps(0);
      setLiveEncodedBytes(0);
      return;
    }

    audioEngine.resume();
    const start = Date.now();
    let totalBytes = 0;
    let liveRecorder: MediaRecorder | null = null;

    const canvas = programCanvasRef.current;
    if (canvas && typeof MediaRecorder !== 'undefined') {
      try {
        const videoStream = canvas.captureStream(encoder.fps);
        const audioStream = audioEngine.getMixedAudioStream();
        const combined = new MediaStream([
          ...videoStream.getVideoTracks(),
          ...(audioStream ? audioStream.getAudioTracks() : []),
        ]);
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : 'video/webm';
        liveRecorder = new MediaRecorder(combined, {
          mimeType,
          videoBitsPerSecond: encoder.videoBitrateKbps * 1000,
        });
        liveRecorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            totalBytes += ev.data.size;
            setLiveEncodedBytes(totalBytes);
            setLiveBitrateKbps(Math.round((ev.data.size * 8) / 1000));
          }
        };
        liveRecorder.start(1000);
      } catch {
        // Fallback if MediaRecorder unavailable
      }
    }

    const id = setInterval(() => {
      setLiveElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);

    return () => {
      clearInterval(id);
      if (liveRecorder && liveRecorder.state !== 'inactive') {
        try {
          liveRecorder.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [isLive, audioEngine, encoder.fps, encoder.videoBitrateKbps]);

  useEffect(() => {
    if (!isRecording) {
      setRecordingElapsedSec(0);
      return;
    }
    const id = setInterval(() => {
      setRecordingElapsedSec(Math.floor((Date.now() - recordingStartRef.current) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [isRecording]);

  // Sync audio channel volumes with Web Audio graph
  useEffect(() => {
    const anySolo = audioChannels.some((c) => c.solo);
    for (const ch of audioChannels) {
      const effectiveMuted = ch.muted || (anySolo && !ch.solo);
      audioEngine.updateChannelLevel(ch.id, ch.volume, effectiveMuted);
    }
  }, [audioChannels, audioEngine]);

  const programScene = scenes.find((s) => s.id === programSceneId) || scenes[0];
  const previewScene = scenes.find((s) => s.id === previewSceneId) || programScene;
  const editableScene = studioMode ? previewScene : programScene;
  const selectedLayer = editableScene?.layers.find((l) => l.id === selectedLayerId);

  const stopStreamForKey = useCallback(
    (key: string, aliasKey?: string) => {
      const prev = activeStreamsRef.current.get(key);
      if (prev) {
        prev.getTracks().forEach((t) => t.stop());
        activeStreamsRef.current.delete(key);
      }
      if (aliasKey) {
        const aliasPrev = activeStreamsRef.current.get(aliasKey);
        if (aliasPrev) {
          aliasPrev.getTracks().forEach((t) => t.stop());
          activeStreamsRef.current.delete(aliasKey);
        }
      }

      const oldVideo = mediaRegistry.streams.get(key);
      if (oldVideo) {
        oldVideo.srcObject = null;
        oldVideo.remove();
        mediaRegistry.streams.delete(key);
      }
      if (aliasKey && mediaRegistry.streams.get(aliasKey) === oldVideo) {
        mediaRegistry.streams.delete(aliasKey);
      }
    },
    [mediaRegistry]
  );

  const registerStreamVideo = useCallback(
    (key: string, stream: MediaStream, aliasKey?: string) => {
      stopStreamForKey(key, aliasKey);
      activeStreamsRef.current.set(key, stream);
      if (aliasKey) {
        activeStreamsRef.current.set(aliasKey, stream);
      }

      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('webkit-playsinline', 'true');
      video.setAttribute('muted', 'true');

      // Mount inside hidden DOM container so iOS Safari and Android Chrome decode live frames smoothly
      if (hiddenVideoHostRef.current) {
        hiddenVideoHostRef.current.appendChild(video);
      }

      const startPlayback = () => {
        video.play().catch(() => {});
      };
      video.onloadedmetadata = startPlayback;
      startPlayback();

      mediaRegistry.streams.set(key, video);
      if (aliasKey) {
        mediaRegistry.streams.set(aliasKey, video);
      }

      const [vTrack] = stream.getVideoTracks();
      if (vTrack && aliasKey === 'webcam') {
        vTrack.onended = () => {
          if (mediaRegistry.streams.get(key) === video) {
            mediaRegistry.streams.delete(key);
          }
          if (mediaRegistry.streams.get('webcam') === video) {
            mediaRegistry.streams.delete('webcam');
          }
          video.remove();
          setCameraConnected(false);
        };
      }
    },
    [mediaRegistry, stopStreamForKey]
  );

  const disconnectWebcamForLayer = useCallback(
    (layerId: string) => {
      stopStreamForKey(layerId, 'webcam');
      setCameraConnected(false);
      showNotice('Camera stopped.');
    },
    [stopStreamForKey, showNotice]
  );

  const connectWebcamForLayer = useCallback(
    async (
      layerId: string,
      deviceId?: string,
      facingModeOverride?: 'user' | 'environment'
    ) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        showNotice('Camera access requires HTTPS or a supported mobile browser.');
        return;
      }

      const targetFacing: 'user' | 'environment' =
        facingModeOverride || cameraFacingMode || 'user';

      // Always release existing mobile camera sensor BEFORE requesting a new lens/device
      stopStreamForKey(layerId, 'webcam');
      setCameraConnected(false);

      const idealW = orientation === 'portrait' ? 720 : 1280;
      const idealH = orientation === 'portrait' ? 1280 : 720;

      const constraintCandidates: MediaStreamConstraints[] = deviceId
        ? [
            {
              video: {
                deviceId: { exact: deviceId },
                width: { ideal: idealW },
                height: { ideal: idealH },
              },
              audio: false,
            },
            { video: { deviceId: { exact: deviceId } }, audio: false },
          ]
        : [
            {
              video: {
                facingMode: { exact: targetFacing },
                width: { ideal: idealW },
                height: { ideal: idealH },
              },
              audio: false,
            },
            {
              video: {
                facingMode: { ideal: targetFacing },
                width: { ideal: idealW },
                height: { ideal: idealH },
              },
              audio: false,
            },
            { video: { facingMode: targetFacing }, audio: false },
            { video: true, audio: false },
          ];

      let stream: MediaStream | null = null;
      let lastErrName = '';
      for (const constraints of constraintCandidates) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastErrName = err instanceof Error ? err.name : '';
          if (lastErrName === 'NotAllowedError' || lastErrName === 'SecurityError') {
            break;
          }
        }
      }

      if (!stream) {
        showNotice(
          lastErrName === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access in your browser settings.'
            : 'No camera device responded. Close other camera apps and try again.'
        );
        return;
      }

      registerStreamVideo(layerId, stream, 'webcam');
      setCameraConnected(true);
      setCameraFacingMode(targetFacing);
      await refreshDevices();

      const trackSettings = stream.getVideoTracks()[0]?.getSettings();
      const resolvedFacing =
        trackSettings?.facingMode === 'environment'
          ? 'environment'
          : trackSettings?.facingMode === 'user'
          ? 'user'
          : targetFacing;
      setCameraFacingMode(resolvedFacing);

      setScenes((prev) =>
        prev.map((s) => ({
          ...s,
          layers: s.layers.map((l) =>
            l.id === layerId
              ? {
                  ...l,
                  deviceId,
                  facingMode: resolvedFacing,
                  flipX: resolvedFacing === 'environment' ? false : l.flipX,
                }
              : l
          ),
        }))
      );

      showNotice(
        deviceId
          ? 'Selected camera connected.'
          : resolvedFacing === 'environment'
          ? 'Rear phone camera is live.'
          : 'Front phone camera is live.'
      );
    },
    [
      cameraFacingMode,
      orientation,
      stopStreamForKey,
      registerStreamVideo,
      refreshDevices,
      showNotice,
    ]
  );

  const connectScreenForLayer = useCallback(
    async (layerId: string) => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        showNotice('Screen capture is not supported in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        registerStreamVideo(layerId, stream);

        if (stream.getAudioTracks().length > 0) {
          audioEngine.attachMediaStream('ch-desktop', stream);
          setAudioChannels((prev) =>
            prev.map((c) => (c.id === 'ch-desktop' ? { ...c, active: true, muted: false } : c))
          );
        }

        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack) {
          videoTrack.onended = () => {
            mediaRegistry.streams.delete(layerId);
          };
        }
        showNotice('Screen capture active.');
      } catch {
        showNotice('Screen share cancelled.');
      }
    },
    [registerStreamVideo, audioEngine, mediaRegistry, showNotice]
  );

  const handleSelectScene = (sceneId: string) => {
    setSelectedLayerId(null);
    if (studioMode) {
      setPreviewSceneId(sceneId);
    } else {
      if (sceneId !== programSceneId) {
        setOutgoingScene(programScene);
        setTransitionType('fade');
        setTransitionStartMs(Date.now());
        setProgramSceneId(sceneId);
      }
    }
  };

  const handleTriggerTransition = (type: TransitionType) => {
    if (!previewScene) return;
    setOutgoingScene(programScene);
    setTransitionType(type);
    setTransitionStartMs(Date.now());
    setProgramSceneId(previewScene.id);
  };

  const handleAddScene = () => {
    const newScene: Scene = {
      id: makeId('scene'),
      name: `Scene ${scenes.length + 1}`,
      layers: [
        {
          id: makeId('layer'),
          name: 'Studio Backdrop',
          kind: 'color_bars',
          visible: true,
          locked: false,
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          opacity: 1,
          borderRadius: 0,
          flipX: false,
          filter: 'none',
          title: `Scene ${scenes.length + 1}`,
        },
      ],
    };
    setScenes((prev) => [...prev, newScene]);
    handleSelectScene(newScene.id);
  };

  const handleDuplicateScene = (sceneId: string) => {
    const target = scenes.find((s) => s.id === sceneId);
    if (!target) return;
    const copy: Scene = {
      ...target,
      id: makeId('scene'),
      name: `${target.name} Copy`,
      layers: target.layers.map((l) => ({ ...l, id: makeId('layer') })),
    };
    setScenes((prev) => [...prev, copy]);
    handleSelectScene(copy.id);
  };

  const handleDeleteScene = (sceneId: string) => {
    if (scenes.length <= 1) return;
    const remaining = scenes.filter((s) => s.id !== sceneId);
    setScenes(remaining);
    if (programSceneId === sceneId) setProgramSceneId(remaining[0].id);
    if (previewSceneId === sceneId) setPreviewSceneId(remaining[0].id);
  };

  const handleRenameScene = (sceneId: string, name: string) => {
    setScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...s, name } : s)));
  };

  const handleAddLayer = (
    kind: LayerKind,
    file?: File,
    webcamFacing?: 'user' | 'environment'
  ) => {
    if (!editableScene) return;
    const id = makeId('layer');
    let layer: SceneLayer;

    if (kind === 'webcam') {
      const targetFacing = webcamFacing || cameraFacingMode;
      layer = {
        id,
        name: 'Camera Feed',
        kind: 'webcam',
        facingMode: targetFacing,
        visible: true,
        locked: false,
        x: 0.62,
        y: 0.56,
        width: 0.34,
        height: 0.38,
        opacity: 1,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
      };
      connectWebcamForLayer(id, undefined, targetFacing);
    } else if (kind === 'screen') {
      layer = {
        id,
        name: 'Screen Share',
        kind: 'screen',
        visible: true,
        locked: false,
        x: 0.05,
        y: 0.06,
        width: 0.9,
        height: 0.88,
        opacity: 1,
        borderRadius: 6,
        flipX: false,
        filter: 'none',
      };
      connectScreenForLayer(id);
    } else if (kind === 'image' && file) {
      const url = URL.createObjectURL(file);
      layer = {
        id,
        name: file.name.replace(/\.[^.]+$/, ''),
        kind: 'image',
        visible: true,
        locked: false,
        x: 0.15,
        y: 0.15,
        width: 0.7,
        height: 0.7,
        opacity: 1,
        borderRadius: 8,
        flipX: false,
        filter: 'none',
        mediaUrl: url,
      };
    } else if (kind === 'video' && file) {
      const url = URL.createObjectURL(file);
      layer = {
        id,
        name: file.name.replace(/\.[^.]+$/, ''),
        kind: 'video',
        visible: true,
        locked: false,
        x: 0.1,
        y: 0.1,
        width: 0.8,
        height: 0.8,
        opacity: 1,
        borderRadius: 8,
        flipX: false,
        filter: 'none',
        mediaUrl: url,
        mediaLoop: true,
        mediaPaused: false,
      };
    } else if (kind === 'lower_third') {
      layer = {
        id,
        name: 'Lower Third',
        kind: 'lower_third',
        lowerThirdStyle: 'studio_show',
        badgeText: 'LIVE SHOW',
        visible: true,
        locked: false,
        x: 0.05,
        y: 0.78,
        width: 0.48,
        height: 0.15,
        opacity: 0.96,
        borderRadius: 8,
        flipX: false,
        filter: 'none',
        title: 'Speaker Name',
        subtitle: 'Live Broadcast Guest · Session Topic',
        accentColor: '#2563EB',
        textColor: '#F8FAFC',
        bgColor: '#0F172A',
      };
    } else if (kind === 'text') {
      layer = {
        id,
        name: 'Text Overlay',
        kind: 'text',
        visible: true,
        locked: false,
        x: 0.18,
        y: 0.36,
        width: 0.64,
        height: 0.22,
        opacity: 0.95,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
        title: 'Broadcast Headline',
        subtitle: 'Live multi-stream coverage',
        accentColor: '#2563EB',
        textColor: '#F8FAFC',
        bgColor: 'rgba(15, 23, 42, 0.82)',
        fontSize: 38,
      };
    } else if (kind === 'clock') {
      layer = {
        id,
        name: 'Broadcast Clock',
        kind: 'clock',
        visible: true,
        locked: false,
        x: 0.04,
        y: 0.05,
        width: 0.18,
        height: 0.08,
        opacity: 0.94,
        borderRadius: 6,
        flipX: false,
        filter: 'none',
        title: 'ON AIR',
        clockMode: 'elapsed',
        accentColor: '#E11D48',
        textColor: '#F8FAFC',
        bgColor: '#0F172A',
      };
    } else if (kind === 'fx_square') {
      const isLandscape = orientation === 'landscape';
      layer = {
        id,
        name: 'Center FX Square',
        kind: 'fx_square',
        visible: true,
        locked: false,
        x: isLandscape ? 0.375 : 0.2778,
        y: isLandscape ? 0.2778 : 0.375,
        width: isLandscape ? 0.25 : 0.4444,
        height: isLandscape ? 0.4444 : 0.25,
        opacity: 1,
        borderRadius: 0,
        flipX: false,
        filter: 'none',
        squareFx: {
          fxType: 'glow',
          intensity: 60,
          tintColor: '#2563EB',
          hueRotate: 0,
          brightness: 108,
          contrast: 112,
          blurPx: 0,
          borderWidth: 2,
          borderColor: '#3B82F6',
        },
      };
    } else if (kind === 'color_source') {
      layer = {
        id,
        name: 'Color / Gradient Source',
        kind: 'color_source',
        visible: true,
        locked: false,
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        opacity: 1,
        borderRadius: 0,
        flipX: false,
        filter: 'none',
        bgColor: '#0F172A',
        colorGradientEnd: '#1E3A8A',
        colorGradientAngle: 135,
      };
    } else if (kind === 'audio_visualizer') {
      audioEngine.resume();
      layer = {
        id,
        name: 'Audio Spectrum',
        kind: 'audio_visualizer',
        visible: true,
        locked: false,
        x: 0.05,
        y: 0.72,
        width: 0.36,
        height: 0.18,
        opacity: 0.94,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
        title: 'MASTER SPECTRUM',
        visualizerStyle: 'bars',
        visualizerChannelId: 'master',
        accentColor: '#3B82F6',
        bgColor: 'rgba(11, 14, 20, 0.82)',
      };
    } else if (kind === 'scoreboard') {
      layer = {
        id,
        name: 'Match Scoreboard',
        kind: 'scoreboard',
        visible: true,
        locked: false,
        x: 0.2,
        y: 0.05,
        width: 0.6,
        height: 0.1,
        opacity: 0.96,
        borderRadius: 8,
        flipX: false,
        filter: 'none',
        homeTeam: 'TITANS',
        awayTeam: 'VALKYRIES',
        homeScore: 2,
        awayScore: 1,
        matchPeriod: 'Q3 · 04:12',
        accentColor: '#2563EB',
        awayColor: '#E11D48',
        bgColor: '#0B1120',
        textColor: '#F8FAFC',
      };
    } else if (kind === 'alert_banner') {
      layer = {
        id,
        name: 'Stream Alert / Goal',
        kind: 'alert_banner',
        visible: true,
        locked: false,
        x: 0.56,
        y: 0.05,
        width: 0.4,
        height: 0.17,
        opacity: 0.96,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
        alertType: 'subscriber',
        title: 'Alex Rivera just subscribed!',
        goalCurrent: 68,
        goalTarget: 100,
        alertTriggeredAtMs: Date.now(),
        accentColor: '#2563EB',
        bgColor: 'rgba(15, 23, 42, 0.92)',
        textColor: '#F8FAFC',
      };
    } else if (kind === 'slideshow') {
      layer = {
        id,
        name: 'Image Slideshow',
        kind: 'slideshow',
        visible: true,
        locked: false,
        x: 0.08,
        y: 0.12,
        width: 0.46,
        height: 0.52,
        opacity: 1,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
        slideIntervalSec: 4,
      };
    } else if (kind === 'playlist') {
      layer = {
        id,
        name: 'Media Playlist',
        kind: 'playlist',
        visible: true,
        locked: false,
        x: 0.06,
        y: 0.14,
        width: 0.44,
        height: 0.48,
        opacity: 1,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
        playlistLoop: true,
        playlistPaused: false,
        playlistShowBar: true,
        playlistIntervalSec: 5,
        accentColor: '#2563EB',
        playlistItems: [
          {
            id: `${id}-1`,
            name: 'Studio Desk Showcase',
            kind: 'image',
            url: STUDIO_ASSETS.deskBackdrop,
            durationSec: 5,
          },
          {
            id: `${id}-2`,
            name: 'Host Camera Spotlight',
            kind: 'image',
            url: STUDIO_ASSETS.hostSample,
            durationSec: 5,
          },
          {
            id: `${id}-3`,
            name: 'Stage Backdrop Loop',
            kind: 'image',
            url: STUDIO_ASSETS.startingSoonBackdrop,
            durationSec: 5,
          },
        ],
      };
    } else if (kind === 'web_overlay') {
      layer = {
        id,
        name: 'Web Overlay',
        kind: 'web_overlay',
        visible: true,
        locked: false,
        x: 0.52,
        y: 0.56,
        width: 0.44,
        height: 0.34,
        opacity: 0.96,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
        webLayout: 'card',
        webUrl: 'https://dubblecast.live',
        webShowQr: true,
        webEmbedIframe: false,
        title: 'Visit Our Live Portal',
        subtitle: 'Scan QR or open link for schedule & live resources',
        badgeText: 'OPEN LINK →',
        accentColor: '#2563EB',
        bgColor: 'rgba(11, 14, 20, 0.92)',
        textColor: '#F8FAFC',
      };
    } else if (kind === 'browser_widget') {
      layer = {
        id,
        name: 'Live Comments Section',
        kind: 'browser_widget',
        visible: true,
        locked: false,
        x: 0.04,
        y: 0.24,
        width: 0.34,
        height: 0.42,
        opacity: 0.94,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
        widgetMode: 'chat',
        syncLiveComments: true,
        title: 'Live Comments',
        widgetLines: [
          '@alex_stream: Camera & audio look razor sharp!',
          '@maya_live: Tuning in from London — great session',
          '@dev_studio: Multi-stream transitions are super smooth',
          '@kai_ops: Can you show the rear camera switch next?',
        ],
        accentColor: '#2563EB',
        bgColor: 'rgba(11, 14, 20, 0.86)',
        textColor: '#F8FAFC',
      };
    } else if (kind === 'likes_views') {
      layer = {
        id,
        name: 'Likes & Views Overlay',
        kind: 'likes_views',
        visible: true,
        locked: false,
        x: 0.56,
        y: 0.04,
        width: 0.4,
        height: 0.08,
        opacity: 0.94,
        borderRadius: 8,
        flipX: false,
        filter: 'none',
        statsStyle: 'bar',
        syncLiveStats: true,
        showCommentsCount: true,
        showFloatingHearts: true,
        baseViews: 0,
        baseLikes: 0,
        title: 'LIVE ENGAGEMENT',
        accentColor: '#E11D48',
        bgColor: 'rgba(11, 14, 20, 0.86)',
        textColor: '#F8FAFC',
      };
    } else if (kind === 'camera_fx') {
      layer = {
        id,
        name: 'Camera Effect Overlay',
        kind: 'camera_fx',
        visible: true,
        locked: false,
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        opacity: 1,
        borderRadius: 0,
        flipX: false,
        filter: 'vivid',
        effects: {
          brightness: 103,
          contrast: 122,
          saturation: 138,
          exposure: 0,
          warmth: 4,
          hueRotate: 0,
          sharpness: 20,
          softGlow: 0,
          blur: 0,
          vignette: 12,
        },
      };
    } else if (kind === 'remote_phone') {
      layer = {
        id,
        name: '2nd Phone Camera',
        kind: 'remote_phone',
        visible: true,
        locked: false,
        x: 0.04,
        y: 0.54,
        width: 0.34,
        height: 0.38,
        opacity: 1,
        borderRadius: 10,
        flipX: false,
        filter: 'none',
      };
      if (remotePhone.status !== 'connected') {
        setConnectPhoneModalOpen(true);
      }
    } else {
      layer = {
        id,
        name: 'Studio Test Card',
        kind: 'color_bars',
        visible: true,
        locked: false,
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        opacity: 1,
        borderRadius: 0,
        flipX: false,
        filter: 'none',
        title: 'DUBBLE CAST STUDIO Calibration Card',
      };
    }

    setScenes((prev) =>
      prev.map((s) =>
        s.id === editableScene.id ? { ...s, layers: [...s.layers, layer] } : s
      )
    );
    setSelectedLayerId(id);
    if (kind === 'camera_fx') {
      setInspectorTab('effects');
      setRightDockTab('inspector');
    }
  };

  const handleUpdateLayer = (layerId: string, patch: Partial<SceneLayer>) => {
    if (!editableScene) return;
    setScenes((prev) =>
      prev.map((s) =>
        s.id === editableScene.id
          ? {
              ...s,
              layers: s.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
            }
          : s
      )
    );
  };

  const handleUpdateLayerTransform = (
    sceneId: string,
    layerId: string,
    patch: Partial<Pick<SceneLayer, 'x' | 'y' | 'width' | 'height'>>
  ) => {
    setScenes((prev) =>
      prev.map((s) =>
        s.id === sceneId
          ? {
              ...s,
              layers: s.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
            }
          : s
      )
    );
  };

  const handleMoveLayer = (layerId: string, direction: 'up' | 'down') => {
    if (!editableScene) return;
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== editableScene.id) return s;
        const idx = s.layers.findIndex((l) => l.id === layerId);
        if (idx < 0) return s;
        const nextIdx = direction === 'up' ? idx + 1 : idx - 1;
        if (nextIdx < 0 || nextIdx >= s.layers.length) return s;
        const copy = [...s.layers];
        const [item] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, item);
        return { ...s, layers: copy };
      })
    );
  };

  const handleDeleteLayer = (layerId: string) => {
    if (!editableScene) return;
    const target = editableScene.layers.find((l) => l.id === layerId);
    stopStreamForKey(layerId, target?.kind === 'webcam' ? 'webcam' : undefined);
    const oldVideoEl = mediaRegistry.videos.get(layerId);
    if (oldVideoEl) {
      oldVideoEl.pause();
      oldVideoEl.removeAttribute('src');
      oldVideoEl.remove();
      mediaRegistry.videos.delete(layerId);
    }
    const oldPlaylist = mediaRegistry.playlistStates.get(layerId);
    if (oldPlaylist?.video) {
      oldPlaylist.video.pause();
      oldPlaylist.video.removeAttribute('src');
      oldPlaylist.video.remove();
    }
    mediaRegistry.playlistStates.delete(layerId);
    if (target?.kind === 'webcam') {
      setCameraConnected(false);
    }
    setScenes((prev) =>
      prev.map((s) =>
        s.id === editableScene.id
          ? { ...s, layers: s.layers.filter((l) => l.id !== layerId) }
          : s
      )
    );
    if (selectedLayerId === layerId) {
      setSelectedLayerId(null);
    }
  };

  const handleActivateAudioChannel = async (channelId: string) => {
    const channel = audioChannels.find((c) => c.id === channelId);
    if (!channel) return;
    audioEngine.resume();

    if (channel.kind === 'mic') {
      if (!navigator.mediaDevices?.getUserMedia) {
        showNotice('Microphone capture is not supported in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioEngine.attachMediaStream(channelId, stream);
        const [micTrack] = stream.getAudioTracks();
        if (micTrack) {
          micTrack.onended = () => {
            audioEngine.detachChannel(channelId);
            setAudioChannels((prev) =>
              prev.map((c) => (c.id === channelId ? { ...c, active: false } : c))
            );
          };
        }
        setAudioChannels((prev) =>
          prev.map((c) => (c.id === channelId ? { ...c, active: true, muted: false } : c))
        );
        showNotice('Microphone connected to mixer.');
      } catch {
        showNotice('Microphone access denied or unavailable.');
      }
    } else if (channel.kind === 'ambient_pad') {
      audioEngine.startAmbientPad(channelId);
      setAudioChannels((prev) =>
        prev.map((c) => (c.id === channelId ? { ...c, active: true, muted: false } : c))
      );
      showNotice('Studio bed pad running.');
    } else if (channel.kind === 'desktop') {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        showNotice('Desktop audio capture is not supported in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        if (stream.getAudioTracks().length > 0) {
          audioEngine.attachMediaStream(channelId, stream);
          const [deskTrack] = stream.getAudioTracks();
          if (deskTrack) {
            deskTrack.onended = () => {
              audioEngine.detachChannel(channelId);
              setAudioChannels((prev) =>
                prev.map((c) => (c.id === channelId ? { ...c, active: false } : c))
              );
            };
          }
          setAudioChannels((prev) =>
            prev.map((c) => (c.id === channelId ? { ...c, active: true, muted: false } : c))
          );
          showNotice('Screen audio attached.');
        } else {
          stream.getTracks().forEach((t) => t.stop());
          showNotice('No audio track shared. Select "Share tab audio" in browser prompt.');
        }
      } catch {
        showNotice('Desktop audio capture cancelled.');
      }
    } else if (channel.kind === 'remote_phone') {
      setConnectPhoneModalOpen(true);
    }
  };

  const handleToggleRecording = () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const canvas = programCanvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      showNotice('Canvas recording is unavailable in this browser.');
      return;
    }

    try {
      audioEngine.resume();
      const videoStream = canvas.captureStream(encoder.fps);
      const audioStream = audioEngine.getMixedAudioStream();
      const tracks = [
        ...videoStream.getVideoTracks(),
        ...(audioStream ? audioStream.getAudioTracks() : []),
      ];
      const combined = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      const recorder = new MediaRecorder(combined, {
        mimeType,
        videoBitsPerSecond: encoder.videoBitrateKbps * 1000,
      });

      recordingChunksRef.current = [];
      recordingStartRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordingChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordingStartRef.current) / 1000)
        );
        const dims = getCanvasDimensions(orientation, encoder.resolution);
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        const item: RecordingItem = {
          id: makeId('rec'),
          filename: `dubble-cast-studio-${stamp}.webm`,
          url,
          createdAt: new Date().toLocaleTimeString(),
          durationSec,
          sizeBytes: blob.size,
          resolutionLabel: `${dims.width}x${dims.height} · ${encoder.fps}fps`,
        };
        setRecordings((prev) => [item, ...prev]);
        showNotice('Recording saved to Recordings tab.');
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
      showNotice('Recording started.');
    } catch {
      showNotice('Could not start MediaRecorder for this canvas.');
    }
  };

  const handleSnapshot = () => {
    const canvas = programCanvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `dubble-cast-studio-frame-${Date.now()}.png`;
    a.click();
    showNotice('Snapshot PNG downloaded.');
  };

  const handleToggleLive = () => {
    if (isLive) {
      setIsLive(false);
      setDestinations((prev) => prev.map((d) => ({ ...d, status: 'standby' })));
      showNotice('Broadcast ended.');
      return;
    }
    setGoLiveConfirmOpen(true);
  };

  const handleConfirmGoLive = (config: CustomPreLiveConfig) => {
    const enabledDests = destinations.filter((d) => d.enabled);
    if (enabledDests.length === 0) {
      showNotice('Enable at least one stream destination before going live.');
      return;
    }
    audioEngine.resume();

    if (config.useCustomScreen) {
      const customSceneId = 'scene-custom-prelive';
      const customScene: Scene = {
        id: customSceneId,
        name: 'Custom Pre-Live',
        layers: [
          {
            id: 'custom-prelive-bg',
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
            mediaUrl: config.customImageUrl,
          },
          {
            id: 'custom-prelive-text',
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
            title: config.customTitle || 'Live Broadcast',
            subtitle: config.customSubtitle,
            textColor: '#F8FAFC',
            bgColor: 'rgba(11, 14, 20, 0.78)',
            fontSize: 42,
          },
          ...(config.showCountdown
            ? [
                {
                  id: 'custom-prelive-timer',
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
                  countdownStartedAtMs: Date.now(),
                  accentColor: '#2563EB',
                  textColor: '#F8FAFC',
                  bgColor: '#0F172A',
                },
              ]
            : []),
        ],
      };

      setScenes((prev) => {
        const exists = prev.some((s) => s.id === customSceneId);
        return exists
          ? prev.map((s) => (s.id === customSceneId ? customScene : s))
          : [...prev, customScene];
      });
      setProgramSceneId(customSceneId);
      if (!studioMode) {
        setPreviewSceneId(customSceneId);
      }
    } else if (config.sceneId && config.sceneId !== programSceneId) {
      setProgramSceneId(config.sceneId);
      if (!studioMode) {
        setPreviewSceneId(config.sceneId);
      }
    }

    setGoLiveConfirmOpen(false);
    setDestinations((prev) =>
      prev.map((d) => (d.enabled ? { ...d, status: 'connecting' } : { ...d, status: 'standby' }))
    );
    setIsLive(true);
    setTotalViews((v) => Math.max(1, v, viewers.length));
    setTimeout(() => {
      setDestinations((prev) =>
        prev.map((d) => (d.enabled ? { ...d, status: 'live' } : d))
      );
    }, 650);
    showNotice(
      `Live multi-stream started simultaneously across ${enabledDests.length} website${
        enabledDests.length === 1 ? '' : 's'
      }.`
    );

    if (config.autoRecord && !isRecording) {
      setTimeout(() => {
        handleToggleRecording();
      }, 150);
    }
  };

  const handleInsertOverlay = (preset: OverlayPreset) => {
    if (!editableScene) return;
    const id = makeId('layer');
    const newLayer: SceneLayer = {
      ...preset.layerTemplate,
      id,
    };
    setScenes((prev) =>
      prev.map((s) =>
        s.id === editableScene.id ? { ...s, layers: [...s.layers, newLayer] } : s
      )
    );
    setSelectedLayerId(id);
    if (newLayer.kind === 'camera_fx') {
      setInspectorTab('effects');
      setRightDockTab('inspector');
    }
    setActiveTab('studio');
    showNotice(`Added "${preset.name}" to ${editableScene.name}.`);
  };

  const handleSelectLayer = useCallback(
    (layerId: string | null) => {
      setSelectedLayerId(layerId);
      if (layerId && editableScene) {
        const found = editableScene.layers.find((l) => l.id === layerId);
        if (found?.kind === 'camera_fx') {
          setInspectorTab('effects');
        }
      }
    },
    [editableScene]
  );

  const handleTogglePhoneCamera = () => {
    if (!editableScene) return;
    const camLayer = editableScene.layers.find((l) => l.kind === 'webcam');
    if (cameraConnected) {
      disconnectWebcamForLayer(camLayer?.id || 'webcam');
      return;
    }
    if (camLayer) {
      setSelectedLayerId(camLayer.id);
      connectWebcamForLayer(camLayer.id, camLayer.deviceId, camLayer.facingMode || cameraFacingMode);
    } else {
      handleAddLayer('webcam');
    }
  };

  const handleFlipPhoneCamera = () => {
    if (!editableScene) return;
    const nextFacing: 'user' | 'environment' =
      cameraFacingMode === 'user' ? 'environment' : 'user';
    const camLayer = editableScene.layers.find((l) => l.kind === 'webcam');
    if (camLayer) {
      setSelectedLayerId(camLayer.id);
      connectWebcamForLayer(camLayer.id, undefined, nextFacing);
    } else {
      setCameraFacingMode(nextFacing);
      handleAddLayer('webcam', undefined, nextFacing);
    }
  };

  const activeCameraFxLayer = editableScene?.layers.find((l) => l.kind === 'camera_fx');

  const handleOpenCameraEffects = () => {
    if (!editableScene) return;
    const fxOrCamLayer =
      editableScene.layers.find((l) => l.kind === 'camera_fx') ||
      editableScene.layers.find((l) => l.kind === 'webcam') ||
      editableScene.layers.find(
        (l) =>
          l.id === selectedLayerId &&
          (l.kind === 'image' || l.kind === 'video' || l.kind === 'screen')
      ) ||
      editableScene.layers.find(
        (l) => l.name.toLowerCase().includes('cam') || l.name.toLowerCase().includes('host')
      );

    if (fxOrCamLayer) {
      setSelectedLayerId(fxOrCamLayer.id);
      setInspectorTab('effects');
      setRightDockTab('inspector');
    }
  };

  const handleUpdateCameraFx = (patch: Partial<SceneLayer>) => {
    if (!editableScene) return;
    if (activeCameraFxLayer) {
      handleUpdateLayer(activeCameraFxLayer.id, {
        ...patch,
        effects: patch.effects
          ? { ...(activeCameraFxLayer.effects || {}), ...patch.effects }
          : activeCameraFxLayer.effects,
      });
      setSelectedLayerId(activeCameraFxLayer.id);
      return;
    }

    const id = makeId('layer');
    const newFxLayer: SceneLayer = {
      id,
      name: 'Camera Effect Overlay',
      kind: 'camera_fx',
      visible: true,
      locked: false,
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      opacity: 1,
      borderRadius: 0,
      flipX: false,
      filter: patch.filter ?? 'none',
      ...patch,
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
        ...(patch.effects || {}),
      },
    };
    setScenes((prev) =>
      prev.map((s) =>
        s.id === editableScene.id ? { ...s, layers: [...s.layers, newFxLayer] } : s
      )
    );
    setSelectedLayerId(id);
    setInspectorTab('effects');
  };

  const handleToggleCameraFxLayer = () => {
    if (!editableScene) return;
    if (activeCameraFxLayer) {
      handleUpdateLayer(activeCameraFxLayer.id, {
        visible: !activeCameraFxLayer.visible,
      });
      setSelectedLayerId(activeCameraFxLayer.id);
      setInspectorTab('effects');
    } else {
      handleAddLayer('camera_fx');
      showNotice('Camera Effect Overlay enabled.');
    }
  };

  const handleDisconnectTwitch = useCallback(() => {
    if (twitchWsRef.current) {
      try {
        twitchWsRef.current.close();
      } catch {
        // ignore
      }
      twitchWsRef.current = null;
    }
    setTwitchStatus('disconnected');
    setViewers((prev) => prev.filter((v) => v.platform !== 'twitch'));
  }, []);

  const handleConnectTwitch = useCallback(
    (rawChannel: string) => {
      const channel = rawChannel.trim().replace(/^#/, '').toLowerCase();
      if (!channel) return;
      handleDisconnectTwitch();

      setTwitchChannel(channel);
      setTwitchStatus('connecting');

      try {
        const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
        twitchWsRef.current = ws;

        ws.onopen = () => {
          const anonNick = `justinfan${Math.floor(10000 + Math.random() * 89999)}`;
          ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
          ws.send('PASS SCHMOOPIIE');
          ws.send(`NICK ${anonNick}`);
          ws.send(`JOIN #${channel}`);
          setTwitchStatus('connected');
          showNotice(`Connected to #${channel} live chat.`);
        };

        ws.onmessage = (event) => {
          const raw = String(event.data || '');
          const lines = raw.split('\r\n');
          const now = Date.now();

          for (const line of lines) {
            if (!line) continue;
            if (line.startsWith('PING')) {
              ws.send('PONG :tmi.twitch.tv');
              continue;
            }

            // Handle JOIN / PART chatter presence
            const joinMatch = line.match(/^:([a-zA-Z0-9_]+)![^ ]+ JOIN #/);
            if (joinMatch && !joinMatch[1].startsWith('justinfan')) {
              const uname = joinMatch[1];
              setViewers((prev) => {
                if (prev.some((v) => v.id === `tw-${uname}`)) return prev;
                return [
                  ...prev,
                  {
                    id: `tw-${uname}`,
                    name: uname,
                    platform: 'twitch',
                    role: 'viewer',
                    joinedAtMs: now,
                    lastSeenMs: now,
                    messageCount: 0,
                  },
                ];
              });
              continue;
            }

            const partMatch = line.match(/^:([a-zA-Z0-9_]+)![^ ]+ PART #/);
            if (partMatch) {
              const uname = partMatch[1];
              setViewers((prev) => prev.filter((v) => v.id !== `tw-${uname}`));
              continue;
            }

            // Parse IRCv3 PRIVMSG live comments
            const privMatch = line.match(/^(?:@([^ ]+) )?:([a-zA-Z0-9_]+)![^ ]+ PRIVMSG #[^ ]+ :(.*)$/);
            if (privMatch) {
              const rawTags = privMatch[1] || '';
              const userLogin = privMatch[2];
              const msgText = privMatch[3];
              const tagMap = new Map<string, string>();
              rawTags.split(';').forEach((pair) => {
                const eqIdx = pair.indexOf('=');
                if (eqIdx > 0) {
                  tagMap.set(pair.slice(0, eqIdx), pair.slice(eqIdx + 1));
                }
              });

              const displayName = tagMap.get('display-name') || userLogin;
              const color = tagMap.get('color') || '#A78BFA';
              const isMod = tagMap.get('mod') === '1' || tagMap.get('badges')?.includes('broadcaster');
              const isSub = tagMap.get('subscriber') === '1';
              const role: LiveComment['role'] = isMod ? 'mod' : isSub ? 'sub' : 'viewer';

              const newComment: LiveComment = {
                id: tagMap.get('id') || makeId('twc'),
                author: displayName,
                text: msgText,
                platform: 'twitch',
                timestampMs: now,
                color,
                role,
              };

              setComments((prev) => [...prev.slice(-199), newComment]);
              setViewers((prev) => {
                const vId = `tw-${userLogin}`;
                const existing = prev.find((v) => v.id === vId);
                if (existing) {
                  return prev.map((v) =>
                    v.id === vId
                      ? {
                          ...v,
                          name: displayName,
                          role,
                          lastSeenMs: now,
                          messageCount: v.messageCount + 1,
                        }
                      : v
                  );
                }
                return [
                  ...prev,
                  {
                    id: vId,
                    name: displayName,
                    platform: 'twitch',
                    role,
                    joinedAtMs: now,
                    lastSeenMs: now,
                    messageCount: 1,
                  },
                ];
              });
            }
          }
        };

        ws.onerror = () => {
          setTwitchStatus('error');
        };

        ws.onclose = () => {
          setTwitchStatus((curr) => (curr === 'error' ? 'error' : 'disconnected'));
        };
      } catch {
        setTwitchStatus('error');
      }
    },
    [handleDisconnectTwitch, showNotice]
  );

  const handleSendHostMessage = useCallback((text: string) => {
    const newComment: LiveComment = {
      id: makeId('host'),
      author: 'Studio Host',
      text,
      platform: 'host',
      timestampMs: Date.now(),
      color: '#60A5FA',
      role: 'host',
    };
    setComments((prev) => [...prev.slice(-199), newComment]);
  }, []);

  const handlePinCommentToStream = useCallback(
    (comment: LiveComment) => {
      if (!editableScene) return;
      const isCurrentlyPinned = Boolean(comment.pinned);
      setComments((prev) =>
        prev.map((c) => ({
          ...c,
          pinned: c.id === comment.id ? !isCurrentlyPinned : false,
        }))
      );

      if (isCurrentlyPinned) return;

      const existingWidget = editableScene.layers.find((l) => l.kind === 'browser_widget');
      const formattedLine = `${comment.author}: ${comment.text}`;

      if (existingWidget) {
        setScenes((prev) =>
          prev.map((s) =>
            s.id === editableScene.id
              ? {
                  ...s,
                  layers: s.layers.map((l) =>
                    l.id === existingWidget.id
                      ? {
                          ...l,
                          visible: true,
                          widgetMode: 'callout',
                          syncLiveComments: false,
                          title: `FEATURED VIEWER · ${comment.author.toUpperCase()}`,
                          widgetLines: [comment.text],
                        }
                      : l
                  ),
                }
              : s
          )
        );
        setSelectedLayerId(existingWidget.id);
      } else {
        const id = makeId('layer');
        const newLayer: SceneLayer = {
          id,
          name: 'Featured Viewer Comment',
          kind: 'browser_widget',
          visible: true,
          locked: false,
          x: 0.04,
          y: 0.72,
          width: 0.52,
          height: 0.14,
          opacity: 0.96,
          borderRadius: 10,
          flipX: false,
          filter: 'none',
          widgetMode: 'callout',
          syncLiveComments: false,
          title: `FEATURED VIEWER · ${comment.author.toUpperCase()}`,
          widgetLines: [formattedLine],
          accentColor: '#2563EB',
          bgColor: 'rgba(11, 14, 20, 0.9)',
          textColor: '#F8FAFC',
        };
        setScenes((prev) =>
          prev.map((s) =>
            s.id === editableScene.id ? { ...s, layers: [...s.layers, newLayer] } : s
          )
        );
        setSelectedLayerId(id);
      }
      showNotice(`Showing comment from ${comment.author} on broadcast screen.`);
    },
    [editableScene, showNotice]
  );

  const handleSendLike = useCallback(() => {
    setLikesCount((c) => c + 1);
    setLastLikeAtMs(Date.now());
  }, []);

  const handleCopyAudienceLink = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'audience');
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    showNotice('Viewer Room link copied. Open in another tab to view, like & comment live.');
  }, [showNotice]);

  const handleChangeOrientation = useCallback(
    (nextMode: OrientationMode) => {
      if (nextMode === orientation) return;
      setOrientation(nextMode);
      setScenes((prev) =>
        prev.map((scene) => ({
          ...scene,
          layers: scene.layers.map((layer) => {
            if (layer.kind !== 'fx_square') return layer;
            const cx = layer.x + layer.width / 2;
            const cy = layer.y + layer.height / 2;
            // Convert normalized dimensions so a square remains 1:1 in pixel space across 16:9 <-> 9:16
            const factor = nextMode === 'portrait' ? 16 / 9 : 9 / 16;
            const targetW = Math.min(0.8, Math.max(0.12, layer.width * factor));
            const targetH = Math.min(0.8, Math.max(0.12, layer.height / factor));
            return {
              ...layer,
              width: targetW,
              height: targetH,
              x: Math.max(0, Math.min(1 - targetW, cx - targetW / 2)),
              y: Math.max(0, Math.min(1 - targetH, cy - targetH / 2)),
            };
          }),
        }))
      );
    },
    [orientation]
  );

  const ensureRemotePhoneLayer = useCallback(() => {
    const targetScene = editableScene;
    if (!targetScene) return;
    const existing = targetScene.layers.find((l) => l.kind === 'remote_phone');
    if (existing) {
      if (!existing.visible) {
        handleUpdateLayer(existing.id, { visible: true });
      }
      setSelectedLayerId(existing.id);
      return;
    }
    const id = makeId('layer');
    const newLayer: SceneLayer = {
      id,
      name: '2nd Phone Camera',
      kind: 'remote_phone',
      visible: true,
      locked: false,
      x: 0.04,
      y: 0.54,
      width: 0.34,
      height: 0.38,
      opacity: 1,
      borderRadius: 10,
      flipX: false,
      filter: 'none',
    };
    setScenes((prev) =>
      prev.map((s) =>
        s.id === targetScene.id ? { ...s, layers: [...s.layers, newLayer] } : s
      )
    );
    setSelectedLayerId(id);
  }, [editableScene]);

  const cleanupRemotePhoneMedia = useCallback(() => {
    if (phonePcRef.current) {
      try {
        phonePcRef.current.close();
      } catch {
        // ignore
      }
      phonePcRef.current = null;
    }
    phonePendingIceRef.current = [];
    stopStreamForKey('remote_phone');
    if (remoteAudioSinkRef.current) {
      remoteAudioSinkRef.current.srcObject = null;
      remoteAudioSinkRef.current.remove();
      remoteAudioSinkRef.current = null;
    }
    audioEngine.detachChannel('ch-remote-phone');
    setAudioChannels((prev) =>
      prev.map((c) => (c.id === 'ch-remote-phone' ? { ...c, active: false } : c))
    );
  }, [audioEngine, stopStreamForKey]);

  const ensureRemotePhoneLayerRef = useRef(ensureRemotePhoneLayer);
  ensureRemotePhoneLayerRef.current = ensureRemotePhoneLayer;

  const hasRemotePhoneLayer = useMemo(
    () => scenes.some((s) => s.layers.some((l) => l.kind === 'remote_phone')),
    [scenes]
  );

  // Connect Studio Host to /ws/phone-sync signaling when pairing modal or remote_phone layer is active
  useEffect(() => {
    if (isAudienceMode || phoneSenderRoomId) return;
    if (!connectPhoneModalOpen && !hasRemotePhoneLayer && remotePhone.status === 'idle') {
      return;
    }

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    const roomId = remotePhone.roomId;

    const connectHostWs = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/phone-sync`);
      phoneWsRef.current = ws;

      ws.onopen = () => {
        setRemotePhone((prev) =>
          prev.status === 'idle' ? { ...prev, status: 'waiting' } : prev
        );
        ws.send(JSON.stringify({ type: 'join', roomId, role: 'host' }));
      };

      ws.onmessage = async (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data || ''));
        } catch {
          return;
        }

        const type = msg.type;
        if (type === 'joined') {
          const present = Boolean(msg.phonePresent);
          setRemotePhone((prev) => ({
            ...prev,
            status: present ? 'connecting' : 'waiting',
            deviceLabel:
              typeof msg.phoneLabel === 'string' && msg.phoneLabel
                ? msg.phoneLabel
                : prev.deviceLabel,
          }));
        } else if (type === 'peer-joined' && msg.role === 'phone') {
          setRemotePhone((prev) => ({
            ...prev,
            status: 'connecting',
            deviceLabel:
              typeof msg.deviceLabel === 'string' && msg.deviceLabel
                ? msg.deviceLabel
                : 'Second Phone',
          }));
        } else if (type === 'peer-left' && msg.role === 'phone') {
          cleanupRemotePhoneMedia();
          setRemotePhone((prev) => ({
            ...prev,
            status: 'waiting',
          }));
          showNotice('2nd phone camera disconnected.');
        } else if (type === 'phone-status') {
          setRemotePhone((prev) => ({
            ...prev,
            deviceLabel:
              typeof msg.deviceLabel === 'string' && msg.deviceLabel
                ? msg.deviceLabel
                : prev.deviceLabel,
            facingMode:
              msg.facingMode === 'user' || msg.facingMode === 'environment'
                ? msg.facingMode
                : prev.facingMode,
            audioMuted:
              typeof msg.audioMuted === 'boolean' ? msg.audioMuted : prev.audioMuted,
            videoPaused:
              typeof msg.videoPaused === 'boolean' ? msg.videoPaused : prev.videoPaused,
          }));
        } else if (type === 'offer' && msg.sdp) {
          if (phonePcRef.current) {
            try {
              phonePcRef.current.close();
            } catch {
              // ignore
            }
          }
          phonePendingIceRef.current = [];
          const pc = new RTCPeerConnection({ iceServers: PHONE_ICE_SERVERS });
          phonePcRef.current = pc;

          const incomingVideoStream = new MediaStream();
          const incomingAudioStream = new MediaStream();

          pc.ontrack = (trackEv) => {
            if (trackEv.track.kind === 'video') {
              incomingVideoStream.getVideoTracks().forEach((t) => incomingVideoStream.removeTrack(t));
              incomingVideoStream.addTrack(trackEv.track);
              registerStreamVideo('remote_phone', incomingVideoStream);
              ensureRemotePhoneLayerRef.current();
            } else if (trackEv.track.kind === 'audio') {
              incomingAudioStream.getAudioTracks().forEach((t) => incomingAudioStream.removeTrack(t));
              incomingAudioStream.addTrack(trackEv.track);
              audioEngine.resume();
              audioEngine.attachMediaStream('ch-remote-phone', incomingAudioStream);
              // Keep hidden muted <audio> attached so Chromium pumps WebRTC audio packets
              if (!remoteAudioSinkRef.current) {
                const sink = document.createElement('audio');
                sink.muted = true;
                sink.autoplay = true;
                sink.srcObject = incomingAudioStream;
                if (hiddenVideoHostRef.current) {
                  hiddenVideoHostRef.current.appendChild(sink);
                }
                sink.play().catch(() => {});
                remoteAudioSinkRef.current = sink;
              } else {
                remoteAudioSinkRef.current.srcObject = incomingAudioStream;
              }
              setAudioChannels((prev) =>
                prev.map((c) => (c.id === 'ch-remote-phone' ? { ...c, active: true } : c))
              );
            }
          };

          pc.onicecandidate = (iceEv) => {
            if (iceEv.candidate && ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'ice-candidate',
                  candidate: iceEv.candidate.toJSON(),
                })
              );
            }
          };

          pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'connected') {
              setRemotePhone((prev) => ({
                ...prev,
                status: 'connected',
                deviceLabel:
                  typeof msg.deviceLabel === 'string' && msg.deviceLabel
                    ? msg.deviceLabel
                    : prev.deviceLabel,
                facingMode:
                  msg.facingMode === 'user' || msg.facingMode === 'environment'
                    ? msg.facingMode
                    : prev.facingMode,
              }));
              showNotice('2nd phone camera is live on stage!');
            } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
              setRemotePhone((prev) =>
                prev.status === 'connected' ? { ...prev, status: 'waiting' } : prev
              );
            }
          };

          try {
            await pc.setRemoteDescription(
              new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit)
            );
            for (const cand of phonePendingIceRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            phonePendingIceRef.current = [];
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'answer', sdp: pc.localDescription }));
            }
          } catch {
            setRemotePhone((prev) => ({ ...prev, status: 'error' }));
          }
        } else if (type === 'ice-candidate' && msg.candidate && phonePcRef.current) {
          const cand = msg.candidate as RTCIceCandidateInit;
          if (phonePcRef.current.remoteDescription) {
            await phonePcRef.current.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          } else {
            phonePendingIceRef.current.push(cand);
          }
        }
      };

      ws.onclose = () => {
        if (!disposed) {
          reconnectTimer = setTimeout(connectHostWs, 2500);
        }
      };
    };

    connectHostWs();
    pingTimer = setInterval(() => {
      if (phoneWsRef.current?.readyState === WebSocket.OPEN) {
        phoneWsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20000);

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (phoneWsRef.current) {
        try {
          phoneWsRef.current.close();
        } catch {
          // ignore
        }
        phoneWsRef.current = null;
      }
      cleanupRemotePhoneMedia();
    };
  }, [
    isAudienceMode,
    phoneSenderRoomId,
    connectPhoneModalOpen,
    hasRemotePhoneLayer,
    remotePhone.roomId,
    audioEngine,
    registerStreamVideo,
    cleanupRemotePhoneMedia,
    showNotice,
  ]);

  const handleRegeneratePhoneCode = useCallback(() => {
    const nextCode = generatePairingCode();
    try {
      localStorage.setItem(STORAGE_KEYS.phoneRoom, nextCode);
    } catch {
      // ignore
    }
    cleanupRemotePhoneMedia();
    setRemotePhone({
      roomId: nextCode,
      status: 'waiting',
      deviceLabel: 'Second Phone',
      facingMode: 'environment',
      audioMuted: false,
      videoPaused: false,
    });
  }, [cleanupRemotePhoneMedia]);

  const handleSendPhoneControl = useCallback(
    (action: 'flip-camera' | 'toggle-mute' | 'toggle-video' | 'disconnect') => {
      const ws = phoneWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'phone-control', action }));
      }
      if (action === 'disconnect') {
        cleanupRemotePhoneMedia();
        setRemotePhone((prev) => ({ ...prev, status: 'waiting' }));
      }
    },
    [cleanupRemotePhoneMedia]
  );

  const handleCopyPairLink = useCallback(
    (url: string) => {
      navigator.clipboard?.writeText(url).catch(() => {});
      showNotice('2nd phone link copied. Open it on your other phone to stream live.');
    },
    [showNotice]
  );

  const handleJoinAsPhoneSender = useCallback((roomCode: string) => {
    const clean = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (clean.length < 4) return;
    const url = new URL(window.location.href);
    url.searchParams.set('connectPhone', clean);
    window.history.replaceState({}, '', url.toString());
    setConnectPhoneModalOpen(false);
    setPhoneSenderRoomId(clean);
  }, []);

  const handleToggleDestination = useCallback(
    (id: string) => {
      const target = destinations.find((d) => d.id === id);
      const nextEnabled = target ? !target.enabled : true;
      setDestinations((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                enabled: !d.enabled,
                status: isLive && !d.enabled ? 'live' : 'standby',
              }
            : d
        )
      );
      if (target) {
        showNotice(
          `Switched ${nextEnabled ? 'ON' : 'OFF'} ${target.label} directly in-app.`
        );
      }
    },
    [destinations, isLive, showNotice]
  );

  const handleSoloDestination = useCallback(
    (id: string) => {
      const target = destinations.find((d) => d.id === id);
      setDestinations((prev) =>
        prev.map((d) => ({
          ...d,
          enabled: d.id === id,
          status: isLive && d.id === id ? 'live' : 'standby',
        }))
      );
      if (target) {
        showNotice(`Switched directly to ${target.label} only.`);
      }
    },
    [destinations, isLive, showNotice]
  );

  const handleEnableMinFiveWebsites = useCallback(() => {
    setDestinations((prev) => {
      let enabledCount = prev.filter((d) => d.enabled).length;
      if (enabledCount >= 5) return prev;
      return prev.map((d) => {
        if (d.enabled) return d;
        if (enabledCount < 5) {
          enabledCount += 1;
          return { ...d, enabled: true, status: isLive ? 'live' : d.status };
        }
        return d;
      });
    });
    showNotice('5 streaming websites switched on directly in-app.');
  }, [isLive, showNotice]);

  const handleOpenConnectDestination = useCallback((id: string) => {
    setConnectBatchOpen(false);
    setConnectModalDestId(id);
  }, []);

  const handleOpenConnectSocialBatch = useCallback(() => {
    setConnectModalDestId(null);
    setConnectBatchOpen(true);
  }, []);

  const handleAcceptConnectSingle = useCallback(
    (
      id: string,
      payload: {
        accountHandle: string;
        audienceVisibility: 'public' | 'followers' | 'unlisted';
      }
    ) => {
      const target = destinations.find((d) => d.id === id);
      setDestinations((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                connectionMode: 'direct',
                accountConnected: true,
                accountHandle: payload.accountHandle,
                audienceVisibility: payload.audienceVisibility,
                connectedAtMs: Date.now(),
                enabled: true,
                status: isLive ? 'live' : 'standby',
              }
            : d
        )
      );
      setConnectModalDestId(null);
      if (target) {
        showNotice(
          `Connected ${target.label} (${payload.accountHandle}) directly in-app — no RTMP needed.`
        );
      }
    },
    [destinations, isLive, showNotice]
  );

  const handleAcceptConnectBatch = useCallback(
    (
      items: Array<{
        id: string;
        accountHandle: string;
        audienceVisibility: 'public' | 'followers' | 'unlisted';
      }>
    ) => {
      const itemMap = new Map(items.map((item) => [item.id, item]));
      setDestinations((prev) =>
        prev.map((d) => {
          const accepted = itemMap.get(d.id);
          if (!accepted) return d;
          return {
            ...d,
            connectionMode: 'direct',
            accountConnected: true,
            accountHandle: accepted.accountHandle,
            audienceVisibility: accepted.audienceVisibility,
            connectedAtMs: Date.now(),
            enabled: true,
            status: isLive ? 'live' : 'standby',
          };
        })
      );
      setConnectBatchOpen(false);
      showNotice(
        `Accepted & connected ${items.length} social platform${
          items.length === 1 ? '' : 's'
        } directly in-app — no RTMP needed.`
      );
    },
    [isLive, showNotice]
  );

  const handleDisconnectSingle = useCallback(
    (id: string) => {
      const target = destinations.find((d) => d.id === id);
      setDestinations((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                accountConnected: false,
                connectedAtMs: undefined,
              }
            : d
        )
      );
      setConnectModalDestId(null);
      if (target) {
        showNotice(`Disconnected ${target.label} account.`);
      }
    },
    [destinations, showNotice]
  );

  const enabledDestinationsCount = destinations.filter((d) => d.enabled).length;
  const connectModalDestination =
    connectModalDestId ? destinations.find((d) => d.id === connectModalDestId) || null : null;
  const socialBatchDestinations = destinations.filter((d) =>
    ['facebook', 'tiktok', 'youtube', 'instagram'].includes(d.platform)
  );

  if (phoneSenderRoomId) {
    return (
      <PhoneCameraSenderView
        roomId={phoneSenderRoomId}
        onExitSenderMode={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('connectPhone');
          window.history.replaceState({}, '', url.toString());
          setPhoneSenderRoomId(null);
        }}
      />
    );
  }

  if (isAudienceMode) {
    return (
      <AudienceWatchView
        onExitAudienceMode={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('view');
          window.history.replaceState({}, '', url.toString());
          setIsAudienceMode(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0B0E14] text-[#E6EAF2] overflow-x-hidden overflow-y-auto lg:overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isLive={isLive}
        enabledDestinationsCount={enabledDestinationsCount}
        onToggleLive={handleToggleLive}
      />

      {/* Toast Notification */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#1B212E] border border-[#334155] text-xs font-medium text-white rounded-lg shadow-xl"
        >
          {notice}
        </div>
      )}

      <div className={activeTab === 'studio' ? 'flex-1 flex flex-col lg:min-h-0' : 'hidden'}>
        <div className="flex-1 flex flex-col lg:flex-row lg:min-h-0">
            {/* Left Docks: Scenes & Sources */}
            <aside className="order-3 lg:order-1 w-full lg:w-56 xl:w-64 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col border-t lg:border-t-0 lg:border-r border-[#262E3F] lg:min-h-0 shrink-0">
              <ScenesDock
                scenes={scenes}
                activeSceneId={editableScene?.id || ''}
                programSceneId={programSceneId}
                studioMode={studioMode}
                onSelectScene={handleSelectScene}
                onAddScene={handleAddScene}
                onDuplicateScene={handleDuplicateScene}
                onDeleteScene={handleDeleteScene}
                onRenameScene={handleRenameScene}
              />
              <SourcesDock
                scene={editableScene}
                selectedLayerId={selectedLayerId}
                onSelectLayer={handleSelectLayer}
                onAddLayer={handleAddLayer}
                onToggleVisible={(layerId) =>
                  handleUpdateLayer(layerId, {
                    visible: !editableScene?.layers.find((l) => l.id === layerId)?.visible,
                  })
                }
                onToggleLock={(layerId) =>
                  handleUpdateLayer(layerId, {
                    locked: !editableScene?.layers.find((l) => l.id === layerId)?.locked,
                  })
                }
                onMoveLayer={handleMoveLayer}
                onDeleteLayer={handleDeleteLayer}
                onOpenLowerThirds={() => setActiveTab('overlays')}
              />
            </aside>

            {/* Center Broadcast Canvas Stage */}
            <StageViewport
              programScene={programScene}
              previewScene={previewScene}
              outgoingScene={outgoingScene}
              transitionType={transitionType}
              transitionStartMs={transitionStartMs}
              studioMode={studioMode}
              onToggleStudioMode={() => setStudioMode((v) => !v)}
              orientation={orientation}
              onChangeOrientation={handleChangeOrientation}
              encoder={encoder}
              selectedLayerId={selectedLayerId}
              onSelectLayer={handleSelectLayer}
              onUpdateLayerTransform={handleUpdateLayerTransform}
              onTriggerTransition={handleTriggerTransition}
              mediaRegistry={mediaRegistry}
              programCanvasRef={programCanvasRef}
              isLive={isLive}
              liveElapsedSec={liveElapsedSec}
              isRecording={isRecording}
              recordingElapsedSec={recordingElapsedSec}
              onToggleRecording={handleToggleRecording}
              onOpenSettings={() => setSettingsOpen(true)}
              onSnapshot={handleSnapshot}
              onOpenCameraEffects={handleOpenCameraEffects}
              cameraFxLayer={activeCameraFxLayer}
              onUpdateCameraFx={handleUpdateCameraFx}
              onToggleCameraFxLayer={handleToggleCameraFxLayer}
              cameraConnected={cameraConnected}
              cameraFacingMode={cameraFacingMode}
              onToggleCamera={handleTogglePhoneCamera}
              onFlipCamera={handleFlipPhoneCamera}
              remotePhoneConnected={remotePhone.status === 'connected'}
              onOpenConnectPhone={() => setConnectPhoneModalOpen(true)}
              destinations={destinations}
              onToggleDestination={handleToggleDestination}
              onConnectDestination={handleOpenConnectDestination}
              onConnectSocialBatch={handleOpenConnectSocialBatch}
              onOpenDestinations={() => setActiveTab('destinations')}
              onCloseLayer={handleDeleteLayer}
              onHideLayer={(layerId) => handleUpdateLayer(layerId, { visible: false })}
              viewerCount={viewers.length}
              chatDockActive={rightDockTab === 'audience'}
              onOpenChatDock={() =>
                setRightDockTab((tab) => (tab === 'audience' ? 'inspector' : 'audience'))
              }
              onOpenFxSquare={() => {
                if (!editableScene) return;
                const existing = editableScene.layers.find((l) => l.kind === 'fx_square');
                if (existing) {
                  if (!existing.visible) {
                    handleUpdateLayer(existing.id, { visible: true });
                  }
                  setSelectedLayerId(existing.id);
                } else {
                  handleAddLayer('fx_square');
                }
                setRightDockTab('inspector');
              }}
              hasFxSquareActive={Boolean(
                editableScene?.layers.some((l) => l.kind === 'fx_square' && l.visible)
              )}
              onLayerDoubleClick={(layer) => {
                setRightDockTab('inspector');
                if (layer.kind === 'webcam') {
                  connectWebcamForLayer(layer.id, layer.deviceId, layer.facingMode);
                } else if (layer.kind === 'screen') {
                  connectScreenForLayer(layer.id);
                } else if (layer.kind === 'remote_phone') {
                  setConnectPhoneModalOpen(true);
                }
              }}
            />

            {/* Right Dock: Layer Inspector & Live Audience / Comments */}
            <aside className="order-2 lg:order-3 w-full lg:w-64 xl:w-80 bg-[#131720] border-t lg:border-t-0 lg:border-l border-[#262E3F] flex flex-col lg:min-h-0 shrink-0">
              <div className="flex items-center p-1 bg-[#0B0E14] border-b border-[#262E3F] gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setRightDockTab('inspector')}
                  className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    rightDockTab === 'inspector'
                      ? 'bg-[#1B212E] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Inspector
                </button>
                <button
                  type="button"
                  onClick={() => setRightDockTab('audience')}
                  className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    rightDockTab === 'audience'
                      ? 'bg-[#1B212E] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Chat &amp; Viewers ({viewers.length})
                </button>
              </div>

              {rightDockTab === 'inspector' ? (
                <SourcePropertiesPanel
                  layer={selectedLayer}
                  activeTab={inspectorTab}
                  onChangeTab={setInspectorTab}
                  orientation={orientation}
                  videoDevices={videoDevices}
                  cameraConnected={cameraConnected}
                  onUpdateLayer={handleUpdateLayer}
                  onReconnectWebcam={connectWebcamForLayer}
                  onDisconnectWebcam={disconnectWebcamForLayer}
                  onRestartScreenShare={connectScreenForLayer}
                  remotePhone={remotePhone}
                  onOpenConnectPhone={() => setConnectPhoneModalOpen(true)}
                  onSendPhoneControl={handleSendPhoneControl}
                  onClose={() => setSelectedLayerId(null)}
                  onDeleteLayer={handleDeleteLayer}
                />
              ) : (
                <ChatViewersDock
                  comments={comments}
                  viewers={viewers}
                  totalViews={totalViews}
                  likesCount={likesCount}
                  twitchChannel={twitchChannel}
                  twitchStatus={twitchStatus}
                  onConnectTwitch={handleConnectTwitch}
                  onDisconnectTwitch={handleDisconnectTwitch}
                  onSendHostMessage={handleSendHostMessage}
                  onPinCommentToStream={handlePinCommentToStream}
                  onClearComments={() => setComments([])}
                  onCopyAudienceLink={handleCopyAudienceLink}
                  onSendLike={handleSendLike}
                  onAddCommentsOverlay={() => {
                    handleAddLayer('browser_widget');
                    showNotice('Live Comments Section overlay added to scene.');
                  }}
                  onAddLikesViewsOverlay={() => {
                    handleAddLayer('likes_views');
                    showNotice('Live Likes & Views overlay added to scene.');
                  }}
                  onClose={() => setRightDockTab('inspector')}
                />
              )}
            </aside>
          </div>

          {/* Bottom Dock: Web Audio Mixer */}
          <AudioMixerDock
            channels={audioChannels}
            audioEngine={audioEngine}
            monitorEnabled={monitorEnabled}
            onToggleMonitor={() => {
              const next = !monitorEnabled;
              setMonitorEnabled(next);
              audioEngine.setMonitorOutput(next);
            }}
            onVolumeChange={(id, volume) => {
              audioEngine.resume();
              setAudioChannels((prev) =>
                prev.map((c) => (c.id === id ? { ...c, volume } : c))
              );
            }}
            onToggleMute={(id) => {
              audioEngine.resume();
              setAudioChannels((prev) =>
                prev.map((c) => (c.id === id ? { ...c, muted: !c.muted } : c))
              );
            }}
            onToggleSolo={(id) => {
              audioEngine.resume();
              setAudioChannels((prev) =>
                prev.map((c) => (c.id === id ? { ...c, solo: !c.solo } : c))
              );
            }}
            onActivateChannel={handleActivateAudioChannel}
          />
      </div>

      {activeTab === 'destinations' && (
        <DestinationsView
          destinations={destinations}
          isLive={isLive}
          liveElapsedSec={liveElapsedSec}
          liveBitrateKbps={liveBitrateKbps}
          liveEncodedBytes={liveEncodedBytes}
          onToggleDestination={handleToggleDestination}
          onSoloDestination={handleSoloDestination}
          onConnectDestination={handleOpenConnectDestination}
          onConnectSocialBatch={handleOpenConnectSocialBatch}
          onUpdateDestination={(id, patch) =>
            setDestinations((prev) =>
              prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
            )
          }
          onAddCustomDestination={(preset?: WebsitePresetOption) =>
            setDestinations((prev) => [
              ...prev,
              {
                id: makeId('dest'),
                platform: preset?.platform || 'custom_rtmp',
                label: preset?.label || `Website Stream ${prev.length + 1}`,
                websiteUrl: preset?.websiteUrl || 'https://live.example.com',
                connectionMode: 'direct',
                enabled: true,
                ingestUrl: preset?.ingestUrl,
                streamTitle: 'DUBBLE CAST STUDIO Live Feed',
                category: 'Broadcast',
                orientation: preset?.orientation || 'auto',
                bitrateKbps: preset?.bitrateKbps || 4500,
                status: isLive ? 'live' : 'standby',
              },
            ])
          }
          onEnableMinFive={handleEnableMinFiveWebsites}
          onDeleteDestination={(id) =>
            setDestinations((prev) => prev.filter((d) => d.id !== id))
          }
          onToggleLive={handleToggleLive}
          onClose={() => setActiveTab('studio')}
        />
      )}

      {activeTab === 'overlays' && (
        <OverlaysView
          activeSceneName={editableScene?.name || 'Active Scene'}
          onInsertOverlay={handleInsertOverlay}
          onClose={() => setActiveTab('studio')}
        />
      )}

      {activeTab === 'recordings' && (
        <RecordingsView
          recordings={recordings}
          onDeleteRecording={(id) => {
            const target = recordings.find((r) => r.id === id);
            if (target) URL.revokeObjectURL(target.url);
            setRecordings((prev) => prev.filter((r) => r.id !== id));
          }}
          onGoToStudio={() => setActiveTab('studio')}
        />
      )}

      <StreamSettingsModal
        open={settingsOpen}
        settings={encoder}
        onChange={setEncoder}
        onClose={() => setSettingsOpen(false)}
      />

      <GoLiveConfirmModal
        open={goLiveConfirmOpen}
        scenes={scenes}
        programSceneId={programSceneId}
        orientation={orientation}
        encoder={encoder}
        destinations={destinations}
        audioChannels={audioChannels}
        mediaRegistry={mediaRegistry}
        audioEngine={audioEngine}
        onToggleDestination={handleToggleDestination}
        onSoloDestination={handleSoloDestination}
        onConnectDestination={handleOpenConnectDestination}
        onUpdateDestinationTitle={(id, streamTitle) =>
          setDestinations((prev) =>
            prev.map((d) => (d.id === id ? { ...d, streamTitle } : d))
          )
        }
        onEnableMinFive={handleEnableMinFiveWebsites}
        onConfirmGoLive={handleConfirmGoLive}
        onClose={() => setGoLiveConfirmOpen(false)}
      />
      <ConnectPlatformModal
        open={Boolean(connectModalDestination) || connectBatchOpen}
        destination={connectModalDestination}
        batchDestinations={connectBatchOpen ? socialBatchDestinations : undefined}
        onAcceptSingle={handleAcceptConnectSingle}
        onAcceptBatch={handleAcceptConnectBatch}
        onDisconnectSingle={handleDisconnectSingle}
        onClose={() => {
          setConnectModalDestId(null);
          setConnectBatchOpen(false);
        }}
      />
      <ConnectPhoneModal
        open={connectPhoneModalOpen}
        remotePhone={remotePhone}
        onClose={() => setConnectPhoneModalOpen(false)}
        onRegenerateCode={handleRegeneratePhoneCode}
        onCopyPairLink={handleCopyPairLink}
        onSendPhoneControl={handleSendPhoneControl}
        onJoinAsSender={handleJoinAsPhoneSender}
        onEnsureRemoteLayer={() => {
          ensureRemotePhoneLayer();
          showNotice('2nd Phone Camera source ready in scene.');
        }}
      />

      <OfflineIndicator />

      <div
        ref={hiddenVideoHostRef}
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 w-1 h-1 opacity-0 pointer-events-none overflow-hidden"
      />
    </div>
  );
}
