import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Globe, Link2, Plus, Radio, Settings2, Trash2, X, Zap } from 'lucide-react';
import { StreamDestination, StreamPlatform } from '../types/studio';

export interface WebsitePresetOption {
  platform: StreamPlatform;
  label: string;
  websiteUrl: string;
  ingestUrl?: string;
  orientation: StreamDestination['orientation'];
  bitrateKbps: number;
}

export const EXTRA_WEBSITE_PRESETS: WebsitePresetOption[] = [
  {
    platform: 'instagram',
    label: 'Instagram Live',
    websiteUrl: 'https://www.instagram.com/live',
    orientation: 'portrait',
    bitrateKbps: 3500,
  },
  {
    platform: 'x_live',
    label: 'X / Twitter Live',
    websiteUrl: 'https://studio.x.com',
    orientation: 'landscape',
    bitrateKbps: 4500,
  },
  {
    platform: 'linkedin',
    label: 'LinkedIn Live',
    websiteUrl: 'https://www.linkedin.com/video/live',
    orientation: 'landscape',
    bitrateKbps: 4500,
  },
  {
    platform: 'rumble',
    label: 'Rumble',
    websiteUrl: 'https://rumble.com',
    orientation: 'landscape',
    bitrateKbps: 5000,
  },
];

interface DestinationsViewProps {
  destinations: StreamDestination[];
  isLive: boolean;
  liveElapsedSec: number;
  liveBitrateKbps: number;
  liveEncodedBytes: number;
  onToggleDestination: (id: string) => void;
  onSoloDestination?: (id: string) => void;
  onConnectDestination?: (id: string) => void;
  onConnectSocialBatch?: () => void;
  onUpdateDestination: (id: string, patch: Partial<StreamDestination>) => void;
  onAddCustomDestination: (preset?: WebsitePresetOption) => void;
  onEnableMinFive: () => void;
  onDeleteDestination: (id: string) => void;
  onToggleLive: () => void;
  onClose?: () => void;
}

const PLATFORM_LABELS: Record<StreamPlatform, string> = {
  youtube: 'YouTube Live',
  twitch: 'Twitch',
  kick: 'Kick',
  tiktok: 'TikTok Live',
  facebook: 'Facebook Live',
  instagram: 'Instagram Live',
  x_live: 'X / Twitter Live',
  linkedin: 'LinkedIn Live',
  rumble: 'Rumble',
  custom_rtmp: 'Custom Website',
};

const PLATFORM_ACCENTS: Record<StreamPlatform, string> = {
  youtube: '#EF4444',
  twitch: '#8B5CF6',
  kick: '#22C55E',
  tiktok: '#EC4899',
  facebook: '#3B82F6',
  instagram: '#F43F5E',
  x_live: '#E2E8F0',
  linkedin: '#0EA5E9',
  rumble: '#84CC16',
  custom_rtmp: '#94A3B8',
};

function formatElapsed(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return [hrs, mins, rem].map((n) => String(n).padStart(2, '0')).join(':');
}

