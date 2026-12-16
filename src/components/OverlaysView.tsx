import React, { useState } from 'react';
import { Aperture, Eye, Globe, Heart, ListVideo, MessageSquare, Play, Plus, QrCode, X } from 'lucide-react';
import { OVERLAY_PRESETS } from '../data/defaultStudio';
import { OverlayPreset, SceneLayer } from '../types/studio';

interface OverlaysViewProps {
  activeSceneName: string;
  onInsertOverlay: (preset: OverlayPreset) => void;
  onClose?: () => void;
}

const CATEGORIES: { id: 'all' | OverlayPreset['category']; label: string }[] = [
  { id: 'all', label: 'All Overlays' },
  { id: 'media', label: 'Media' },
  { id: 'playlist', label: 'Playlist' },
  { id: 'text', label: 'Text' },
  { id: 'web', label: 'Web' },
  { id: 'lower_third', label: 'Lower Thirds' },
  { id: 'camera_fx', label: 'Camera FX' },
  { id: 'engagement', label: 'Likes & Views / Chat' },
  { id: 'timer', label: 'Timers & Clocks' },
  { id: 'badge', label: 'Badges' },
  { id: 'frame', label: 'Title Cards' },
];

const TOPICS: { id: 'all' | NonNullable<OverlayPreset['topic']>; label: string }[] = [
  { id: 'all', label: 'All Styles' },
  { id: 'news', label: 'Breaking News' },
  { id: 'studio', label: 'Studio Live' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'sports', label: 'Sports' },
  { id: 'creator', label: 'Podcast & Music' },
];

