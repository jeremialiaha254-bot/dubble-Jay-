import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Smartphone,
  SwitchCamera,
  Video,
  VideoOff,
} from 'lucide-react';

interface PhoneCameraSenderViewProps {
  roomId: string;
  onExitSenderMode: () => void;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export const PhoneCameraSenderView: React.FC<PhoneCameraSenderViewProps> = ({
  roomId,
  onExitSenderMode,
}) => {
  const normalizedRoom = roomId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const [deviceLabel, setDeviceLabel] = useState(() => {
    if (typeof navigator === 'undefined') return 'Mobile Camera';
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) return 'iPhone Camera';
    if (/iPad/i.test(ua)) return 'iPad Camera';
    if (/Android/i.test(ua)) return 'Android Phone';
    return 'Second Device Cam';
  });

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [audioMuted, setAudioMuted] = useState(false);
  const [videoPaused, setVideoPaused] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [hostPresent, setHostPresent] = useState(false);
  const [rtcState, setRtcState] = useState<string>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const hostPresentRef = useRef(false);
  const facingRef = useRef(facingMode);
  const mutedRef = useRef(audioMuted);
  const pausedRef = useRef(videoPaused);
  const labelRef = useRef(deviceLabel);

  hostPresentRef.current = hostPresent;
  facingRef.current = facingMode;
  mutedRef.current = audioMuted;
  pausedRef.current = videoPaused;
  labelRef.current = deviceLabel;

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }, []);

  const broadcastStatus = useCallback(() => {
    sendSignal({
      type: 'phone-status',
      deviceLabel: labelRef.current,
      facingMode: facingRef.current,
      audioMuted: mutedRef.current,
      videoPaused: pausedRef.current,
    });
  }, [sendSignal]);

  const closePeerConnection = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    pendingIceRef.current = [];
    setRtcState('idle');
  }, []);

  const createOfferAndSend = useCallback(async () => {
    const stream = streamRef.current;
    if (!stream || !hostPresentRef.current) return;

    closePeerConnection();
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pcRef.current = pc;
    setRtcState('connecting');

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal({
          type: 'ice-candidate',
          candidate: ev.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      setRtcState(pc.connectionState);
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal({
        type: 'offer',
        sdp: pc.localDescription,
        deviceLabel: labelRef.current,
        facingMode: facingRef.current,
      });
      broadcastStatus();
    } catch {
      setErrorMsg('Failed to start WebRTC stream.');
      setRtcState('failed');
    }
  }, [closePeerConnection, sendSignal, broadcastStatus]);

  const startLocalCamera = useCallback(
    async (targetFacing: 'user' | 'environment') => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMsg('Camera access requires HTTPS or a supported mobile browser.');
        return;
      }

      setErrorMsg(null);
      const oldStream = streamRef.current;
      if (oldStream) {
        oldStream.getVideoTracks().forEach((t) => t.stop());
      }

      const candidates: MediaStreamConstraints[] = [
        {
          video: { facingMode: { exact: targetFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: !oldStream ? { echoCancellation: true, noiseSuppression: true } : false,
        },
        {
          video: { facingMode: { ideal: targetFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: !oldStream ? true : false,
        },
        { video: { facingMode: targetFacing }, audio: false },
        { video: true, audio: false },
      ];

      let nextStream: MediaStream | null = null;
      let errName = '';
      for (const c of candidates) {
        try {
          nextStream = await navigator.mediaDevices.getUserMedia(c);
          break;
        } catch (err) {
          errName = err instanceof Error ? err.name : '';
          if (errName === 'NotAllowedError' || errName === 'SecurityError') break;
        }
      }

      if (!nextStream) {
        setErrorMsg(
          errName === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera & mic access in browser settings.'
            : 'Unable to open camera on this device.'
        );
        return;
      }

      // Preserve existing audio track across lens flips so mic stays uninterrupted
      if (oldStream && oldStream.getAudioTracks().length > 0 && nextStream.getAudioTracks().length === 0) {
        oldStream.getAudioTracks().forEach((t) => nextStream!.addTrack(t));
      }

      const newVideoTrack = nextStream.getVideoTracks()[0];
      const newAudioTrack = nextStream.getAudioTracks()[0];
      if (newVideoTrack) {
        newVideoTrack.enabled = !pausedRef.current;
      }
      if (newAudioTrack) {
        newAudioTrack.enabled = !mutedRef.current;
      }

      streamRef.current = nextStream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = nextStream;
        previewVideoRef.current.play().catch(() => {});
      }

      const resolvedFacing =
        newVideoTrack?.getSettings()?.facingMode === 'user'
          ? 'user'
          : newVideoTrack?.getSettings()?.facingMode === 'environment'
          ? 'environment'
          : targetFacing;
      setFacingMode(resolvedFacing);
      facingRef.current = resolvedFacing;
      setCameraActive(true);

      // Hot-swap video track inside existing RTCPeerConnection if active
      const pc = pcRef.current;
      if (pc && newVideoTrack && pc.connectionState !== 'closed') {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(newVideoTrack).catch(() => {});
          broadcastStatus();
          return;
        }
      }

      if (hostPresentRef.current) {
        createOfferAndSend();
      }
    },
    [broadcastStatus, createOfferAndSend]
  );

  const handleFlipLens = useCallback(() => {
    const next: 'user' | 'environment' = facingRef.current === 'environment' ? 'user' : 'environment';
    startLocalCamera(next);
  }, [startLocalCamera]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setAudioMuted(nextMuted);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    sendSignal({
      type: 'phone-status',
      deviceLabel: labelRef.current,
      facingMode: facingRef.current,
      audioMuted: nextMuted,
      videoPaused: pausedRef.current,
    });
  }, [sendSignal]);

  const handleToggleVideoPause = useCallback(() => {
    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    setVideoPaused(nextPaused);
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !nextPaused;
    });
    sendSignal({
      type: 'phone-status',
      deviceLabel: labelRef.current,
      facingMode: facingRef.current,
      audioMuted: mutedRef.current,
      videoPaused: nextPaused,
    });
  }, [sendSignal]);

  // Connect WebSocket signaling room as 'phone'
  useEffect(() => {
    if (!normalizedRoom) return;
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const connectWs = () => {
      if (disposed) return;
      setWsStatus('connecting');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/phone-sync`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        ws.send(
          JSON.stringify({
            type: 'join',
            roomId: normalizedRoom,
            role: 'phone',
            deviceLabel: labelRef.current,
          })
        );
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
          const present = Boolean(msg.hostPresent);
          setHostPresent(present);
          hostPresentRef.current = present;
          if (present && streamRef.current) {
            createOfferAndSend();
          }
        } else if (type === 'peer-joined' && msg.role === 'host') {
          setHostPresent(true);
          hostPresentRef.current = true;
          if (streamRef.current) {
            createOfferAndSend();
          }
        } else if (type === 'peer-left' && msg.role === 'host') {
          setHostPresent(false);
          hostPresentRef.current = false;
          closePeerConnection();
        } else if (type === 'answer' && msg.sdp && pcRef.current) {
          try {
            await pcRef.current.setRemoteDescription(
              new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit)
            );
            for (const cand of pendingIceRef.current) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            pendingIceRef.current = [];
          } catch {
            // ignore stale SDP
          }
        } else if (type === 'ice-candidate' && msg.candidate && pcRef.current) {
          const cand = msg.candidate as RTCIceCandidateInit;
          if (pcRef.current.remoteDescription) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          } else {
            pendingIceRef.current.push(cand);
          }
        } else if (type === 'phone-control') {
          if (msg.action === 'flip-camera') {
            handleFlipLens();
          } else if (msg.action === 'toggle-mute') {
            handleToggleMute();
          } else if (msg.action === 'toggle-video') {
            handleToggleVideoPause();
          } else if (msg.action === 'disconnect') {
            closePeerConnection();
            streamRef.current?.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
            setCameraActive(false);
            onExitSenderMode();
          }
        }
      };

      ws.onclose = () => {
        setWsStatus('disconnected');
        if (!disposed) {
          reconnectTimer = setTimeout(connectWs, 2500);
        }
      };
    };

    connectWs();
    pingTimer = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20000);

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      closePeerConnection();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [
    normalizedRoom,
    closePeerConnection,
    createOfferAndSend,
    handleFlipLens,
    handleToggleMute,
    handleToggleVideoPause,
    onExitSenderMode,
  ]);

  // Auto-request camera on mount
  useEffect(() => {
    startLocalCamera('environment');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isStreamingLive = rtcState === 'connected';

  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#E6EAF2] flex flex-col">
      {/* Header Bar */}
      <header className="flex items-center justify-between gap-3 px-4 py-3 bg-[#131720] border-b border-[#262E3F]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExitSenderMode}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#0B0E14] hover:bg-[#1B212E] text-[#CBD5E1] hover:text-white rounded-lg border border-[#262E3F] shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Studio</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
              <span className="font-display text-sm font-semibold text-white truncate">
                2nd Phone Camera
              </span>
            </div>
            <div className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
              ROOM {normalizedRoom} ·{' '}
              {wsStatus === 'connected'
                ? hostPresent
                  ? isStreamingLive
                    ? 'LIVE TO STUDIO'
                    : 'LINKING VIDEO...'
                  : 'WAITING FOR STUDIO'
                : 'CONNECTING SERVER...'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isStreamingLive
                ? 'bg-emerald-400 animate-pulse'
                : hostPresent
                ? 'bg-amber-400 animate-pulse'
                : 'bg-[#64748B]'
            }`}
          />
          <span className="text-xs font-medium text-white">
            {isStreamingLive ? 'On Air' : hostPresent ? 'Pairing' : 'Standby'}
          </span>
        </div>
      </header>

      {/* Main Camera Viewfinder */}
      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-5 gap-4">
        <div className="relative w-full max-w-xl aspect-video sm:aspect-video bg-[#06080C] border border-[#262E3F] rounded-xl overflow-hidden flex items-center justify-center">
          <video
            ref={previewVideoRef}
            muted
            autoPlay
            playsInline
            className={`w-full h-full object-cover ${
              facingMode === 'user' ? '-scale-x-100' : ''
            } ${videoPaused ? 'opacity-25' : ''}`}
          />

          {!cameraActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0B0E14]/90">
              <Radio className="w-8 h-8 text-blue-400 mb-3" aria-hidden="true" />
              <p className="text-sm font-semibold text-white mb-1">
                {errorMsg || 'Tap Start Camera to Stream to Studio'}
              </p>
              <button
                type="button"
                onClick={() => startLocalCamera(facingMode)}
                className="mt-3 px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
              >
                Start Phone Camera
              </button>
            </div>
          )}

          {videoPaused && cameraActive && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="px-3 py-1.5 text-xs font-semibold bg-[#0B0E14]/85 border border-amber-500 text-amber-300 rounded-lg">
                Video Paused
              </span>
            </div>
          )}
        </div>

        {/* Camera Controls */}
        <div className="w-full max-w-xl bg-[#131720] border border-[#262E3F] rounded-xl p-3.5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleFlipLens}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold bg-[#1B212E] hover:bg-[#262E3F] text-white rounded-lg border border-[#334155] transition-colors"
            >
              <SwitchCamera className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span>{facingMode === 'environment' ? 'Back Lens' : 'Front Lens'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                audioMuted
                  ? 'bg-[#E11D48]/20 border-[#E11D48] text-[#FDA4AF]'
                  : 'bg-[#1B212E] border-[#334155] text-white hover:bg-[#262E3F]'
              }`}
            >
              {audioMuted ? (
                <>
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                  <span>Mic Off</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span>Mic On</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleVideoPause}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                videoPaused
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                  : 'bg-[#1B212E] border-[#334155] text-white hover:bg-[#262E3F]'
              }`}
            >
              {videoPaused ? (
                <>
                  <VideoOff className="w-4 h-4" aria-hidden="true" />
                  <span>Paused</span>
                </>
              ) : (
                <>
                  <Video className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  <span>Cam Live</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (streamRef.current) {
                  createOfferAndSend();
                } else {
                  startLocalCamera(facingMode);
                }
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reconnect</span>
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <label htmlFor="phone-device-label" className="text-xs text-[#94A3B8] shrink-0">
              Device Name
            </label>
            <input
              id="phone-device-label"
              type="text"
              value={deviceLabel}
              onChange={(e) => {
                const next = e.target.value.slice(0, 48);
                setDeviceLabel(next);
                labelRef.current = next;
              }}
              onBlur={broadcastStatus}
              className="flex-1 bg-[#0B0E14] border border-[#262E3F] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </main>
    </div>
  );
};
