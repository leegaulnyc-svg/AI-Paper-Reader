
export enum AppStatus {
  IDLE = 'IDLE',
  PROCESSING_PDF = 'PROCESSING_PDF',
  GENERATING_SUMMARY = 'GENERATING_SUMMARY',
  GENERATING_AUDIO = 'GENERATING_AUDIO',
  READY = 'READY',
  ERROR = 'ERROR',
}

export type PrebuiltVoice = 'Zephyr' | 'Puck' | 'Kore' | 'Charon';

export interface Voice {
  id: PrebuiltVoice;
  name: string;
}

export interface AppState {
  status: AppStatus;
  summary: string;
  fullText: string;
  error: string | null;
  audioGenerationProgress?: { current: number; total: number } | null;
}

export interface PlaybackState {
  activeTrack: 'IDLE' | 'SUMMARY' | 'FULL_TEXT';
  isPlaying: boolean;
  currentTime: number;
  duration: number;
}
