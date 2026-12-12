export type GamePhase = 'title' | 'playing' | 'paused';

export type LookMode = 'pointerLock' | 'cursorGrab';

export type RoomName = 'Hearth Room' | 'Grand Library' | 'Rainy Reading Nook';

export type MusicTrackId = 'fireside' | 'rainCedar' | 'midnightLibrary';

export interface BookPage {
  chapter?: string;
  text: string;
}

export interface BookData {
  id: string;
  title: string;
  author: string;
  subtitle: string;
  year: string;
  spineColor: string;
  accentColor: string;
  locationLabel: string;
  epigraph: string;
  pages: BookPage[];
}

export interface AudioMixSettings {
  muted: boolean;
  masterVolume: number;
  fireVolume: number;
  rainVolume: number;
  musicVolume: number;
  musicEnabled: boolean;
  trackId: MusicTrackId;
}

export interface HoveredInteraction {
  id: string;
  label: string;
  actionHint: string;
  category: 'book' | 'furniture' | 'fireplace' | 'music' | 'lamp' | 'seat';
}

export interface EngineCallbacks {
  onHoverChange: (hovered: HoveredInteraction | null) => void;
  onOpenBook: (bookId: string) => void;
  onRoomChange: (room: RoomName) => void;
  onSeatChange: (seatLabel: string | null) => void;
  onPointerLockChange: (locked: boolean) => void;
  onToast: (message: string) => void;
  onAudioStateSync: (patch: Partial<AudioMixSettings>) => void;
  onRequestPause: () => void;
  onForceLookMode: (mode: LookMode) => void;
}
