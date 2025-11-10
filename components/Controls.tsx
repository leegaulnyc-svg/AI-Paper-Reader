import React from 'react';
// FIX: Changed to a regular import to allow using AppStatus enum as a value.
import { type PlaybackState, type PrebuiltVoice, type Voice, AppStatus } from '../types';

interface ControlsProps {
  onPlayPause: (type: 'SUMMARY' | 'FULL_TEXT') => void;
  onScrub: (amount: number) => void;
  playbackState: PlaybackState;
  hasSummary: boolean;
  hasFullText: boolean;
  voices: Voice[];
  selectedVoice: PrebuiltVoice;
  onVoiceChange: (voice: PrebuiltVoice) => void;
  onSampleVoice: (voice: PrebuiltVoice) => void;
  samplingVoice: PrebuiltVoice | null;
  disabled: boolean;
  status: AppStatus;
}

const ControlButton: React.FC<{onClick: () => void, children: React.ReactNode, className?: string, 'aria-label': string}> = ({ onClick, children, className, 'aria-label': ariaLabel }) => (
    <button 
        onClick={onClick} 
        aria-label={ariaLabel}
        className={`w-16 h-12 flex items-center justify-center rounded-md transition-all duration-150 active:transform active:translate-y-px ${className}`}
    >
        <span className="font-mono font-bold text-lg">{children}</span>
    </button>
);

const Controls: React.FC<ControlsProps> = ({ 
    onPlayPause, 
    onScrub, 
    playbackState, 
    hasSummary, 
    hasFullText, 
    voices,
    selectedVoice,
    onVoiceChange,
    onSampleVoice,
    samplingVoice,
    disabled,
    status
}) => {
  const isSummaryActive = playbackState.activeTrack === 'SUMMARY';
  const isFullTextActive = playbackState.activeTrack === 'FULL_TEXT';
  const isPlaying = playbackState.isPlaying;
  const isReady = status === AppStatus.READY;
  
  return (
    <div className={`grid grid-cols-1 ${isReady ? 'md:grid-cols-3' : ''} gap-4`}>
        {/* Main Play Buttons */}
        {isReady && (
            <div className="md:col-span-1 space-y-2">
                <button
                    onClick={() => onPlayPause('SUMMARY')}
                    disabled={!hasSummary || disabled}
                    className={`w-full flex items-center justify-center p-4 rounded-md text-white font-semibold text-lg tracking-wider transition-all duration-150 active:transform active:translate-y-px shadow-md disabled:opacity-50 disabled:cursor-not-allowed ${isSummaryActive && isPlaying ? 'bg-accent-orange' : 'bg-button-dark hover:bg-black'}`}
                >
                    {isSummaryActive && isPlaying ? 'PAUSE' : 'PLAY'} SUMMARY
                </button>
                <button
                    onClick={() => onPlayPause('FULL_TEXT')}
                    disabled={!hasFullText || disabled}
                    className={`w-full flex items-center justify-center p-4 rounded-md text-white font-semibold text-lg tracking-wider transition-all duration-150 active:transform active:translate-y-px shadow-md disabled:opacity-50 disabled:cursor-not-allowed ${isFullTextActive && isPlaying ? 'bg-accent-orange' : 'bg-button-dark hover:bg-black'}`}
                >
                    {isFullTextActive && isPlaying ? 'PAUSE' : 'PLAY'} FULL TEXT
                </button>
            </div>
        )}
        
        {/* Scrub Controls & Voice Selector */}
        <div className={isReady ? "md:col-span-2 grid grid-cols-2 gap-4" : "w-full max-w-md mx-auto"}>
            <div className="bg-gray-200/50 p-4 rounded-md flex flex-col justify-between border border-medium-gray/30 h-full">
                <label className="block text-xs font-bold text-medium-gray tracking-widest mb-2">
                    CHOOSE A VOICE
                </label>
                <div className="space-y-3 mt-1">
                    {voices.map((voice) => (
                        <div key={voice.id} className="flex items-center justify-between text-sm">
                            <div className="flex items-center">
                                <input
                                    type="radio"
                                    id={`voice-${voice.id}`}
                                    name="voice-selection"
                                    value={voice.id}
                                    checked={selectedVoice === voice.id}
                                    onChange={() => onVoiceChange(voice.id)}
                                    disabled={disabled}
                                    className="w-4 h-4 text-accent-orange bg-gray-100 border-gray-300 focus:ring-accent-orange"
                                />
                                <label htmlFor={`voice-${voice.id}`} className="ml-3 block font-medium text-button-dark">
                                    {voice.name}
                                </label>
                            </div>
                            <button
                                onClick={() => onSampleVoice(voice.id)}
                                disabled={samplingVoice === voice.id || disabled}
                                className="p-1 rounded-full hover:bg-medium-gray/30 disabled:opacity-50 disabled:cursor-wait"
                                aria-label={`Sample voice ${voice.name}`}
                            >
                                {samplingVoice === voice.id ? (
                                    <svg className="animate-spin h-5 w-5 text-button-dark" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-button-dark" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                                    </svg>
                                )}
                            </button>
                        </div>
                    ))}
                </div>
            </div>
            
            {isReady && (
                <div className="bg-gray-200/50 p-4 rounded-md flex flex-col justify-between border border-medium-gray/30">
                     <label className="block text-xs font-bold text-medium-gray tracking-widest mb-2">
                        TRANSPORT
                    </label>
                    <div className="flex items-center justify-around">
                        <ControlButton onClick={() => onScrub(-10)} aria-label="Scrub backward 10 seconds" className="bg-light-gray text-button-dark hover:bg-medium-gray">-10</ControlButton>
                        <button onClick={() => onPlayPause(playbackState.activeTrack === 'IDLE' ? 'SUMMARY' : playbackState.activeTrack)} aria-label={isPlaying ? "Pause" : "Play"} className={`w-16 h-12 flex items-center justify-center rounded-md transition-all duration-150 active:transform active:translate-y-px ${isPlaying ? 'bg-accent-orange' : 'bg-button-dark'} text-white hover:bg-black`}>
                            {isPlaying ? 
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="currentColor" viewBox="0 0 16 16"><path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5m5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5"/></svg> :
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="currentColor" viewBox="0 0 16 16"><path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393"/></svg>
                            }
                        </button>
                        <ControlButton onClick={() => onScrub(10)} aria-label="Scrub forward 10 seconds" className="bg-light-gray text-button-dark hover:bg-medium-gray">+10</ControlButton>
                    </div>
                </div>
            )}
        </div>
    </div>
  );
};

export default Controls;