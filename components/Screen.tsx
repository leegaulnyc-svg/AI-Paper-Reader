import React from 'react';
import { AppStatus } from '../types';
import type { PlaybackState } from '../types';
import { formatTime } from '../utils/timeUtils';

interface ScreenProps {
  status: AppStatus;
  error: string | null;
  progress?: { current: number; total: number } | null;
  playbackState: PlaybackState;
  onSeek: (time: number) => void;
}

const Screen: React.FC<ScreenProps> = ({ status, error, progress, playbackState, onSeek }) => {
  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSeek(parseFloat(e.target.value));
  };
    
  const getStatusContent = () => {
    switch (status) {
      case AppStatus.PROCESSING_PDF:
        return { message: 'READING PDF...', subtext: 'PLEASE WAIT' };
      case AppStatus.GENERATING_SUMMARY:
        return { message: 'GENERATING SUMMARY...', subtext: 'USING GEMINI AI' };
      case AppStatus.GENERATING_AUDIO:
        const progressText = progress ? `CHUNK ${progress.current}/${progress.total}` : 'INITIALIZING';
        return { message: 'SYNTHESIZING AUDIO...', subtext: progressText };
      case AppStatus.ERROR:
        return { message: 'SYSTEM ERROR', subtext: error?.substring(0, 50) || 'An unknown error occurred' };
      default:
        return { message: 'SYSTEM READY', subtext: 'LOAD A PDF TO START' };
    }
  };

  const content = getStatusContent();
  const isPlaybackActive = playbackState.activeTrack !== 'IDLE';
  const isError = status === AppStatus.ERROR;

  return (
    <div className="bg-screen-dark text-white rounded-md p-4 h-32 flex flex-col justify-between font-mono shadow-inner">
      {isPlaybackActive ? (
        <>
            <div className="flex justify-between items-baseline">
                <span className="text-xl font-bold text-accent-orange tracking-widest">{playbackState.activeTrack}</span>
                <div className="text-xl font-bold">
                    <span className="text-light-gray">{formatTime(playbackState.currentTime)}</span>
                    <span className="text-medium-gray/70"> / {formatTime(playbackState.duration)}</span>
                </div>
            </div>
            <div className="w-full">
                <input
                    type="range"
                    min="0"
                    max={playbackState.duration}
                    step="0.1"
                    value={playbackState.currentTime}
                    onChange={handleSeekChange}
                    className="w-full h-2 bg-button-dark rounded-full appearance-none cursor-pointer accent-orange"
                    style={{'--thumb-color': '#F94C18'} as React.CSSProperties} // For custom styling if needed
                />
            </div>
             <div className="flex justify-between text-xs text-medium-gray tracking-widest">
                <span>{playbackState.isPlaying ? 'PLAYING' : 'PAUSED'}</span>
                <span>AI-GENERATED SPEECH</span>
            </div>
        </>
      ) : (
        <>
            <div className="flex justify-between items-baseline">
                 <span className={`text-2xl font-bold tracking-wider ${isError ? 'text-accent-orange' : 'text-light-gray'}`}>{content.message}</span>
            </div>
            <div className="flex justify-end text-right">
                <span className={`text-lg tracking-widest ${isError ? 'text-light-gray' : 'text-medium-gray'}`}>{content.subtext}</span>
            </div>
        </>
      )}
    </div>
  );
};

export default Screen;