import React, { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { Scene } from '../types/studio';

interface ScenesDockProps {
  scenes: Scene[];
  activeSceneId: string;
  programSceneId: string;
  studioMode: boolean;
  onSelectScene: (sceneId: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onRenameScene: (sceneId: string, name: string) => void;
}

export const ScenesDock: React.FC<ScenesDockProps> = ({
  scenes,
  activeSceneId,
  programSceneId,
  studioMode,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onRenameScene,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const startRename = (scene: Scene) => {
    setEditingId(scene.id);
    setDraftName(scene.name);
  };

  const commitRename = () => {
    if (editingId && draftName.trim()) {
      onRenameScene(editingId, draftName.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="flex flex-col bg-[#131720] border-b sm:border-b-0 sm:border-r lg:border-r-0 lg:border-b border-[#262E3F]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#262E3F]">
        <h2 className="font-display text-xs font-semibold text-[#E6EAF2]">
          Scenes
        </h2>
        <button
          type="button"
          onClick={onAddScene}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#94A3B8] hover:text-white hover:bg-[#1B212E] rounded transition-colors"
          title="Add new scene"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New</span>
        </button>
      </div>

      <div className="p-2 space-y-1 max-h-40 lg:max-h-36 overflow-y-auto">
        {scenes.map((scene) => {
          const isSelected = scene.id === activeSceneId;
          const isProgram = scene.id === programSceneId;

          return (
            <div
              key={scene.id}
              className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                isSelected
                  ? 'bg-blue-600/15 text-white border border-blue-500/40'
                  : 'text-[#CBD5E1] hover:bg-[#1B212E] border border-transparent'
              }`}
            >
              {editingId === scene.id ? (
                <input
                  type="text"
                  value={draftName}
                  autoFocus
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename();
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  className="flex-1 min-w-0 bg-[#0B0E14] border border-blue-500 rounded px-2 py-0.5 text-xs text-white focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectScene(scene.id)}
                  onDoubleClick={() => startRename(scene)}
                  className="flex-1 flex items-center justify-between min-w-0 text-left"
                  title="Click to switch · Double-click to rename"
                >
                  <span className="truncate font-medium">{scene.name}</span>
                  {studioMode && isProgram && (
                    <span className="ml-2 text-[11px] font-semibold text-[#F43F5E] shrink-0">
                      PGM
                    </span>
                  )}
                </button>
              )}

              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  onClick={() => onDuplicateScene(scene.id)}
                  className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#262E3F]"
                  title="Duplicate scene"
                  aria-label={`Duplicate ${scene.name}`}
                >
                  <Copy className="w-3 h-3" />
                </button>
                {scenes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteScene(scene.id)}
                    className="p-1 text-[#94A3B8] hover:text-[#F43F5E] rounded hover:bg-[#262E3F]"
                    title="Delete scene"
                    aria-label={`Delete ${scene.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
