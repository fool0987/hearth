import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Flame,
  Hand,
  MousePointerClick,
  Music,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MUSIC_TRACK_LIST } from '../audio/cozyAudio';
import { HOUSE_BOOKS } from '../data/books';
import { AudioMixSettings, HoveredInteraction, LookMode, RoomName } from '../types/game';

interface HudOverlayProps {
  currentRoom: RoomName;
  lookMode: LookMode;
  pointerLocked: boolean;
  hovered: HoveredInteraction | null;
  seatLabel: string | null;
  toast: string | null;
  discoveredBookIds: string[];
  audioSettings: AudioMixSettings;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onChangeLookMode: (mode: LookMode) => void;
  onTeleportRoom: (room: RoomName) => void;
  onStandUp: () => void;
  onUpdateAudio: (patch: Partial<AudioMixSettings>) => void;
  onOpenBookFromCatalog: (bookId: string) => void;
  onRequestPointerLock: () => void;
}

const ROOMS: RoomName[] = ['Hearth Room', 'Grand Library', 'Rainy Reading Nook'];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  currentRoom,
  lookMode,
  pointerLocked,
  hovered,
  seatLabel,
  toast,
  discoveredBookIds,
  audioSettings,
  dockCollapsed,
  onToggleDock,
  onChangeLookMode,
  onTeleportRoom,
  onStandUp,
  onUpdateAudio,
  onOpenBookFromCatalog,
  onRequestPointerLock,
}) => {
  const [openDrawer, setOpenDrawer] = useState<'none' | 'audio' | 'books'>('none');

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Top-Left Minimal Room & Reading Progress Readout (Unboxed, Static, Zero Pills) */}
      <div className="absolute top-5 left-6 flex items-center gap-3 text-xs text-[#f5ede0]/90">
        <span className="font-display text-lg font-semibold tracking-wide text-[#f8f1e5]">
          {currentRoom}
        </span>
        <span aria-hidden="true" className="text-[#e8a85a]/60">·</span>
        <span className="tabular-nums text-[#d8cbb8]">
          Books Read {discoveredBookIds.length}/{HOUSE_BOOKS.length}
        </span>
        {seatLabel && (
          <>
            <span aria-hidden="true" className="text-[#e8a85a]/60">·</span>
            <span className="text-[#e8a85a]">{seatLabel}</span>
          </>
        )}
      </div>

      {/* Subtle Center Crosshair */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className={`rounded-full transition-transform duration-150 ${
            hovered
              ? 'w-2.5 h-2.5 bg-[#e8a85a] ring-4 ring-[#e8a85a]/25 scale-110'
              : pointerLocked
                ? 'w-1.5 h-1.5 bg-[#f5ede0]/70'
                : 'w-1 h-1 bg-[#f5ede0]/30'
          }`}
        />
      </div>

      {/* Contextual Interaction Prompt (Below Center, No Backdrop Blur) */}
      {hovered && (
        <div className="absolute left-1/2 top-[56%] -translate-x-1/2 px-4 py-2 rounded-lg bg-[#19120d]/92 border border-[#e8a85a]/35 text-center shadow-lg">
          <div className="text-sm font-medium text-[#f8f1e5] whitespace-nowrap">
            {hovered.label}
          </div>
          <div className="text-xs text-[#e8a85a] whitespace-nowrap">
            [E or Click] {hovered.actionHint}
          </div>
        </div>
      )}

      {/* Pointer Lock Gentle Re-engage Prompt */}
      {lookMode === 'pointerLock' && !pointerLocked && !hovered && (
        <div className="absolute left-1/2 top-[56%] -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="px-4 py-2 rounded-lg bg-[#19120d]/90 border border-[#e8a85a]/30 text-xs text-[#ebd9bf] hover:text-[#ffffff] hover:border-[#e8a85a]/60 cursor-pointer transition-colors whitespace-nowrap"
          >
            Click anywhere to lock cursor (Relative Mouse) · Press V for Cursor Grab
          </button>
        </div>
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div className="absolute left-1/2 top-14 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#1a130e]/92 border border-[#e8a85a]/25 text-xs text-[#f2e4ce] shadow-md whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 pointer-events-auto transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%+12px)]' : 'translate-y-0'
        }`}
        style={{ maxWidth: 'min(940px, 94vw)' }}
      >
        {/* Expandable Sub-Drawer (Audio Mix or Bookshelf Index) */}
        {!dockCollapsed && openDrawer === 'audio' && (
          <div className="mb-2 p-4 rounded-xl bg-[#19120d]/95 border border-[#e8a85a]/25 shadow-xl text-xs text-[#e9dcc9]">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-3 pb-2.5 border-b border-white/10">
              <span className="font-display text-base font-semibold text-[#f8f1e5]">
                Hearth &amp; Rain Soundscape
              </span>
              <div className="flex items-center gap-1.5">
                {MUSIC_TRACK_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateAudio({ trackId: t.id, musicEnabled: true })}
                    className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors whitespace-nowrap ${
                      audioSettings.musicEnabled && audioSettings.trackId === t.id
                        ? 'bg-[#e8a85a] text-[#1a110b] font-medium'
                        : 'bg-[#281e17] text-[#d6c8b4] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onUpdateAudio({ musicEnabled: !audioSettings.musicEnabled })}
                  className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors whitespace-nowrap ${
                    !audioSettings.musicEnabled
                      ? 'bg-[#3b2d23] text-[#f5ede0]'
                      : 'bg-[#281e17] text-[#b8a790] hover:text-white'
                  }`}
                >
                  {audioSettings.musicEnabled ? 'Pause Music' : 'Music Off'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[#d8cbb8] whitespace-nowrap">
                  <Flame className="w-3.5 h-3.5 text-[#e8a85a]" />
                  Fireplace
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioSettings.fireVolume}
                  onChange={(e) => onUpdateAudio({ fireVolume: parseFloat(e.target.value) })}
                  className="warm-slider w-24"
                />
              </label>

              <label className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[#d8cbb8] whitespace-nowrap">
                  <Volume2 className="w-3.5 h-3.5 text-[#9bc0d9]" />
                  Window Rain
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioSettings.rainVolume}
                  onChange={(e) => onUpdateAudio({ rainVolume: parseFloat(e.target.value) })}
                  className="warm-slider w-24"
                />
              </label>

              <label className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[#d8cbb8] whitespace-nowrap">
                  <Music className="w-3.5 h-3.5 text-[#e8a85a]" />
                  Ambient Music
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioSettings.musicVolume}
                  onChange={(e) => onUpdateAudio({ musicVolume: parseFloat(e.target.value) })}
                  className="warm-slider w-24"
                />
              </label>
            </div>
          </div>
        )}

        {!dockCollapsed && openDrawer === 'books' && (
          <div className="mb-2 p-4 rounded-xl bg-[#19120d]/95 border border-[#e8a85a]/25 shadow-xl text-xs text-[#e9dcc9]">
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-white/10">
              <span className="font-display text-base font-semibold text-[#f8f1e5]">
                House Library Collection
              </span>
              <span className="tabular-nums text-[#b8a790]">
                {discoveredBookIds.length} of {HOUSE_BOOKS.length} opened
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
              {HOUSE_BOOKS.map((book) => {
                const read = discoveredBookIds.includes(book.id);
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => {
                      setOpenDrawer('none');
                      onOpenBookFromCatalog(book.id);
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#241a13] hover:bg-[#312319] border border-white/5 text-left cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#f5ede0] truncate">{book.title}</div>
                      <div className="text-[11px] text-[#a99882] truncate">{book.locationLabel}</div>
                    </div>
                    <span className={`text-[11px] shrink-0 ${read ? 'text-[#e8a85a]' : 'text-[#8c7b66]'}`}>
                      {read ? 'Read' : 'Open'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Collapse / Expand Tab on Top Edge of Dock */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onToggleDock}
            className="px-3 py-1 rounded-t-lg bg-[#19120d]/92 border border-b-0 border-[#e8a85a]/25 text-[11px] text-[#cbbba4] hover:text-[#f8f1e5] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3 h-3" /> Show Controls (H)
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" /> Hide Controls (H)
              </>
            )}
          </button>
        </div>

        {/* Main Horizontal Control Dock */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#19120d]/95 border border-[#e8a85a]/25 shadow-2xl">
          {/* Room Quick-Step Buttons */}
          <div className="flex items-center gap-1 pr-2 border-r border-white/10">
            {ROOMS.map((room) => (
              <button
                key={room}
                type="button"
                onClick={() => onTeleportRoom(room)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  currentRoom === room
                    ? 'bg-[#e8a85a] text-[#1a110b]'
                    : 'text-[#d6c8b4] hover:bg-[#2a1f17] hover:text-white'
                }`}
              >
                {room}
              </button>
            ))}
          </div>

          {/* Look Mode Switch */}
          <button
            type="button"
            onClick={() => onChangeLookMode(lookMode === 'pointerLock' ? 'cursorGrab' : 'pointerLock')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#261c15] hover:bg-[#33261c] text-[#f0e3cf] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            title="Switch between Relative Mouse (Pointer Lock) and Cursor Grab (V)"
          >
            {lookMode === 'pointerLock' ? (
              <>
                <MousePointerClick className="w-3.5 h-3.5 text-[#e8a85a]" />
                Relative Mouse
              </>
            ) : (
              <>
                <Hand className="w-3.5 h-3.5 text-[#e8a85a]" />
                Cursor Grab
              </>
            )}
          </button>

          {/* Stand Up when seated */}
          {seatLabel && (
            <button
              type="button"
              onClick={onStandUp}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#3b2b1e] hover:bg-[#4d3828] text-[#f6deb7] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              Stand Up
            </button>
          )}

          {/* Bookshelf Collection Button */}
          <button
            type="button"
            onClick={() => setOpenDrawer((d) => (d === 'books' ? 'none' : 'books'))}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              openDrawer === 'books'
                ? 'bg-[#e8a85a] text-[#1a110b]'
                : 'bg-[#261c15] hover:bg-[#33261c] text-[#f0e3cf]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Books
          </button>

          {/* Audio Drawer & Mute */}
          <button
            type="button"
            onClick={() => setOpenDrawer((d) => (d === 'audio' ? 'none' : 'audio'))}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              openDrawer === 'audio'
                ? 'bg-[#e8a85a] text-[#1a110b]'
                : 'bg-[#261c15] hover:bg-[#33261c] text-[#f0e3cf]'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            Ambience
          </button>

          <button
            type="button"
            onClick={() => onUpdateAudio({ muted: !audioSettings.muted })}
            className="p-1.5 rounded-md bg-[#261c15] hover:bg-[#33261c] text-[#f0e3cf] cursor-pointer transition-colors shrink-0"
            aria-label={audioSettings.muted ? 'Unmute audio' : 'Mute audio'}
            title={audioSettings.muted ? 'Unmute (M)' : 'Mute (M)'}
          >
            {audioSettings.muted ? (
              <VolumeX className="w-4 h-4 text-[#d17764]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#e8a85a]" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
