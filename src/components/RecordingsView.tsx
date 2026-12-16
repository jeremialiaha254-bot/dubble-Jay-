import React, { useState } from 'react';
import { Download, Film, Play, Trash2, X } from 'lucide-react';
import { RecordingItem } from '../types/studio';

interface RecordingsViewProps {
  recordings: RecordingItem[];
  onDeleteRecording: (id: string) => void;
  onGoToStudio: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const RecordingsView: React.FC<RecordingsViewProps> = ({
  recordings,
  onDeleteRecording,
  onGoToStudio,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeRecording = recordings.find((r) => r.id === selectedId) || recordings[0];

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0E14] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#262E3F]">
          <div>
            <h1 className="font-display text-xl font-bold text-[#F8FAFC]">
              Broadcast Recordings
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Locally recorded WebM broadcasts combining your composited canvas video and mixed studio audio.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStudio}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#131720] hover:bg-[#1B212E] text-[#CBD5E1] hover:text-white border border-[#262E3F] rounded-lg transition-colors shrink-0"
            aria-label="Close recordings view"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {recordings.length === 0 ? (
          <div className="bg-[#131720] border border-[#262E3F] rounded-xl p-12 text-center">
            <Film className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              No recordings yet
            </h2>
            <p className="text-sm text-[#94A3B8] max-w-md mx-auto mt-1 mb-5">
              Press the Record button in the Studio toolbar to capture your live scene output and audio mix, then preview or download it here.
            </p>
            <button
              type="button"
              onClick={onGoToStudio}
              className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
            >
              Return to Studio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Video Preview Player */}
            <div className="lg:col-span-2 bg-[#131720] border border-[#262E3F] rounded-xl overflow-hidden">
              {activeRecording && (
                <>
                  <div className="bg-black aspect-video flex items-center justify-center">
                    <video
                      key={activeRecording.id}
                      src={activeRecording.url}
                      controls
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="p-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#262E3F]">
                    <div>
                      <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                        {activeRecording.filename}
                      </h2>
                      <p className="text-xs text-[#94A3B8] mt-0.5 font-mono tabular-nums">
                        {formatDuration(activeRecording.durationSec)} · {activeRecording.resolutionLabel} · {formatBytes(activeRecording.sizeBytes)}
                      </p>
                    </div>

                    <a
                      href={activeRecording.url}
                      download={activeRecording.filename}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download WebM</span>
                    </a>
                  </div>
                </>
              )}
            </div>

            {/* Recordings List */}
            <div className="bg-[#131720] border border-[#262E3F] rounded-xl p-3 space-y-2 h-fit">
              <h3 className="font-display text-xs font-semibold text-[#E6EAF2] px-2 py-1">
                Captured Takes ({recordings.length})
              </h3>
              {recordings.map((rec) => {
                const isSelected = activeRecording?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-blue-600/15 border-blue-500/40 text-white'
                        : 'bg-[#0B0E14] border-[#262E3F] text-[#CBD5E1] hover:bg-[#1B212E]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(rec.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <Play className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">
                          {rec.filename}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums">
                          {formatDuration(rec.durationSec)} · {formatBytes(rec.sizeBytes)}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecording(rec.id)}
                      className="p-1.5 text-[#94A3B8] hover:text-[#F43F5E] rounded hover:bg-[#262E3F]"
                      aria-label={`Delete ${rec.filename}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
