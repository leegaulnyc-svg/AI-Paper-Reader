
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AppStatus } from './types';
import type { AppState, PlaybackState, PrebuiltVoice, Voice } from './types';
import { extractTextFromPdf } from './utils/pdfUtils';
import { generateSummary, generateSpeech } from './services/geminiService';
import { decode, decodeAudioData, concatenateAudioBuffers } from './utils/audioUtils';
import { chunkText, extractCoreContent } from './utils/textUtils';
import FileUpload from './components/FileUpload';
import SummaryDisplay from './components/SummaryDisplay';
import Screen from './components/Screen';
import Controls from './components/Controls';

const availableVoices: Voice[] = [
  { id: 'Zephyr', name: 'Zephyr (Male, Calm)' },
  { id: 'Puck', name: 'Puck (Male, Playful)' },
  { id: 'Kore', name: 'Kore (Female, Clear)' },
  { id: 'Charon', name: 'Charon (Male, Deep)' },
];

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>({
    status: AppStatus.IDLE,
    summary: '',
    fullText: '',
    error: null,
    audioGenerationProgress: null,
  });

  const [selectedVoice, setSelectedVoice] = useState<PrebuiltVoice>('Zephyr');
  const [samplingVoice, setSamplingVoice] = useState<PrebuiltVoice | null>(null);

  const [audioBuffers, setAudioBuffers] = useState<{ summary: AudioBuffer | null; fullText: AudioBuffer | null }>({
    summary: null,
    fullText: null,
  });

  const [playbackState, setPlaybackState] = useState<PlaybackState>({
    activeTrack: 'IDLE',
    isPlaying: false,
    currentTime: 0,
    duration: 0,
  });

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const sampleAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackStartTimeRef = useRef(0);
  const pausedOffsetRef = useRef(0);
  const animationFrameRef = useRef(0);

  const resetPlaybackState = () => {
    if (audioSourceRef.current) {
        audioSourceRef.current.onended = null;
        try {
            audioSourceRef.current.stop();
        } catch (e) {
            // Ignore errors from stopping an already stopped source
        }
    }
    cancelAnimationFrame(animationFrameRef.current);
    setPlaybackState({
        activeTrack: 'IDLE',
        isPlaying: false,
        currentTime: 0,
        duration: 0,
    });
    pausedOffsetRef.current = 0;
    playbackStartTimeRef.current = 0;
  };

  const fullReset = () => {
    resetPlaybackState();
    setAppState({
      status: AppStatus.IDLE,
      summary: '',
      fullText: '',
      error: null,
      audioGenerationProgress: null,
    });
    setAudioBuffers({ summary: null, fullText: null });
  };

  const generateAllAudio = useCallback(async (summaryText: string, fullText: string, voice: PrebuiltVoice) => {
    setAppState(prev => ({ ...prev, status: AppStatus.GENERATING_AUDIO, audioGenerationProgress: null }));
    resetPlaybackState();

    if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
    const audioContext = audioContextRef.current;
    
    // We handle summary generation separately. If it fails, the whole process should fail.
    const summaryAudioPromise = generateSpeech(summaryText, voice);
    
    const TTS_CHUNK_LIMIT = 4500;
    const textChunks = chunkText(fullText, TTS_CHUNK_LIMIT);
    let completedChunks = 0;
    const totalChunks = textChunks.length;
    
    setAppState(prev => ({
      ...prev,
      audioGenerationProgress: { current: 0, total: totalChunks },
    }));

    // Generate audio for each chunk, but catch individual errors.
    const chunkPromises = textChunks.map((chunk, index) => 
      generateSpeech(chunk, voice)
        .then(audioData => {
          completedChunks++;
          setAppState(prev => ({
            ...prev,
            audioGenerationProgress: { current: completedChunks, total: totalChunks },
          }));
          return audioData;
        })
        .catch(error => {
          console.warn(`Failed to synthesize audio for chunk ${index + 1}/${totalChunks}. Skipping this chunk.`, error);
          completedChunks++;
          setAppState(prev => ({
            ...prev,
            audioGenerationProgress: { current: completedChunks, total: totalChunks },
          }));
          return null; // Indicate failure for this chunk
        })
    );
    
    // Wait for summary and all text chunks (some might be null)
    const [summaryAudioData, ...fullTextAudioResults] = await Promise.all([
      summaryAudioPromise,
      ...chunkPromises,
    ]);

    // Filter out the nulls from failed chunks
    const successfulFullTextAudio = fullTextAudioResults.filter((data): data is string => data !== null);

    // If there are chunks but none of them succeeded, it's a failure.
    if (textChunks.length > 0 && successfulFullTextAudio.length === 0) {
        throw new Error("All audio chunks failed to generate. The content might be blocked.");
    }

    // Decode all successful audio data
    const summaryDecodePromise = decodeAudioData(decode(summaryAudioData), audioContext, 24000, 1);
    const fullTextDecodePromises = successfulFullTextAudio.map(data => decodeAudioData(decode(data), audioContext, 24000, 1));
    
    const [decodedSummary, ...decodedFullTextChunks] = await Promise.all([
        summaryDecodePromise,
        ...fullTextDecodePromises,
    ]);
    
    const decodedFullText = concatenateAudioBuffers(decodedFullTextChunks, audioContext);

    setAudioBuffers({ summary: decodedSummary, fullText: decodedFullText });
    setAppState(prev => ({ ...prev, status: AppStatus.READY, audioGenerationProgress: null }));
  }, []);

  const handleFileSelect = useCallback(async (file: File) => {
    fullReset();
    setAppState(prev => ({ ...prev, status: AppStatus.PROCESSING_PDF }));

    try {
      const rawText = await extractTextFromPdf(file);
      // By extracting the core content, we make the audio generation faster
      // and ensure the summary and audio are based on the same text.
      const coreText = extractCoreContent(rawText);

      setAppState(prev => ({ ...prev, status: AppStatus.GENERATING_SUMMARY, fullText: coreText }));

      const summaryText = await generateSummary(coreText);
      setAppState(prev => ({ ...prev, summary: summaryText }));
      
      await generateAllAudio(summaryText, coreText, selectedVoice);

    } catch (err) {
      console.error(err);
      resetPlaybackState();
      setAppState(prev => ({ ...prev, status: AppStatus.ERROR, error: err instanceof Error ? err.message : 'An unknown error occurred.', audioGenerationProgress: null }));
    }
  }, [selectedVoice, generateAllAudio]);

  const handleVoiceChange = useCallback(async (newVoice: PrebuiltVoice) => {
    setSelectedVoice(newVoice);
    if (appState.status === AppStatus.READY && appState.summary && appState.fullText) {
      try {
        await generateAllAudio(appState.summary, appState.fullText, newVoice);
      } catch (err) {
        console.error(err);
        resetPlaybackState();
        setAppState(prev => ({ ...prev, status: AppStatus.ERROR, error: err instanceof Error ? err.message : 'An unknown error occurred.', audioGenerationProgress: null }));
      }
    }
  }, [appState.status, appState.summary, appState.fullText, generateAllAudio]);

  const handleSampleVoice = useCallback(async (voice: PrebuiltVoice) => {
    if (samplingVoice) {
      if (sampleAudioSourceRef.current) {
        try { sampleAudioSourceRef.current.stop(); } catch (e) {}
        sampleAudioSourceRef.current = null;
      }
      setSamplingVoice(null);
      if (samplingVoice === voice) return;
    }

    setSamplingVoice(voice);

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const audioData = await generateSpeech("This is a sample of the selected voice.", voice);
      const audioBuffer = await decodeAudioData(decode(audioData), audioContextRef.current, 24000, 1);
      
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.start();
      
      sampleAudioSourceRef.current = source;
      
      source.onended = () => {
        if (sampleAudioSourceRef.current === source) {
          setSamplingVoice(null);
          sampleAudioSourceRef.current = null;
        }
      };
    } catch (err) {
      console.error("Failed to play voice sample:", err);
      setSamplingVoice(null);
    }
  }, [samplingVoice]);


  const play = useCallback((type: 'SUMMARY' | 'FULL_TEXT', offset = 0) => {
    if (!audioContextRef.current) return;
    if (audioSourceRef.current) {
        audioSourceRef.current.onended = null;
        try { audioSourceRef.current.stop(); } catch (e) {}
    }
    if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
    }

    const bufferToPlay = type === 'SUMMARY' ? audioBuffers.summary : audioBuffers.fullText;
    if (!bufferToPlay) return;

    const source = audioContextRef.current.createBufferSource();
    source.buffer = bufferToPlay;
    source.connect(audioContextRef.current.destination);
    source.start(0, offset);
    
    source.onended = () => {
        if (audioSourceRef.current === source) {
            resetPlaybackState();
        }
    };
    
    audioSourceRef.current = source;
    pausedOffsetRef.current = offset;
    playbackStartTimeRef.current = audioContextRef.current.currentTime;
    
    setPlaybackState({
        activeTrack: type,
        isPlaying: true,
        currentTime: offset,
        duration: bufferToPlay.duration,
    });
  }, [audioBuffers]);

  const pause = useCallback(() => {
    if (!audioSourceRef.current || !audioContextRef.current) return;
    
    cancelAnimationFrame(animationFrameRef.current);
    const elapsedTime = audioContextRef.current.currentTime - playbackStartTimeRef.current;
    pausedOffsetRef.current = pausedOffsetRef.current + elapsedTime;
    
    audioSourceRef.current.onended = null;
    try { audioSourceRef.current.stop(); } catch (e) {}
    audioSourceRef.current = null;
    
    setPlaybackState(prev => ({ ...prev, isPlaying: false }));
  }, []);

  const handlePlayPause = useCallback((type: 'SUMMARY' | 'FULL_TEXT') => {
    if (playbackState.activeTrack !== type) {
      play(type, 0);
    } else {
      if (playbackState.isPlaying) {
        pause();
      } else {
        play(type, pausedOffsetRef.current);
      }
    }
  }, [playbackState, play, pause]);

  const handleSeek = useCallback((time: number) => {
    if (playbackState.activeTrack !== 'IDLE') {
      const newTime = Math.max(0, Math.min(time, playbackState.duration));
      play(playbackState.activeTrack, newTime);
    }
  }, [playbackState.activeTrack, playbackState.duration, play]);

  const handleScrub = useCallback((amount: number) => {
    handleSeek(playbackState.currentTime + amount);
  }, [playbackState.currentTime, handleSeek]);

  useEffect(() => {
    const updateProgress = () => {
      if (!playbackState.isPlaying || !audioContextRef.current) return;

      const elapsedTime = audioContextRef.current.currentTime - playbackStartTimeRef.current;
      const newTime = pausedOffsetRef.current + elapsedTime;

      setPlaybackState(prev => ({ ...prev, currentTime: Math.min(newTime, prev.duration) }));
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    };

    if (playbackState.isPlaying) {
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    } else {
      cancelAnimationFrame(animationFrameRef.current);
    }

    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [playbackState.isPlaying, playbackState.duration]);

  const isProcessing = appState.status !== AppStatus.IDLE && appState.status !== AppStatus.ERROR && appState.status !== AppStatus.READY;

  return (
    <div className="min-h-screen bg-gray-800 text-gray-800 flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-4xl mx-auto bg-device-bg rounded-lg shadow-2xl p-6 border-t-2 border-white/20 font-sans">
        
        <header className="mb-4">
          <h1 className="text-2xl font-bold text-button-dark tracking-wide">
            A.I. PAPER READER
          </h1>
          <h2 className="text-sm font-semibold text-accent-orange tracking-widest">
            ペーパーリーダー
          </h2>
        </header>

        <main className="space-y-4">
          <Screen 
            status={appState.status}
            error={appState.error}
            progress={appState.audioGenerationProgress}
            playbackState={playbackState}
            onSeek={handleSeek}
          />
          
          {appState.status === AppStatus.IDLE && (
            <FileUpload onFileSelect={handleFileSelect} disabled={false} />
          )}

          {isProcessing && (
            <div className="text-center p-8 bg-gray-200/50 rounded-md border border-medium-gray/30">
                <p className="font-mono text-medium-gray animate-pulse">PROCESSING...</p>
            </div>
          )}

          {(appState.status === AppStatus.IDLE || appState.status === AppStatus.READY) && (
            <Controls 
              status={appState.status}
              onPlayPause={handlePlayPause}
              onScrub={handleScrub}
              playbackState={playbackState}
              hasSummary={!!audioBuffers.summary}
              hasFullText={!!audioBuffers.fullText}
              voices={availableVoices}
              selectedVoice={selectedVoice}
              onVoiceChange={handleVoiceChange}
              onSampleVoice={handleSampleVoice}
              samplingVoice={samplingVoice}
              disabled={isProcessing}
            />
          )}
          
          {appState.status === AppStatus.READY && (
            <SummaryDisplay summary={appState.summary} />
          )}

          {appState.status === AppStatus.ERROR && (
             <div className="text-center p-4">
                 <button onClick={fullReset}
                  className="mt-4 px-6 py-2 bg-accent-orange text-white rounded-md font-semibold text-lg tracking-wider hover:bg-red-700 transition-all duration-150 active:transform active:translate-y-px shadow-md">
                    TRY AGAIN
                 </button>
                 <p className="text-sm text-medium-gray mt-3 font-mono">{appState.error}</p>
             </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
