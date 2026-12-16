import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Globe,
  Link2Off,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { StreamDestination, StreamPlatform } from '../types/studio';

interface ConnectPlatformModalProps {
  open: boolean;
  destination: StreamDestination | null;
  batchDestinations?: StreamDestination[];
  onAcceptSingle: (
    id: string,
    payload: {
      accountHandle: string;
      audienceVisibility: 'public' | 'followers' | 'unlisted';
    }
  ) => void;
  onAcceptBatch?: (
    items: Array<{
      id: string;
      accountHandle: string;
      audienceVisibility: 'public' | 'followers' | 'unlisted';
    }>
  ) => void;
  onDisconnectSingle: (id: string) => void;
  onClose: () => void;
}

const PLATFORM_META: Record<
  StreamPlatform,
  { accent: string; defaultHandle: string; accountType: string; domain: string }
> = {
  facebook: {
    accent: '#3B82F6',
    defaultHandle: 'Dubble Cast Page',
    accountType: 'Facebook Page / Profile',
    domain: 'facebook.com/live',
  },
  tiktok: {
    accent: '#EC4899',
    defaultHandle: '@dubblecast.live',
    accountType: 'TikTok Creator Account',
    domain: 'tiktok.com/live',
  },
  youtube: {
    accent: '#EF4444',
    defaultHandle: '@DubbleCastStudio',
    accountType: 'YouTube Channel',
    domain: 'studio.youtube.com',
  },
  instagram: {
    accent: '#F43F5E',
    defaultHandle: '@dubblecast.ig',
    accountType: 'Instagram Professional',
    domain: 'instagram.com/live',
  },
  twitch: {
    accent: '#8B5CF6',
    defaultHandle: 'dubblecast_tv',
    accountType: 'Twitch Channel',
    domain: 'dashboard.twitch.tv',
  },
  kick: {
    accent: '#22C55E',
    defaultHandle: 'dubblecast',
    accountType: 'Kick Channel',
    domain: 'kick.com',
  },
  x_live: {
    accent: '#E2E8F0',
    defaultHandle: '@dubblecast',
    accountType: 'X Media Studio',
    domain: 'studio.x.com',
  },
  linkedin: {
    accent: '#0EA5E9',
    defaultHandle: 'Dubble Cast Studio',
    accountType: 'LinkedIn Live Profile',
    domain: 'linkedin.com/video/live',
  },
  rumble: {
    accent: '#84CC16',
    defaultHandle: 'DubbleCast',
    accountType: 'Rumble Channel',
    domain: 'rumble.com',
  },
  custom_rtmp: {
    accent: '#94A3B8',
    defaultHandle: 'Direct Web Feed',
    accountType: 'Website Destination',
    domain: 'live.example.com',
  },
};