function renderLowerThirdPreview(tpl: Omit<SceneLayer, 'id'>) {
  const style = tpl.lowerThirdStyle || 'classic';
  const accent = tpl.accentColor || '#2563EB';
  const badge = tpl.badgeText || '';

  if (style === 'breaking_news') {
    return (
      <div className="w-full rounded overflow-hidden border border-white/15">
        <div className="flex items-stretch bg-[#090D16]">
          <span
            className="px-2.5 py-1.5 text-[10px] font-extrabold text-white tracking-wide flex items-center gap-1.5 shrink-0"
            style={{ backgroundColor: accent }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            {badge || 'BREAKING'}
          </span>
          <span className="px-2.5 py-1.5 text-xs font-extrabold text-white truncate">
            {tpl.title}
          </span>
        </div>
        <div
          className="px-2.5 py-1 text-[10px] font-medium text-[#E2E8F0] bg-[#131C2E] truncate border-t-2"
          style={{ borderTopColor: accent }}
        >
          {tpl.subtitle}
        </div>
      </div>
    );
  }

  if (style === 'ticker_bar') {
    return (
      <div
        className="w-full rounded overflow-hidden border border-white/15 flex items-stretch bg-[#0B0E14] border-t-2"
        style={{ borderTopColor: accent }}
      >
        <span
          className="px-2.5 py-2 text-[10px] font-extrabold text-white flex items-center shrink-0"
          style={{ backgroundColor: accent }}
        >
          {badge || 'LIVE WIRE'}
        </span>
        <div className="px-2.5 py-1.5 min-w-0 flex items-center">
          <span className="text-[11px] font-semibold text-white truncate">
            {tpl.title} · {tpl.subtitle}
          </span>
        </div>
      </div>
    );
  }

  if (style === 'sports') {
    return (
      <div className="w-full rounded overflow-hidden border border-white/15">
        <div className="flex items-stretch bg-[#0B1324]">
          <span
            className="px-2.5 py-1.5 text-[10px] font-mono font-bold text-white flex items-center shrink-0"
            style={{ backgroundColor: accent }}
          >
            {badge || 'LIVE'}
          </span>
          <span className="px-2.5 py-1.5 text-xs font-extrabold text-white truncate">
            {tpl.title}
          </span>
        </div>
        <div className="px-2.5 py-1 text-[10px] font-medium text-[#CBD5E1] bg-[#060A13] border-t border-white/10 truncate">
          {tpl.subtitle}
        </div>
      </div>
    );
  }

  if (style === 'gaming') {
    return (
      <div
        className="w-full rounded bg-[#080C15] border overflow-hidden flex items-stretch"
        style={{ borderColor: accent }}
      >
        <div
          className="px-2.5 py-2 text-[10px] font-mono font-bold text-white flex items-center shrink-0"
          style={{ backgroundColor: accent }}
        >
          {badge || 'IN GAME'}
        </div>
        <div
          className="px-2.5 py-2 min-w-0 flex-1 border-b-2"
          style={{ borderBottomColor: accent }}
        >
          <div className="text-xs font-extrabold text-white truncate">{tpl.title}</div>
          <div className="text-[10px] font-mono text-[#94A3B8] truncate">{tpl.subtitle}</div>
        </div>
      </div>
    );
  }

  if (style === 'studio_show') {
    return (
      <div
        className="w-full rounded-md bg-gradient-to-r from-[#0F172A] to-[#182235] border border-white/15 overflow-hidden flex border-t-2"
        style={{ borderTopColor: accent }}
      >
        <div className="w-2 shrink-0" style={{ backgroundColor: accent }} />
        <div className="px-3 py-2 min-w-0">
          {badge && (
            <span
              className="inline-block px-1.5 py-0.5 text-[9px] font-bold text-white mb-1 rounded-xs"
              style={{ backgroundColor: accent }}
            >
              {badge}
            </span>
          )}
          <div className="text-xs font-bold text-white truncate">{tpl.title}</div>
          <div className="text-[11px] text-[#CBD5E1] truncate">{tpl.subtitle}</div>
        </div>
      </div>
    );
  }

  if (style === 'minimal_glass') {
    return (
      <div className="w-full rounded-lg bg-[#0F172A]/85 border border-white/15 px-3 py-2 flex items-center gap-2.5">
        <div className="w-1 h-8 rounded-full shrink-0" style={{ backgroundColor: accent }} />
        <div className="min-w-0">
          {badge && (
            <div className="text-[9px] font-bold tracking-wider" style={{ color: accent }}>
              {badge}
            </div>
          )}
          <div className="text-xs font-bold text-white truncate">{tpl.title}</div>
          <div className="text-[11px] text-[#CBD5E1] truncate">{tpl.subtitle}</div>
        </div>
      </div>
    );
  }

  if (style === 'spotlight') {
    return (
      <div
        className="w-full rounded-md bg-[#0F172A] border border-white/15 overflow-hidden flex border-b-2"
        style={{ borderBottomColor: accent }}
      >
        <div className="w-1.5 shrink-0" style={{ backgroundColor: accent }} />
        <div className="px-3 py-2 min-w-0">
          <span
            className="inline-block px-1.5 py-0.5 text-[9px] font-bold text-white mb-1 rounded-xs"
            style={{ backgroundColor: accent }}
          >
            {badge || 'FEATURED'}
          </span>
          <div className="text-xs font-bold text-white truncate">{tpl.title}</div>
          <div className="text-[11px] text-[#CBD5E1] truncate">{tpl.subtitle}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#0F172A] border border-white/10 rounded-md overflow-hidden flex">
      <div className="w-1.5 shrink-0" style={{ backgroundColor: accent }} />
      <div className="px-3 py-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {badge && (
            <span
              className="px-1.5 py-0.5 text-[9px] font-bold text-white rounded-xs shrink-0"
              style={{ backgroundColor: accent }}
            >
              {badge}
            </span>
          )}
          <span className="text-xs font-bold text-white truncate">{tpl.title}</span>
        </div>
        <div className="text-[11px] text-[#94A3B8] truncate mt-0.5">{tpl.subtitle}</div>
      </div>
    </div>
  );
}

