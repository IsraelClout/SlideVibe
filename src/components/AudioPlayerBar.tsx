import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Volume2,
  Settings,
  Sparkles,
  ChevronUp,
  ChevronDown,
  X,
  FileText,
} from 'lucide-react';
import { speechService } from '../services/speechService';
import { geminiService } from '../services/geminiService';
import type { AudioLessonChapter } from '../types';

interface AudioPlayerBarProps {
  title: string;
  subtitle?: string;
  chapters: AudioLessonChapter[];
  initialChapterIndex?: number;
  autoPlay?: boolean;
  onClose?: () => void;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  title,
  subtitle,
  chapters,
  initialChapterIndex = 0,
  autoPlay = true,
  onClose,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentChapterIdx, setCurrentChapterIdx] = useState(initialChapterIndex);
  const [rate, setRate] = useState(1.0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showVoices, setShowVoices] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [isGeneratingGeminiTTS, setIsGeneratingGeminiTTS] = useState(false);
  const [geminiTTSAudioBase64, setGeminiTTSAudioBase64] = useState<string | null>(null);

  useEffect(() => {
    // Load voices
    const voices = speechService.getVoices();
    setAvailableVoices(voices);
    const curr = speechService.getSelectedVoice();
    if (curr) setSelectedVoiceURI(curr.voiceURI);

    if (autoPlay && chapters.length > 0) {
      startPlayback(initialChapterIndex);
    }

    return () => {
      speechService.stop();
    };
  }, [chapters]);

  const handlePlayPause = () => {
    if (isPlaying) {
      if (isPaused) {
        speechService.resume();
        setIsPaused(false);
      } else {
        speechService.pause();
        setIsPaused(true);
      }
    } else {
      startPlayback(currentChapterIdx);
    }
  };

  const startPlayback = (chapterIndex = 0) => {
    if (chapters.length === 0) return;

    const formattedChapters = chapters.map((ch) => ({
      title: ch.title,
      text: ch.fullNarrative || (ch.dialogue?.map((d) => `${d.speaker}: ${d.text}`).join('. ') ?? ''),
      speaker: ch.speaker,
    }));

    setIsPlaying(true);
    setIsPaused(false);
    setCurrentChapterIdx(chapterIndex);

    speechService.playChapters(formattedChapters, chapterIndex, {
      onStart: () => {
        setIsPlaying(true);
        setIsPaused(false);
      },
      onPause: () => setIsPaused(true),
      onResume: () => setIsPaused(false),
      onEnd: () => {
        setIsPlaying(false);
        setIsPaused(false);
      },
      onChapterChange: (idx) => setCurrentChapterIdx(idx),
      onError: (err) => {
        if (
          err === 'interrupted' ||
          err === 'canceled' ||
          err?.error === 'interrupted' ||
          err?.error === 'canceled'
        ) {
          return;
        }
        console.warn('Speech playback status:', err);
        setIsPlaying(false);
        setIsPaused(false);
      },
    });
  };

  const handleStop = () => {
    speechService.stop();
    setIsPlaying(false);
    setIsPaused(false);
  };

  const handleNext = () => {
    if (currentChapterIdx < chapters.length - 1) {
      speechService.nextChapter();
      setCurrentChapterIdx((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentChapterIdx > 0) {
      speechService.prevChapter();
      setCurrentChapterIdx((prev) => prev - 1);
    }
  };

  const handleRateChange = (newRate: number) => {
    setRate(newRate);
    speechService.setRate(newRate);
  };

  const handleVoiceChange = (uri: string) => {
    setSelectedVoiceURI(uri);
    speechService.setVoice(uri);
  };

  // Generate high-fidelity Gemini 3.8 Flash TTS for current chapter
  const handleGenerateGeminiTTS = async () => {
    const currentChapter = chapters[currentChapterIdx];
    if (!currentChapter) return;

    setIsGeneratingGeminiTTS(true);
    try {
      const isTwoHost = Boolean(currentChapter.dialogue && currentChapter.dialogue.length >= 2);
      const res = await geminiService.generateTTS({
        text: currentChapter.fullNarrative,
        dialogues: currentChapter.dialogue,
        isTwoHost,
        speakerA: 'Alex',
        speakerB: 'Sam',
      });

      if (res.audioBase64) {
        setGeminiTTSAudioBase64(res.audioBase64);
        speechService.playAudioWav(res.audioBase64, {
          onStart: () => {
            setIsPlaying(true);
            setIsPaused(false);
          },
          onEnd: () => {
            setIsPlaying(false);
            setIsPaused(false);
          },
        });
      }
    } catch (err: any) {
      alert(`Could not generate AI voice: ${err.message || 'Error'}`);
    } finally {
      setIsGeneratingGeminiTTS(false);
    }
  };

  const activeChapter = chapters[currentChapterIdx] || chapters[0];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 transition-all duration-300">
      <div className="max-w-5xl mx-auto glass-panel rounded-2xl p-4 shadow-2xl border border-indigo-500/20 bg-slate-900/90 backdrop-blur-xl">
        {/* Expanded Read-along drawer */}
        {isExpanded && activeChapter && (
          <div className="mb-4 p-4 rounded-xl bg-slate-950/70 border border-slate-800 max-h-60 overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-indigo-400 tracking-wider uppercase flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Read-Along Script &bull; Chapter {activeChapter.chapterNumber}: {activeChapter.title}
              </span>
              {activeChapter.speaker && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Speaker: {activeChapter.speaker}
                </span>
              )}
            </div>

            {activeChapter.dialogue && activeChapter.dialogue.length > 0 ? (
              <div className="space-y-3">
                {activeChapter.dialogue.map((d, i) => (
                  <div key={i} className="flex gap-2.5 items-start">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${d.speaker === 'Sam' ? 'bg-purple-900/40 text-purple-300' : 'bg-blue-900/40 text-blue-300'}`}>
                      {d.speaker}:
                    </span>
                    <p className="text-sm text-slate-300 leading-relaxed">{d.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-200 leading-relaxed font-normal whitespace-pre-line">
                {activeChapter.fullNarrative}
              </p>
            )}
          </div>
        )}

        {/* Player controls bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Chapter info */}
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 transition-colors"
              title={isExpanded ? 'Collapse script' : 'Expand read-along script'}
            >
              {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronUp className="w-5 h-5" />}
            </button>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300">
                  Ch {currentChapterIdx + 1}/{chapters.length || 1}
                </span>
                <h4 className="text-sm font-semibold text-white truncate max-w-xs md:max-w-md">
                  {activeChapter?.title || title}
                </h4>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {subtitle || title}
              </p>
            </div>
          </div>

          {/* Center transport buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrev}
              disabled={currentChapterIdx <= 0}
              className="p-2 text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
              title="Previous chapter"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={handlePlayPause}
              className="p-3.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 active:scale-95 transition-all"
              title={isPlaying && !isPaused ? 'Pause' : 'Play'}
            >
              {isPlaying && !isPaused ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={handleStop}
              className="p-2 text-slate-400 hover:text-rose-400 transition-colors"
              title="Stop"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>

            <button
              onClick={handleNext}
              disabled={currentChapterIdx >= chapters.length - 1}
              className="p-2 text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
              title="Next chapter"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* Right speed, voice, and AI TTS button */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {/* Speed pills */}
            <div className="flex items-center bg-slate-800/80 rounded-lg p-0.5 border border-slate-700/60 text-xs">
              {[0.75, 1.0, 1.25, 1.5].map((s) => (
                <button
                  key={s}
                  onClick={() => handleRateChange(s)}
                  className={`px-2 py-1 rounded-md font-medium transition-colors ${
                    rate === s
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            {/* AI Studio TTS Button (Gemini 3.8 Flash TTS) */}
            <button
              onClick={handleGenerateGeminiTTS}
              disabled={isGeneratingGeminiTTS}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-500/20 to-purple-500/20 text-indigo-300 hover:bg-indigo-500/30 border border-indigo-500/30 text-xs font-medium transition-all"
              title="Generate ultra-realistic voice using Gemini 3.8 Flash TTS"
            >
              <Sparkles className={`w-3.5 h-3.5 text-indigo-400 ${isGeneratingGeminiTTS ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">
                {isGeneratingGeminiTTS ? 'Generating...' : 'Gemini AI Voice'}
              </span>
            </button>

            {/* Voice settings toggle */}
            <button
              onClick={() => setShowVoices(!showVoices)}
              className="p-2 rounded-lg bg-slate-800/80 text-slate-300 hover:text-white border border-slate-700/60 transition-colors"
              title="Voice selection"
            >
              <Volume2 className="w-4 h-4" />
            </button>

            {onClose && (
              <button
                onClick={() => {
                  handleStop();
                  onClose();
                }}
                className="p-2 text-slate-400 hover:text-slate-200 transition-colors"
                title="Close player"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Voice Selection Drawer */}
        {showVoices && availableVoices.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Browser Voice:</span>
            <select
              value={selectedVoiceURI}
              onChange={(e) => handleVoiceChange(e.target.value)}
              className="bg-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 border border-slate-700 max-w-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              {availableVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-500 italic">
              100% native on-device speech synthesis (zero latency)
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