export const ConnectPlatformModal: React.FC<ConnectPlatformModalProps> = ({
  open,
  destination,
  batchDestinations,
  onAcceptSingle,
  onAcceptBatch,
  onDisconnectSingle,
  onClose,
}) => {
  const isBatchMode = !destination && Boolean(batchDestinations && batchDestinations.length > 0);

  const [accountHandle, setAccountHandle] = useState('');
  const [audienceVisibility, setAudienceVisibility] = useState<
    'public' | 'followers' | 'unlisted'
  >('public');
  const [selectedBatchIds, setSelectedBatchIds] = useState<Record<string, boolean>>({});
  const [batchHandles, setBatchHandles] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (destination) {
      const meta = PLATFORM_META[destination.platform] || PLATFORM_META.custom_rtmp;
      setAccountHandle(destination.accountHandle || meta.defaultHandle);
      setAudienceVisibility(destination.audienceVisibility || 'public');
    } else if (batchDestinations && batchDestinations.length > 0) {
      const initSelected: Record<string, boolean> = {};
      const initHandles: Record<string, string> = {};
      batchDestinations.forEach((d) => {
        const meta = PLATFORM_META[d.platform] || PLATFORM_META.custom_rtmp;
        initSelected[d.id] = true;
        initHandles[d.id] = d.accountHandle || meta.defaultHandle;
      });
      setSelectedBatchIds(initSelected);
      setBatchHandles(initHandles);
      setAudienceVisibility('public');
    }
  }, [open, destination, batchDestinations]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || (!destination && !isBatchMode)) return null;

  const singleMeta = destination
    ? PLATFORM_META[destination.platform] || PLATFORM_META.custom_rtmp
    : PLATFORM_META.custom_rtmp;

  const handleConfirmSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination) return;
    const cleanHandle = accountHandle.trim() || singleMeta.defaultHandle;
    onAcceptSingle(destination.id, {
      accountHandle: cleanHandle,
      audienceVisibility,
    });
  };

  const handleConfirmBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchDestinations || !onAcceptBatch) return;
    const items = batchDestinations
      .filter((d) => selectedBatchIds[d.id])
      .map((d) => {
        const meta = PLATFORM_META[d.platform] || PLATFORM_META.custom_rtmp;
        return {
          id: d.id,
          accountHandle: (batchHandles[d.id] || '').trim() || meta.defaultHandle,
          audienceVisibility,
        };
      });
    if (items.length === 0) return;
    onAcceptBatch(items);
  };

  const selectedBatchCount = batchDestinations
    ? batchDestinations.filter((d) => selectedBatchIds[d.id]).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-platform-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#131720] border border-[#262E3F] rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#0B0E14] border-b border-[#262E3F]">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{
                backgroundColor: destination ? singleMeta.accent : '#3B82F6',
              }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="connect-platform-title"
                className="font-display text-sm font-bold text-[#F8FAFC] truncate"
              >
                {destination
                  ? `Connect ${destination.label}`
                  : 'Connect Social Platforms'}
              </h2>
              <p className="text-[11px] text-[#94A3B8] truncate">
                Direct In-App Permission Prompt · No RTMP Required
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#94A3B8] hover:text-white rounded-md hover:bg-[#1B212E] transition-colors"
            aria-label="Close connection prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {destination ? (
          <form onSubmit={handleConfirmSingle} className="p-5 space-y-4">
            <div className="bg-[#0B0E14] border border-[#262E3F] rounded-lg p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Allow DUBBLE CAST STUDIO to access {destination.label}?
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Accept this prompt to link your {singleMeta.accountType} directly in the app and switch your stream ON or OFF anytime—no RTMP server or stream key needed.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  {singleMeta.accountType}
                </label>
                <input
                  type="text"
                  value={accountHandle}
                  onChange={(e) => setAccountHandle(e.target.value)}
                  placeholder={singleMeta.defaultHandle}
                  className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Default Stream Privacy
                </label>
                <select
                  value={audienceVisibility}
                  onChange={(e) =>
                    setAudienceVisibility(
                      e.target.value as 'public' | 'followers' | 'unlisted'
                    )
                  }
                  className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="public">Public (Everyone)</option>
                  <option value="followers">Followers / Friends</option>
                  <option value="unlisted">Unlisted / Test</option>
                </select>
              </div>
            </div>

            <div className="bg-[#0B0E14] border border-[#262E3F] rounded-lg p-3.5 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8] block">
                Permissions Accepted When Connecting
              </span>
              <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Direct in-app video &amp; stereo audio stream (Zero RTMP)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Instant ON / OFF / Solo switching while live</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Sync live comments, likes &amp; viewer counter</span>
                </li>
              </ul>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8] px-1">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-blue-400" />
                <span>{destination.websiteUrl || singleMeta.domain}</span>
              </span>
              <span className="flex items-center gap-1 text-emerald-400">
                <Lock className="w-3 h-3" />
                <span>No RTMP Needed</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#262E3F]">
              {destination.accountConnected ? (
                <button
                  type="button"
                  onClick={() => onDisconnectSingle(destination.id)}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#F43F5E] hover:bg-[#F43F5E]/10 border border-[#F43F5E]/40 rounded-lg transition-colors"
                >
                  <Link2Off className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white bg-[#0B0E14] hover:bg-[#1B212E] border border-[#262E3F] rounded-lg transition-colors"
                >
                  Decline
                </button>
              )}

              <button
                type="submit"
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors ml-auto"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {destination.accountConnected
                    ? 'Save Connection'
                    : `Allow & Connect ${destination.label}`}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleConfirmBatch} className="p-5 space-y-4">
            <div className="bg-[#0B0E14] border border-[#262E3F] rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Accept In-App Connection Prompt for Facebook, TikTok, YouTube &amp; Instagram
                </span>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Allow DUBBLE CAST STUDIO to stream directly to your selected social websites with zero RTMP setup.
              </p>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {batchDestinations?.map((dest) => {
                const meta = PLATFORM_META[dest.platform] || PLATFORM_META.custom_rtmp;
                const checked = Boolean(selectedBatchIds[dest.id]);
                return (
                  <div
                    key={dest.id}
                    className={`p-3 rounded-lg border transition-colors ${
                      checked
                        ? 'bg-[#0B0E14] border-blue-500/50'
                        : 'bg-[#0B0E14]/50 border-[#262E3F] opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedBatchIds((prev) => ({
                              ...prev,
                              [dest.id]: e.target.checked,
                            }))
                          }
                          className="rounded border-[#334155] bg-[#131720] accent-emerald-500"
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.accent }}
                        />
                        <span className="text-xs font-semibold text-[#F8FAFC]">
                          {dest.label}
                        </span>
                      </label>
                      <span className="text-[11px] text-emerald-400">
                        {dest.accountConnected ? 'Already Connected' : 'Direct In-App'}
                      </span>
                    </div>

                    {checked && (
                      <input
                        type="text"
                        value={batchHandles[dest.id] || ''}
                        onChange={(e) =>
                          setBatchHandles((prev) => ({
                            ...prev,
                            [dest.id]: e.target.value,
                          }))
                        }
                        placeholder={meta.defaultHandle}
                        className="mt-2 w-full bg-[#131720] border border-[#262E3F] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#262E3F]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white bg-[#0B0E14] hover:bg-[#1B212E] border border-[#262E3F] rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={selectedBatchCount === 0}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg transition-colors"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Allow &amp; Connect ({selectedBatchCount})</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
