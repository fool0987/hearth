import React from 'react';
import { LookMode } from '../types/game';

interface TitleScreenProps {
  lookMode: LookMode;
  onSelectLookMode: (mode: LookMode) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lookMode,
  onSelectLookMode,
  onStart,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 bg-gradient-to-r from-[#140e0a]/90 via-[#140e0a]/55 to-transparent">
      <div className="max-w-xl my-auto">
        {/* Bespoke inline SVG open-book & hearth flame emblem */}
        <svg
          width="52"
          height="52"
          viewBox="0 0 52 52"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="mb-6 text-[#e8a85a]"
          aria-hidden="true"
        >
          <path
            d="M26 11C26 11 21 17.5 21 21.5C21 24.5 23.2 26.5 26 26.5C28.8 26.5 31 24.5 31 21.5C31 17.5 26 11 26 11Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M7 35.5C13 33.5 20.5 34.5 26 38.5C31.5 34.5 39 33.5 45 35.5V19.5C39 17.5 31.5 18.5 26 22.5C20.5 18.5 13 17.5 7 19.5V35.5Z"
            stroke="#f5ede0"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M26 22.5V38.5" stroke="#f5ede0" strokeWidth="1.5" />
        </svg>

        <h1 className="font-display text-5xl md:text-6xl font-semibold tracking-tight text-[#f8f1e5] leading-[1.06] mb-4">
          Hearth &amp; Margin
        </h1>

        <p className="text-base md:text-lg text-[#d8cbb8] leading-relaxed max-w-md mb-8">
          Step inside an evening sanctuary of birch firelight, floor-to-ceiling mahogany shelves, and a rain-washed reading nook.
        </p>

        {/* Control mode selector */}
        <div className="mb-7">
          <div className="text-xs text-[#b8a790] mb-2">Mouse Look Mode</div>
          <div className="inline-flex items-center p-1 rounded-lg bg-[#1d1510] border border-[#e8a85a]/20">
            <button
              type="button"
              onClick={() => onSelectLookMode('pointerLock')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lookMode === 'pointerLock'
                  ? 'bg-[#e8a85a] text-[#1c130c]'
                  : 'text-[#d6c8b4] hover:text-[#f8f1e5]'
              }`}
            >
              Relative Mouse (Pointer Lock)
            </button>
            <button
              type="button"
              onClick={() => onSelectLookMode('cursorGrab')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lookMode === 'cursorGrab'
                  ? 'bg-[#e8a85a] text-[#1c130c]'
                  : 'text-[#d6c8b4] hover:text-[#f8f1e5]'
              }`}
            >
              Cursor Grab (Click &amp; Drag)
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onStart}
          className="px-7 py-3.5 rounded-lg bg-[#e8a85a] hover:bg-[#f0b76e] text-[#1a110b] font-semibold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
        >
          Enter the House
        </button>
      </div>

      <div className="text-xs text-[#b8a790] tracking-wide">
        WASD Move · Mouse Look · E / Click Interact · V Switch Look Mode · M Audio · H Hide Dock
      </div>
    </div>
  );
};
