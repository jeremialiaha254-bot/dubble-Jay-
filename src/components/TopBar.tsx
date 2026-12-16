import React from 'react';
import { Radio } from 'lucide-react';
import { WorkspaceTab } from '../types/studio';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  isLive: boolean;
  enabledDestinationsCount: number;
  onToggleLive: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'destinations', label: 'Destinations' },
  { id: 'overlays', label: 'Overlays' },
  { id: 'recordings', label: 'Recordings' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  isLive,
  enabledDestinationsCount,
  onToggleLive,
}) => {
  return (
    <header className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-4 gap-y-1 px-3 sm:px-6 py-2 sm:py-0 sm:h-14 bg-[#0B0E14] border-b border-[#262E3F] shrink-0">
      {/* Zone 1: Brand icon & wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('studio')}
        className="order-1 flex items-center gap-2 font-display text-sm sm:text-base font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 rounded"
      >
        <img
          src="/icon.svg"
          alt=""
          aria-hidden="true"
          className="w-6 h-6 rounded-md shrink-0"
        />
        <span>DUBBLE CAST STUDIO</span>
      </button>

      {/* Zone 2: Clean navigation links */}
      <nav
        aria-label="Workspace navigation"
        className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-3 sm:gap-6 border-t border-[#1B212E] sm:border-t-0 pt-1.5 sm:pt-0"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-2 sm:py-4 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 ${
                active
                  ? 'text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E6EAF2]'
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: App install & primary broadcast action */}
      <div className="order-2 sm:order-3 flex items-center gap-2 shrink-0">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onToggleLive}
          className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
            isLive
              ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
        >
          <Radio className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {isLive
              ? 'End Stream'
              : enabledDestinationsCount > 0
              ? `Go Live (${enabledDestinationsCount})`
              : 'Go Live'}
          </span>
        </button>
      </div>
    </header>
  );
};
