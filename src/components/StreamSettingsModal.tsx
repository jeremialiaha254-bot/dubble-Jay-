import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { EncoderSettings } from '../types/studio';

interface StreamSettingsModalProps {
  open: boolean;
  settings: EncoderSettings;
  onChange: (next: EncoderSettings) => void;
  onClose: () => void;
}

export const StreamSettingsModal: React.FC<StreamSettingsModalProps> = ({
  open,
  settings,
  onChange,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="encoder-settings-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#131720] border border-[#262E3F] rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#262E3F]">
          <h2 id="encoder-settings-title" className="font-display text-base font-semibold text-[#F8FAFC]">
            Output &amp; Encoder Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#94A3B8] hover:text-white rounded-md hover:bg-[#1B212E] transition-colors"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-2">
              Canvas Output Resolution
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['720p', '1080p'] as const).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => onChange({ ...settings, resolution: res })}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    settings.resolution === res
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#1B212E] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {res === '1080p' ? '1080p Full HD' : '720p HD'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-2">
              Frame Rate (FPS)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {([30, 60] as const).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onChange({ ...settings, fps })}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors font-mono ${
                    settings.fps === fps
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#1B212E] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {fps} fps
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-[#94A3B8]">Video Bitrate</span>
              <span className="font-mono text-[#F8FAFC] tabular-nums">
                {settings.videoBitrateKbps} kbps
              </span>
            </div>
            <input
              type="range"
              min={2000}
              max={10000}
              step={500}
              value={settings.videoBitrateKbps}
              onChange={(e) =>
                onChange({ ...settings, videoBitrateKbps: Number(e.target.value) })
              }
              className="w-full studio-slider"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-2">
              Audio Bitrate
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([128, 192, 320] as const).map((kbps) => (
                <button
                  key={kbps}
                  type="button"
                  onClick={() => onChange({ ...settings, audioBitrateKbps: kbps })}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors font-mono ${
                    settings.audioBitrateKbps === kbps
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#1B212E] border-[#262E3F] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {kbps} kbps
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-[#94A3B8]">Scene Transition Duration</span>
              <span className="font-mono text-[#F8FAFC] tabular-nums">
                {settings.transitionDurationMs} ms
              </span>
            </div>
            <input
              type="range"
              min={150}
              max={1200}
              step={50}
              value={settings.transitionDurationMs}
              onChange={(e) =>
                onChange({ ...settings, transitionDurationMs: Number(e.target.value) })
              }
              className="w-full studio-slider"
            />
          </div>
        </div>

        <div className="flex justify-end px-5 py-3.5 bg-[#0B0E14] border-t border-[#262E3F]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