export const DestinationsView: React.FC<DestinationsViewProps> = ({
  destinations,
  isLive,
  liveElapsedSec,
  liveBitrateKbps,
  liveEncodedBytes,
  onToggleDestination,
  onSoloDestination,
  onConnectDestination,
  onConnectSocialBatch,
  onUpdateDestination,
  onAddCustomDestination,
  onEnableMinFive,
  onDeleteDestination,
  onToggleLive,
  onClose,
}) => {
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [showRtmpIds, setShowRtmpIds] = useState<Record<string, boolean>>({});
  const enabledCount = destinations.filter((d) => d.enabled).length;
  const totalBitrate = destinations
    .filter((d) => d.enabled)
    .reduce((sum, d) => sum + d.bitrateKbps, 0);

  const toggleReveal = (id: string) => {
    setRevealedKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleOptionalRtmp = (id: string) => {
    setShowRtmpIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0E14] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#262E3F]">
          <div>
            <h1 className="font-display text-xl font-bold text-[#F8FAFC]">
              Direct Multi-Website Streaming
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Switch websites on or off directly inside the app — no RTMP server or stream key needed.{' '}
              <span className="font-mono text-[#E6EAF2] tabular-nums">
                {isLive
                  ? `LIVE ${formatElapsed(liveElapsedSec)} · ${enabledCount} websites · ${liveBitrateKbps} kbps · ${(liveEncodedBytes / (1024 * 1024)).toFixed(2)} MB`
                  : `${enabledCount} / ${destinations.length} websites active · ${(totalBitrate / 1000).toFixed(1)} Mbps combined`}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {enabledCount < 5 && (
              <button
                type="button"
                onClick={onEnableMinFive}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/50 rounded-lg transition-colors whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Enable 5 Websites</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onAddCustomDestination()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#131720] hover:bg-[#1B212E] text-[#E6EAF2] border border-[#262E3F] rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Website</span>
            </button>
            <button
              type="button"
              onClick={onToggleLive}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                isLive
                  ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>{isLive ? 'Stop Multi-Stream' : `Go Live (${enabledCount} Sites)`}</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#131720] hover:bg-[#1B212E] text-[#CBD5E1] hover:text-white border border-[#262E3F] rounded-lg transition-colors whitespace-nowrap"
                aria-label="Close websites view"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            )}
          </div>
        </div>

        {/* Direct In-App Website Switcher Bar */}
        <div className="bg-[#131720] border border-[#262E3F] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#F8FAFC]">
                Direct In-App Website Switcher
              </span>
              <span className="text-[11px] text-[#94A3B8]">
                Click a website to switch ON/OFF, or click Connect to accept the in-app prompt (no RTMP).
              </span>
            </div>
            <div className="flex items-center gap-2">
              {onConnectSocialBatch && (
                <button
                  type="button"
                  onClick={onConnectSocialBatch}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/50 rounded-md transition-colors"
                >
                  <Link2 className="w-3 h-3" />
                  <span>Connect FB · TikTok · YT · IG</span>
                </button>
              )}
              <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
                {enabledCount} / {destinations.length} ON
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {destinations.map((dest) => (
              <div
                key={dest.id}
                className={`inline-flex items-center rounded-lg border overflow-hidden transition-colors ${
                  dest.enabled
                    ? isLive
                      ? 'bg-emerald-600/20 border-emerald-500/60 text-emerald-200'
                      : 'bg-blue-600/20 border-blue-500/60 text-white'
                    : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleDestination(dest.id)}
                  aria-pressed={dest.enabled}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium hover:text-white transition-colors"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: dest.enabled
                        ? PLATFORM_ACCENTS[dest.platform]
                        : '#475569',
                    }}
                  />
                  <span>{dest.label}</span>
                  <span className="text-[10px] font-mono uppercase opacity-85">
                    {dest.enabled ? (isLive ? 'LIVE' : 'ON') : 'OFF'}
                  </span>
                </button>
                {onConnectDestination && (
                  <button
                    type="button"
                    onClick={() => onConnectDestination(dest.id)}
                    className={`px-2 py-1.5 text-[11px] font-semibold border-l transition-colors ${
                      dest.accountConnected
                        ? 'border-emerald-500/30 text-emerald-300 bg-emerald-600/15 hover:bg-emerald-600/25'
                        : 'border-[#262E3F] text-blue-300 bg-blue-600/15 hover:bg-blue-600/30'
                    }`}
                  >
                    {dest.accountConnected ? 'Connected' : 'Connect'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Quick Add Additional Websites */}
        <div className="flex flex-wrap items-center gap-2 bg-[#131720] border border-[#262E3F] rounded-xl px-4 py-3">
          <span className="text-xs font-medium text-[#94A3B8] mr-1">
            Quick Add Website:
          </span>
          {EXTRA_WEBSITE_PRESETS.map((preset) => (
            <button
              key={preset.platform}
              type="button"
              onClick={() => onAddCustomDestination(preset)}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#0B0E14] hover:bg-[#1B212E] text-[#CBD5E1] hover:text-white border border-[#262E3F] rounded-md transition-colors"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: PLATFORM_ACCENTS[preset.platform] }}
              />
              <span>+ {preset.label}</span>
            </button>
          ))}
        </div>

        {/* Destinations List */}
        <div className="space-y-4">
          {destinations.map((dest) => {
            const isKeyShown = Boolean(revealedKeys[dest.id]);
            const isRtmpOpen = Boolean(showRtmpIds[dest.id]);
            const isRtmpMode = dest.connectionMode === 'rtmp';
            const statusText =
              isLive && dest.enabled
                ? dest.status === 'connecting'
                  ? 'Switching Live...'
                  : `Live (${formatElapsed(liveElapsedSec)})`
                : dest.enabled
                ? 'Ready (Direct In-App)'
                : 'Switched Off';

            const bitrateDisplay =
              isLive && dest.enabled && liveBitrateKbps > 0
                ? `${liveBitrateKbps} kbps measured (${dest.bitrateKbps} target)`
                : `${dest.bitrateKbps} kbps target`;

            return (
              <div
                key={dest.id}
                className={`bg-[#131720] border rounded-xl p-5 space-y-4 transition-colors ${
                  dest.enabled ? 'border-[#334155]' : 'border-[#262E3F] opacity-80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: PLATFORM_ACCENTS[dest.platform] }}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                          {dest.label}
                        </h2>
                        <span className="text-xs text-[#64748B]">·</span>
                        <span className="text-xs text-[#94A3B8]">
                          {PLATFORM_LABELS[dest.platform]}
                        </span>
                        {dest.accountConnected ? (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-600/15 text-emerald-300 border border-emerald-500/40">
                            Connected{dest.accountHandle ? ` · ${dest.accountHandle}` : ''}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-600/15 text-blue-300 border border-blue-500/30">
                            {isRtmpMode ? 'Optional RTMP' : 'Direct In-App'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-0.5 font-mono tabular-nums">
                        Status: {statusText} · {bitrateDisplay} · {dest.orientation}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onConnectDestination && (
                      <button
                        type="button"
                        onClick={() => onConnectDestination(dest.id)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          dest.accountConnected
                            ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/25'
                            : 'bg-blue-600 hover:bg-blue-500 border-blue-500 text-white'
                        }`}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{dest.accountConnected ? 'Connected' : 'Connect'}</span>
                      </button>
                    )}

                    {onSoloDestination && (
                      <button
                        type="button"
                        onClick={() => onSoloDestination(dest.id)}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-[#0B0E14] border-[#262E3F] text-[#CBD5E1] hover:text-white hover:border-blue-500/60 transition-colors"
                        title={`Switch to only ${dest.label}`}
                      >
                        Switch Only
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleDestination(dest.id)}
                      role="switch"
                      aria-checked={dest.enabled}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                        dest.enabled
                          ? 'bg-emerald-600/15 border-emerald-500/50 text-emerald-400 hover:bg-emerald-600/25'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {dest.enabled ? 'Switch Off' : 'Switch On'}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleOptionalRtmp(dest.id)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        isRtmpOpen
                          ? 'bg-[#1B212E] border-blue-500/50 text-white'
                          : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
                      }`}
                      title="Optional RTMP server settings (not required)"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      <span>Optional RTMP</span>
                    </button>

                    {destinations.length > 5 && (
                      <button
                        type="button"
                        onClick={() => onDeleteDestination(dest.id)}
                        className="p-1.5 text-[#94A3B8] hover:text-[#F43F5E] rounded-lg hover:bg-[#1B212E] transition-colors"
                        aria-label={`Remove ${dest.label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#262E3F]">
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Website Name
                    </label>
                    <input
                      type="text"
                      value={dest.label}
                      onChange={(e) =>
                        onUpdateDestination(dest.id, { label: e.target.value })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-xs text-[#94A3B8] mb-1">
                      <Globe className="w-3 h-3" aria-hidden="true" />
                      <span>Website URL</span>
                    </label>
                    <input
                      type="url"
                      value={dest.websiteUrl || ''}
                      placeholder="https://example.com/live"
                      onChange={(e) =>
                        onUpdateDestination(dest.id, { websiteUrl: e.target.value })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Orientation Target
                    </label>
                    <select
                      value={dest.orientation}
                      onChange={(e) =>
                        onUpdateDestination(dest.id, {
                          orientation: e.target.value as StreamDestination['orientation'],
                        })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="auto">Follow Studio Canvas</option>
                      <option value="landscape">16:9 Landscape</option>
                      <option value="portrait">9:16 Vertical</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Target Bitrate (kbps)
                    </label>
                    <input
                      type="number"
                      min={1500}
                      max={12000}
                      step={500}
                      value={dest.bitrateKbps}
                      onChange={(e) =>
                        onUpdateDestination(dest.id, {
                          bitrateKbps: Number(e.target.value) || 4500,
                        })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Broadcast Title
                    </label>
                    <input
                      type="text"
                      value={dest.streamTitle}
                      onChange={(e) =>
                        onUpdateDestination(dest.id, { streamTitle: e.target.value })
                      }
                      className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      In-App Connection &amp; Routing
                    </label>
                    <div className="flex items-center justify-between gap-2 bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5">
                      <span className="text-xs text-[#E6EAF2] truncate">
                        {dest.accountConnected
                          ? `Authorized directly as ${dest.accountHandle || dest.label} (No RTMP)`
                          : isRtmpMode
                          ? 'Optional RTMP override enabled'
                          : 'Direct In-App Switch (No RTMP needed)'}
                      </span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        {onConnectDestination && (
                          <button
                            type="button"
                            onClick={() => onConnectDestination(dest.id)}
                            className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                          >
                            {dest.accountConnected ? 'Manage' : 'Accept & Connect'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDestination(dest.id, {
                              connectionMode: isRtmpMode ? 'direct' : 'rtmp',
                            })
                          }
                          className="text-[11px] font-medium text-blue-400 hover:text-blue-300"
                        >
                          {isRtmpMode ? 'Use Direct' : 'RTMP Mode'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {isRtmpOpen && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-[#262E3F]">
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        Optional RTMP Ingest URL
                      </label>
                      <input
                        type="text"
                        value={dest.ingestUrl || ''}
                        placeholder="Optional — leave blank for direct in-app streaming"
                        onChange={(e) =>
                          onUpdateDestination(dest.id, { ingestUrl: e.target.value })
                        }
                        className="w-full bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        Optional Stream Key
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type={isKeyShown ? 'text' : 'password'}
                          value={dest.streamKey || ''}
                          placeholder="Not needed in Direct In-App mode"
                          onChange={(e) =>
                            onUpdateDestination(dest.id, { streamKey: e.target.value })
                          }
                          className="flex-1 bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => toggleReveal(dest.id)}
                          className="p-1.5 bg-[#0B0E14] border border-[#262E3F] text-[#94A3B8] hover:text-white rounded-lg"
                          aria-label={isKeyShown ? 'Hide stream key' : 'Reveal stream key'}
                        >
                          {isKeyShown ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-[#64748B] leading-relaxed">
          DUBBLE CAST STUDIO composites multi-layer video, live camera effects, and mixed stereo audio in real time and switches across 5+ websites directly inside the app without requiring RTMP setup.
        </p>
      </div>
    </div>
  );
};