export const OverlaysView: React.FC<OverlaysViewProps> = ({
  activeSceneName,
  onInsertOverlay,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | OverlayPreset['category']>('lower_third');
  const [topicFilter, setTopicFilter] = useState<'all' | NonNullable<OverlayPreset['topic']>>('all');

  const items = OVERLAY_PRESETS.filter((o) => {
    if (filter !== 'all' && o.category !== filter) return false;
    if (
      (filter === 'all' || filter === 'lower_third') &&
      topicFilter !== 'all' &&
      o.category === 'lower_third' &&
      o.topic !== topicFilter
    ) {
      return false;
    }
    if (
      filter === 'all' &&
      topicFilter !== 'all' &&
      o.category !== 'lower_third'
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0E14] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#262E3F]">
          <div>
            <h1 className="font-display text-xl font-bold text-[#F8FAFC]">
              Broadcast Overlays &amp; Lower Thirds
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Insert live breaking news chyrons, studio show nameplates, gaming HUDs, and sports scoreboards directly into{' '}
              <span className="text-[#E6EAF2] font-medium">{activeSceneName}</span>.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#131720] border border-[#262E3F] rounded-lg overflow-x-auto">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setFilter(cat.id);
                    if (cat.id !== 'all' && cat.id !== 'lower_third') {
                      setTopicFilter('all');
                    }
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === cat.id
                      ? 'bg-[#1B212E] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#131720] hover:bg-[#1B212E] text-[#CBD5E1] hover:text-white border border-[#262E3F] rounded-lg transition-colors shrink-0"
                aria-label="Close overlays library"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            )}
          </div>
        </div>

        {(filter === 'all' || filter === 'lower_third') && (
          <div className="flex flex-wrap items-center gap-2">
            {TOPICS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTopicFilter(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  topicFilter === t.id
                    ? 'bg-blue-600/20 border-blue-500 text-white'
                    : 'bg-[#131720] border-[#262E3F] text-[#94A3B8] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((preset) => {
            const tpl = preset.layerTemplate;
            return (
              <div
                key={preset.id}
                className="bg-[#131720] border border-[#262E3F] rounded-xl overflow-hidden flex flex-col"
              >
                {/* Miniature Graphic Preview */}
                <div className="h-36 bg-[#07090D] border-b border-[#262E3F] p-4 flex items-center justify-center">
                  {tpl.kind === 'lower_third' && renderLowerThirdPreview(tpl)}

                  {tpl.kind === 'clock' && (
                    <div className="inline-flex items-stretch bg-[#0F172A] border border-white/10 rounded-md overflow-hidden">
                      <span
                        className="px-2.5 py-1.5 text-[11px] font-bold text-white flex items-center"
                        style={{ backgroundColor: tpl.accentColor || '#E11D48' }}
                      >
                        {tpl.title}
                      </span>
                      <span className="px-3 py-1.5 text-xs font-mono font-semibold text-white tabular-nums">
                        {tpl.clockMode === 'countdown'
                          ? '05:00'
                          : tpl.clockMode === 'wall'
                          ? '22:30:15'
                          : '00:14:22'}
                      </span>
                    </div>
                  )}

                  {tpl.kind === 'text' && (
                    <div
                      className={`w-full rounded-md px-3 py-2.5 ${
                        tpl.textStyle === 'minimal'
                          ? 'bg-gradient-to-br from-slate-800/40 to-slate-900/40 border border-dashed border-white/15 text-center'
                          : tpl.textStyle === 'banner'
                          ? 'bg-[#0B0E14] border border-white/15 border-l-4 text-left'
                          : tpl.textStyle === 'quote'
                          ? 'bg-[#0F172A] border border-white/15 border-l-4 text-left'
                          : 'bg-[#0F172A]/90 border border-white/15 text-center'
                      }`}
                      style={
                        tpl.textStyle === 'banner' || tpl.textStyle === 'quote'
                          ? { borderLeftColor: tpl.accentColor || '#2563EB' }
                          : undefined
                      }
                    >
                      {tpl.textStyle === 'banner' && tpl.badgeText && (
                        <span
                          className="inline-block px-1.5 py-0.5 text-[9px] font-bold text-white rounded-xs mb-1"
                          style={{ backgroundColor: tpl.accentColor || '#2563EB' }}
                        >
                          {tpl.badgeText}
                        </span>
                      )}
                      {tpl.textStyle === 'quote' && (
                        <span
                          className="text-base font-serif leading-none mr-1"
                          style={{ color: tpl.accentColor || '#8B5CF6' }}
                        >
                          “
                        </span>
                      )}
                      <div className="text-xs font-bold text-white truncate">
                        {tpl.title}
                      </div>
                      <div className="text-[11px] text-[#CBD5E1] truncate mt-0.5">
                        {tpl.subtitle}
                      </div>
                    </div>
                  )}

                  {(tpl.kind === 'image' || tpl.kind === 'video') && (
                    <div
                      className="w-full h-24 rounded-lg overflow-hidden relative bg-[#0B0E14] border-2"
                      style={{ borderColor: tpl.effects?.borderColor || '#3B82F6' }}
                    >
                      {tpl.mediaUrl ? (
                        <img
                          src={tpl.mediaUrl}
                          alt={preset.name}
                          className="w-full h-full object-cover opacity-85"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-800" />
                      )}
                      <div className="absolute inset-x-0 bottom-0 px-2.5 py-1 bg-[#0B0E14]/85 flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-white truncate">{tpl.name}</span>
                        <span className="font-mono text-sky-400 shrink-0">MEDIA</span>
                      </div>
                    </div>
                  )}

                  {tpl.kind === 'playlist' && (
                    <div className="w-full h-24 rounded-lg overflow-hidden relative bg-[#0B0E14] border border-white/15">
                      <img
                        src={tpl.playlistItems?.[0]?.url || '/src/assets/images/scene_desk_backdrop_1797402699794.jpg'}
                        alt={preset.name}
                        className="w-full h-full object-cover opacity-80"
                      />
                      <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#0B0E14]/85 border border-white/15 text-[10px] font-mono text-white flex items-center gap-1 tabular-nums">
                        <ListVideo className="w-3 h-3 text-blue-400" aria-hidden="true" />
                        <span>{tpl.playlistItems?.length ?? 3} items</span>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 bg-[#07090D]/90 border-t-2 flex items-center justify-between px-2 py-1 text-[10px]" style={{ borderTopColor: tpl.accentColor || '#2563EB' }}>
                        <span className="flex items-center gap-1 font-bold text-white">
                          <Play className="w-2.5 h-2.5 text-blue-400 fill-blue-400" aria-hidden="true" />
                          PLAYLIST · 1/{tpl.playlistItems?.length ?? 3}
                        </span>
                        <span className="text-[#94A3B8] font-mono">LOOP</span>
                      </div>
                    </div>
                  )}

                  {tpl.kind === 'web_overlay' && (
                    <div className="w-full bg-[#0B0E14] border border-white/15 rounded-lg overflow-hidden">
                      <div className="px-2.5 py-1 bg-[#182030] flex items-center justify-between gap-2 text-[10px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Globe className="w-3 h-3 text-blue-400 shrink-0" aria-hidden="true" />
                          <span className="font-mono text-[#CBD5E1] truncate">
                            {(tpl.webUrl || 'https://dubblecast.live').replace(/^https?:\/\//, '')}
                          </span>
                        </div>
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold text-white shrink-0"
                          style={{ backgroundColor: tpl.accentColor || '#2563EB' }}
                        >
                          WEB
                        </span>
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{tpl.title}</div>
                          <div className="text-[10px] text-[#94A3B8] truncate mt-0.5">
                            {tpl.subtitle || 'Live interactive link & QR overlay'}
                          </div>
                        </div>
                        {(tpl.webShowQr ?? true) && (
                          <div className="w-9 h-9 rounded bg-white flex items-center justify-center shrink-0">
                            <QrCode className="w-7 h-7 text-[#0B0E14]" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {tpl.kind === 'likes_views' &&
                    (tpl.statsStyle === 'vertical' ? (
                      <div className="w-40 bg-[#0B0E14] border border-white/15 rounded-lg divide-y divide-white/10 text-xs">
                        <div className="flex items-center justify-between px-3 py-2">
                          <span className="flex items-center gap-1.5 font-mono font-bold text-white tabular-nums">
                            <Eye className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                            1.4K
                          </span>
                          <span className="text-[10px] text-[#94A3B8]">VIEWS</span>
                        </div>
                        <div className="flex items-center justify-between px-3 py-2">
                          <span className="flex items-center gap-1.5 font-mono font-bold text-white tabular-nums">
                            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" aria-hidden="true" />
                            328
                          </span>
                          <span className="text-[10px] text-[#94A3B8]">LIKES</span>
                        </div>
                        <div className="flex items-center justify-between px-3 py-2">
                          <span className="flex items-center gap-1.5 font-mono font-bold text-white tabular-nums">
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                            42
                          </span>
                          <span className="text-[10px] text-[#94A3B8]">CHAT</span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full bg-[#0B0E14] border border-white/15 rounded-lg grid grid-cols-3 divide-x divide-white/10 text-xs">
                        <div className="flex items-center justify-between px-2.5 py-2.5">
                          <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                          <span className="font-mono font-bold text-white tabular-nums">1.4K</span>
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-2.5">
                          <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 shrink-0" aria-hidden="true" />
                          <span className="font-mono font-bold text-white tabular-nums">328</span>
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-2.5">
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                          <span className="font-mono font-bold text-white tabular-nums">42</span>
                        </div>
                      </div>
                    ))}

                  {tpl.kind === 'browser_widget' && (
                    <div className="w-full bg-[#0B0E14] border border-white/15 rounded-lg overflow-hidden">
                      <div
                        className="px-2.5 py-1 text-[10px] font-bold text-white flex items-center justify-between"
                        style={{ backgroundColor: tpl.accentColor || '#2563EB' }}
                      >
                        <span>{tpl.title || 'Live Comments'}</span>
                        <span className="font-mono tabular-nums">LIVE</span>
                      </div>
                      <div className="p-2 space-y-1 text-[10px]">
                        <div className="truncate">
                          <span className="text-sky-400 font-semibold">@alex_stream:</span>{' '}
                          <span className="text-[#E2E8F0]">Camera looks super crisp!</span>
                        </div>
                        <div className="truncate">
                          <span className="text-emerald-400 font-semibold">@maya_live:</span>{' '}
                          <span className="text-[#E2E8F0]">Great audio &amp; stream overlay</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {tpl.kind === 'camera_fx' && (
                    <div className="w-full h-24 rounded-lg overflow-hidden border border-white/15 grid grid-cols-2 relative bg-[#0B0E14]">
                      <div className="bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 flex items-end p-2">
                        <span className="text-[10px] font-mono text-slate-300">Original</span>
                      </div>
                      <div
                        className="bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 flex items-end justify-end p-2 border-l border-white/25"
                        style={{
                          filter: `contrast(${((tpl.effects?.contrast ?? 100) / 100).toFixed(2)}) saturate(${((tpl.effects?.saturation ?? 100) / 100).toFixed(2)}) brightness(${((tpl.effects?.brightness ?? 100) / 100).toFixed(2)})`,
                        }}
                      >
                        <span className="text-[10px] font-mono text-white font-semibold">
                          Effect
                        </span>
                      </div>
                      <div className="absolute inset-x-0 top-2 flex justify-center pointer-events-none">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0B0E14]/90 border border-white/15 rounded text-[10px] font-mono text-[#E2E8F0] tabular-nums">
                          <Aperture className="w-3 h-3 text-blue-400" aria-hidden="true" />
                          C {tpl.effects?.contrast ?? 100}% · S {tpl.effects?.saturation ?? 100}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFC] truncate">
                        {preset.name}
                      </h2>
                      {preset.topic && (
                        <span className="text-[11px] text-[#64748B] capitalize shrink-0">
                          {preset.topic}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      {preset.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInsertOverlay(preset)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Scene</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
