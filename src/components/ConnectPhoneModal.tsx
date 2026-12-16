import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Mic,
  MicOff,
  PhoneOff,
  QrCode,
  RefreshCw,
  Smartphone,
  SwitchCamera,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { RemotePhoneState } from '../types/studio';

interface ConnectPhoneModalProps {
  open: boolean;
  remotePhone: RemotePhoneState;
  onClose: () => void;
  onRegenerateCode: () => void;
  onCopyPairLink: (url: string) => void;
  onSendPhoneControl: (action: 'flip-camera' | 'toggle-mute' | 'toggle-video' | 'disconnect') => void;
  onJoinAsSender: (roomCode: string) => void;
  onEnsureRemoteLayer: () => void;
}

export const ConnectPhoneModal: React.FC<ConnectPhoneModalProps> = ({
  open,
  remotePhone,
  onClose,
  onRegenerateCode,
  onCopyPairLink,
  onSendPhoneControl,
  onJoinAsSender,
  onEnsureRemoteLayer,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  const pairUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?connectPhone=${encodeURIComponent(
          remotePhone.roomId
        )}`
      : `?connectPhone=${remotePhone.roomId}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(pairUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#0B0E14',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, pairUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isConnected = remotePhone.status === 'connected';
  const isConnecting = remotePhone.status === 'connecting';

  const handleCopy = () => {
    onCopyPairLink(pairUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 4) return;
    onJoinAsSender(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-phone-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#131720] border border-[#262E3F] rounded-xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#262E3F]">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 id="connect-phone-title" className="font-display text-sm font-semibold text-white">
              Connect Another Phone Camera
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#1B212E]"
            aria-label="Close connect phone dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: Scan QR or Share Code from Studio Host */}
          <div className="bg-[#0B0E14] border border-[#262E3F] rounded-xl p-4 flex flex-col items-center text-center">
            <div className="flex items-center justify-between w-full mb-3">
              <span className="text-xs font-medium text-[#E6EAF2]">
                Step 1 · Scan on 2nd Phone
              </span>
              <span
                className={`text-[11px] font-medium tabular-nums ${
                  isConnected
                    ? 'text-emerald-400'
                    : isConnecting
                    ? 'text-amber-400'
                    : 'text-[#94A3B8]'
                }`}
              >
                {isConnected
                  ? 'Live Connected'
                  : isConnecting
                  ? 'Negotiating WebRTC...'
                  : 'Waiting for phone'}
              </span>
            </div>

            <div className="w-44 h-44 bg-white rounded-xl p-2 flex items-center justify-center mb-3 shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for pairing room ${remotePhone.roomId}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <QrCode className="w-16 h-16 text-[#0B0E14]" />
              )}
            </div>

            <div className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-[#131720] border border-[#262E3F] rounded-lg mb-2.5">
              <div className="text-left">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B]">
                  Pairing Code
                </div>
                <div className="font-mono text-base font-bold tracking-widest text-white tabular-nums">
                  {remotePhone.roomId}
                </div>
              </div>
              <button
                type="button"
                onClick={onRegenerateCode}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-white bg-[#1B212E] hover:bg-[#262E3F] rounded-md border border-[#334155] transition-colors"
                title="Generate a new pairing code"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>New Code</span>
              </button>
            </div>

            <div className="w-full flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Phone Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onEnsureRemoteLayer}
                className="py-2 px-3 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-[#E6EAF2] rounded-lg border border-[#334155] transition-colors"
                title="Make sure the 2nd Phone Camera source is on your active scene"
              >
                Add to Scene
              </button>
            </div>
          </div>

          {/* Right: Live Connected Phone Controls OR Join Another Studio */}
          <div className="flex flex-col justify-between gap-4">
            <div className="bg-[#0B0E14] border border-[#262E3F] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-semibold text-white">
                  Remote Phone Feed
                </h3>
                <span className="flex items-center gap-1.5 text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isConnected
                        ? 'bg-emerald-400 animate-pulse'
                        : isConnecting
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-[#475569]'
                    }`}
                  />
                  <span className="text-[#CBD5E1]">
                    {isConnected ? remotePhone.deviceLabel : 'Not paired'}
                  </span>
                </span>
              </div>

              {isConnected ? (
                <div className="space-y-2.5">
                  <div className="text-xs text-[#94A3B8]">
                    Lens:{' '}
                    <span className="text-white font-medium">
                      {remotePhone.facingMode === 'environment' ? 'Rear Camera' : 'Front Camera'}
                    </span>{' '}
                    · Audio routed to Mixer (`2nd Phone Audio`)
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSendPhoneControl('flip-camera')}
                      className="flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium bg-[#1B212E] hover:bg-[#262E3F] text-white rounded-lg border border-[#334155] transition-colors"
                    >
                      <SwitchCamera className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                      <span>Flip Lens</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSendPhoneControl('toggle-mute')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-lg border transition-colors ${
                        remotePhone.audioMuted
                          ? 'bg-[#E11D48]/15 border-[#E11D48] text-[#FDA4AF]'
                          : 'bg-[#1B212E] border-[#334155] text-white hover:bg-[#262E3F]'
                      }`}
                    >
                      {remotePhone.audioMuted ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mic Muted</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Mic Live</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSendPhoneControl('toggle-video')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-lg border transition-colors ${
                        remotePhone.videoPaused
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                          : 'bg-[#1B212E] border-[#334155] text-white hover:bg-[#262E3F]'
                      }`}
                    >
                      {remotePhone.videoPaused ? (
                        <>
                          <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Video Paused</span>
                        </>
                      ) : (
                        <>
                          <Video className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                          <span>Video Live</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSendPhoneControl('disconnect')}
                      className="flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium bg-[#1B212E] hover:bg-[#E11D48] text-[#E6EAF2] hover:text-white rounded-lg border border-[#334155] transition-colors"
                    >
                      <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Open the QR link on your second phone to stream its front or rear camera and mic
                  live over WebRTC into your studio canvas. All color filters, contrast/saturation
                  overlays, and square effects work on the second phone automatically.
                </p>
              )}
            </div>

            {/* Option for 2nd phone user who opened the app directly */}
            <form
              onSubmit={handleJoinSubmit}
              className="bg-[#0B0E14] border border-[#262E3F] rounded-xl p-4 space-y-2.5"
            >
              <div className="font-display text-xs font-semibold text-white">
                Holding the 2nd Phone?
              </div>
              <p className="text-xs text-[#94A3B8]">
                Enter the studio pairing code shown on your main device to send this phone&apos;s
                camera &amp; mic.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) =>
                    setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))
                  }
                  placeholder="Enter code (e.g. A7K9P2)"
                  className="flex-1 bg-[#131720] border border-[#262E3F] rounded-lg px-3 py-2 text-xs font-mono uppercase tracking-wider text-white placeholder:text-[#64748B] focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={joinCodeInput.trim().length < 4}
                  className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg transition-colors whitespace-nowrap"
                >
                  Send Cam
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
