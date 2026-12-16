import React, { useEffect, useRef } from 'react';
import { Film, Headphones, Mic, MicOff, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { StudioAudioEngine } from '../audio/audioEngine';
import { AudioChannel } from '../types/studio';

interface AudioMixerDockProps {
  channels: AudioChannel[];
  audioEngine: StudioAudioEngine;
  monitorEnabled: boolean;
  onToggleMonitor: () => void;
  onVolumeChange: (channelId: string, volume: number) => void;
  onToggleMute: (channelId: string) => void;
  onToggleSolo: (channelId: string) => void;
  onActivateChannel: (channelId: string) => void;
}

export const AudioMixerDock: React.FC<AudioMixerDockProps> = ({
  channels,
  audioEngine,
  monitorEnabled,
  onToggleMonitor,
  onVolumeChange,
  onToggleMute,
  onToggleSolo,
  onActivateChannel,
}) => {
  const barRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dbRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const stateRef = useRef({ channels });
  stateRef.current = { channels };

  useEffect(() => {
    let rafId = 0;
    let lastDbUpdate = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const currentChannels = stateRef.current.channels;
      const anySolo = currentChannels.some((c) => c.solo);
      const shouldUpdateText = now - lastDbUpdate > 90;
      if (shouldUpdateText) lastDbUpdate = now;

      for (const ch of currentChannels) {
        const effectiveMuted = ch.muted || (anySolo && !ch.solo);
        const meter = audioEngine.getChannelMeter(ch.id);
        const pct = effectiveMuted ? 0 : Math.round(meter.peak * 100);

        const bar = barRefs.current[ch.id];
        if (bar) {
          bar.style.width = `${pct}%`;
          bar.style.backgroundColor =
            pct > 85 ? '#E11D48' : pct > 65 ? '#D97706' : '#16A34A';
        }

        if (shouldUpdateText) {
          const dbEl = dbRefs.current[ch.id];
          if (dbEl) {
            dbEl.textContent = effectiveMuted ? 'MUTE' : `${meter.db} dB`;
          }
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioEngine]);

  const anySolo = channels.some((c) => c.solo);

  return (
    <section className="bg-[#131720] border-t border-[#262E3F] px-3 sm:px-4 py-2 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-xs font-semibold text-[#E6EAF2]">
            Audio Mixer
          </h2>
          <span className="hidden sm:inline text-xs text-[#64748B]">
            Master bus routed to recording &amp; live output
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMonitor}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            monitorEnabled
              ? 'bg-blue-600/15 border-blue-500 text-white'
              : 'bg-[#0B0E14] border-[#262E3F] text-[#94A3B8] hover:text-white'
          }`}
          title="Monitor mixed audio locally through speakers/headphones"
        >
          <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{monitorEnabled ? 'Monitoring On' : 'Monitor Off'}</span>
        </button>
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          channels.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
        } gap-2.5`}
      >
        {channels.map((ch) => {
          const effectiveMuted = ch.muted || (anySolo && !ch.solo);

          return (
            <div
              key={ch.id}
              className="bg-[#0B0E14] border border-[#262E3F] rounded-lg px-3 py-2 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {ch.kind === 'mic' ? (
                    effectiveMuted ? (
                      <MicOff className="w-3.5 h-3.5 text-[#F43F5E] shrink-0" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                    )
                  ) : ch.kind === 'remote_phone' ? (
                    effectiveMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#F43F5E] shrink-0" />
                    ) : (
                      <Smartphone className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    )
                  ) : ch.kind === 'media' ? (
                    effectiveMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#F43F5E] shrink-0" />
                    ) : (
                      <Film className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                    )
                  ) : effectiveMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#F43F5E] shrink-0" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                  )}
                  <span className="text-xs font-medium text-[#E6EAF2] truncate">
                    {ch.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!ch.active && ch.kind !== 'media' && (
                    <button
                      type="button"
                      onClick={() => onActivateChannel(ch.id)}
                      className="px-2 py-0.5 text-[11px] font-medium bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 rounded transition-colors"
                    >
                      {ch.kind === 'mic'
                        ? 'Connect Mic'
                        : ch.kind === 'ambient_pad'
                        ? 'Start Pad'
                        : ch.kind === 'remote_phone'
                        ? 'Pair Phone'
                        : 'Attach'}
                    </button>
                  )}
                  {ch.kind === 'media' && !ch.active && (
                    <span className="text-[11px] text-[#64748B]">Standby</span>
                  )}
                  <span
                    ref={(el) => {
                      dbRefs.current[ch.id] = el;
                    }}
                    className="text-[11px] font-mono text-[#94A3B8] tabular-nums w-12 text-right"
                  >
                    {effectiveMuted ? 'MUTE' : '-60 dB'}
                  </span>
                </div>
              </div>

              {/* Peak Meter Bar */}
              <div className="h-2 w-full bg-[#161B26] rounded-sm overflow-hidden flex">
                <div
                  ref={(el) => {
                    barRefs.current[ch.id] = el;
                  }}
                  className="h-full"
                  style={{ width: '0%', backgroundColor: '#16A34A' }}
                />
              </div>

              {/* Gain Slider + Mute / Solo */}
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.02}
                  value={ch.volume}
                  onChange={(e) => onVolumeChange(ch.id, Number(e.target.value))}
                  aria-label={`${ch.name} volume`}
                  className="flex-1 studio-slider"
                />
                <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums w-9 text-right">
                  {Math.round(ch.volume * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => onToggleMute(ch.id)}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors ${
                    ch.muted
                      ? 'bg-[#E11D48] border-[#E11D48] text-white'
                      : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                  title="Mute channel"
                >
                  M
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSolo(ch.id)}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors ${
                    ch.solo
                      ? 'bg-amber-500 border-amber-500 text-black'
                      : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                  title="Solo channel"
                >
                  S
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
