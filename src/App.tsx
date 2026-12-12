import { useCallback, useEffect, useRef, useState } from 'react';
import { CozyAudioEngine } from './audio/cozyAudio';
import { BookReaderModal } from './components/BookReaderModal';
import { HudOverlay } from './components/HudOverlay';
import { TitleScreen } from './components/TitleScreen';
import { BOOKS_BY_ID } from './data/books';
import { HouseEngine } from './scene/HouseEngine';
import {
  AudioMixSettings,
  GamePhase,
  HoveredInteraction,
  LookMode,
  RoomName,
} from './types/game';

const STORAGE_BOOKS_KEY = 'hearth_margin_books_read_v1';
const STORAGE_BOOK_PAGES_KEY = 'hearth_margin_book_pages_v1';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HouseEngine | null>(null);
  const audioRef = useRef<CozyAudioEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [lookMode, setLookMode] = useState<LookMode>('pointerLock');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [currentRoom, setCurrentRoom] = useState<RoomName>('Hearth Room');
  const [hovered, setHovered] = useState<HoveredInteraction | null>(null);
  const [seatLabel, setSeatLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [bookPages, setBookPages] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BOOK_PAGES_KEY);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });
  const [discoveredBookIds, setDiscoveredBookIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BOOKS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [audioSettings, setAudioSettings] = useState<AudioMixSettings>({
    muted: false,
    masterVolume: 0.78,
    fireVolume: 0.72,
    rainVolume: 0.65,
    musicVolume: 0.55,
    musicEnabled: true,
    trackId: 'fireside',
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const openBook = useCallback((bookId: string) => {
    if (!BOOKS_BY_ID[bookId]) return;
    audioRef.current?.playPageTurn();
    setActiveBookId(bookId);
    engineRef.current?.setBookModalOpen(true);

    setDiscoveredBookIds((prev) => {
      if (prev.includes(bookId)) return prev;
      const next = [...prev, bookId];
      try {
        localStorage.setItem(STORAGE_BOOKS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const closeBook = useCallback(() => {
    audioRef.current?.playPageTurn();
    setActiveBookId(null);
    engineRef.current?.setBookModalOpen(false);
  }, []);

  const handleBookPageChange = useCallback(
    (nextPage: number) => {
      if (!activeBookId) return;
      audioRef.current?.playPageTurn();
      setBookPages((prev) => {
        const next = { ...prev, [activeBookId]: nextPage };
        try {
          localStorage.setItem(STORAGE_BOOK_PAGES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [activeBookId],
  );

  // Mount Three.js engine once inside dedicated isolated container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new CozyAudioEngine();
    audioRef.current = audio;

    const engine = new HouseEngine(mount, audio, {
      onHoverChange: (nextHovered) => setHovered(nextHovered),
      onOpenBook: (bookId) => openBook(bookId),
      onRoomChange: (room) => setCurrentRoom(room),
      onSeatChange: (label) => setSeatLabel(label),
      onPointerLockChange: (locked) => setPointerLocked(locked),
      onToast: (msg) => showToast(msg),
      onAudioStateSync: (patch) => setAudioSettings((prev) => ({ ...prev, ...patch })),
      onRequestPause: () => {
        setPhase('paused');
        engineRef.current?.setPhase('paused');
      },
      onForceLookMode: (mode) => setLookMode(mode),
    });
    engineRef.current = engine;

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, [openBook, showToast]);

  const handleStartGame = useCallback(() => {
    audioRef.current?.init();
    setPhase('playing');
    engineRef.current?.setPhase('playing');
    engineRef.current?.setLookMode(lookMode);
    if (lookMode === 'pointerLock') {
      engineRef.current?.requestPointerLock();
    }
  }, [lookMode]);

  const handleResumeGame = useCallback(() => {
    audioRef.current?.init();
    setPhase('playing');
    engineRef.current?.setPhase('playing');
    if (lookMode === 'pointerLock') {
      engineRef.current?.requestPointerLock();
    }
  }, [lookMode]);

  const handleLookModeChange = useCallback(
    (nextMode: LookMode) => {
      setLookMode(nextMode);
      engineRef.current?.setLookMode(nextMode);
      showToast(
        nextMode === 'pointerLock'
          ? 'Relative Mouse Mode — click viewport to lock cursor.'
          : 'Cursor Grab Mode — click and drag to look around.',
      );
    },
    [showToast],
  );

  const handleUpdateAudio = useCallback((patch: Partial<AudioMixSettings>) => {
    audioRef.current?.init();
    if (audioRef.current) {
      const updated = audioRef.current.updateSettings(patch);
      setAudioSettings(updated);
    } else {
      setAudioSettings((prev) => ({ ...prev, ...patch }));
    }
  }, []);

  // Global keyboard shortcuts (Enter/Space on title, V look mode, M mute, H hide dock)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleStartGame();
        return;
      }

      if (phase === 'paused' && e.key === 'Escape') {
        e.preventDefault();
        handleResumeGame();
        return;
      }

      if (phase !== 'playing' || activeBookId) return;

      if (e.code === 'KeyV') {
        handleLookModeChange(lookMode === 'pointerLock' ? 'cursorGrab' : 'pointerLock');
      } else if (e.code === 'KeyM') {
        handleUpdateAudio({ muted: !audioSettings.muted });
      } else if (e.code === 'KeyH') {
        setDockCollapsed((c) => !c);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    activeBookId,
    lookMode,
    audioSettings.muted,
    handleStartGame,
    handleResumeGame,
    handleLookModeChange,
    handleUpdateAudio,
  ]);

  const activeBook = activeBookId ? BOOKS_BY_ID[activeBookId] : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#14100d]">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {phase === 'title' && (
        <TitleScreen
          lookMode={lookMode}
          onSelectLookMode={(m) => {
            setLookMode(m);
            engineRef.current?.setLookMode(m);
          }}
          onStart={handleStartGame}
        />
      )}

      {phase === 'playing' && (
        <HudOverlay
          currentRoom={currentRoom}
          lookMode={lookMode}
          pointerLocked={pointerLocked}
          hovered={hovered}
          seatLabel={seatLabel}
          toast={toast}
          discoveredBookIds={discoveredBookIds}
          audioSettings={audioSettings}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setDockCollapsed((c) => !c)}
          onChangeLookMode={handleLookModeChange}
          onTeleportRoom={(room) => {
            engineRef.current?.teleportToRoom(room);
            showToast(`Stepped into the ${room}`);
          }}
          onStandUp={() => engineRef.current?.standUp()}
          onUpdateAudio={handleUpdateAudio}
          onOpenBookFromCatalog={openBook}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f0b08]/80 p-6">
          <div className="w-full max-w-sm rounded-xl bg-[#1a130e] border border-[#e8a85a]/30 p-7 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-semibold text-[#f8f1e5] mb-2">
              Paused
            </h2>
            <p className="text-xs text-[#c5b59f] mb-6">
              The hearth continues crackling softly while you rest.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleResumeGame}
                className="w-full py-2.5 rounded-lg bg-[#e8a85a] hover:bg-[#f0b76e] text-[#1a110b] font-semibold text-sm cursor-pointer transition-colors"
              >
                Resume Exploring
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('title');
                  engineRef.current?.setPhase('title');
                }}
                className="w-full py-2.5 rounded-lg bg-[#281e17] hover:bg-[#35281f] text-[#e5d8c4] text-sm cursor-pointer transition-colors"
              >
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {activeBook && (
        <BookReaderModal
          book={activeBook}
          pageIndex={bookPages[activeBook.id] ?? 0}
          onChangePage={handleBookPageChange}
          onClose={closeBook}
        />
      )}
    </div>
  );
}
