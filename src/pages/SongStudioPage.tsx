import React, { useState, useEffect } from 'react';
import {
  Music,
  Sparkles,
  Play,
  Download,
  AlertCircle,
  Volume2,
  Radio,
  Disc,
  Flame,
  Award,
} from 'lucide-react';
import { DocumentSelector } from '../components/DocumentSelector';
import { AudioPlayerBar } from '../components/AudioPlayerBar';
import { storageService } from '../services/storageService';
import { geminiService } from '../services/geminiService';
import { speechService } from '../services/speechService';
import { exportService } from '../services/exportService';
import type { StoredDocument, EducationalSong } from '../types';
import type { NavTab } from '../components/Navigation';

interface SongStudioPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
  initialDocId?: string;
}

export const SongStudioPage: React.FC<SongStudioPageProps> = ({ onNavigate, initialDocId }) => {
  const [selectedDoc, setSelectedDoc] = useState<StoredDocument | null>(null);
  const [genre, setGenre] = useState('Afrobeat-inspired rhythm');
  const [mood, setMood] = useState('High Energy & Uplifting');
  const [tempo, setTempo] = useState('Upbeat (115-125 BPM)');
  const [language, setLanguage] = useState('English');
  const [complexity, setComplexity] = useState('standard');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedSong, setGeneratedSong] = useState<EducationalSong | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeSongAudio, setActiveSongAudio] = useState<{
    title: string;
    chapters: Array<{ chapterNumber: number; title: string; fullNarrative: string }>;
  } | null>(null);

  useEffect(() => {
    if (initialDocId) {
      storageService.getDocument(initialDocId).then((doc) => {
        if (doc) setSelectedDoc(doc);
      });
    }
  }, [initialDocId]);

  const handleGenerateSong = async () => {
    if (!selectedDoc) {
      setErrorMsg('Please select a document first.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const result = await geminiService.generateSong({
        documentText: selectedDoc.textContent,
        title: selectedDoc.name,
        genre,
        mood,
        tempo,
        language,
        complexity,
      });

      const newSong: EducationalSong = {
        id: `song_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        documentId: selectedDoc.id,
        documentTitle: selectedDoc.name,
        title: result.title || `Educational Anthem: ${selectedDoc.name}`,
        genre: result.genre || genre,
        bpmEstimate: result.bpmEstimate || 115,
        mood: result.mood || mood,
        mnemonicHook: result.mnemonicHook,
        structure: result.structure,
        fullLyrics: result.fullLyrics,
        rhythmGuide: result.rhythmGuide,
        keyConceptsMemorized: result.keyConceptsMemorized || [],
        createdAt: new Date().toISOString(),
      };

      setGeneratedSong(newSong);

      // Save locally
      await storageService.saveSong(newSong);
    } catch (err: any) {
      console.error('Song generation error:', err);
      setErrorMsg(err.message || 'Failed to generate educational song lyrics');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleReciteRhythmicNarration = (song: EducationalSong) => {
    const chaptersFormatted = [
      {
        chapterNumber: 1,
        title: 'Hook & Verse 1',
        fullNarrative: `${song.mnemonicHook}\n\n${song.structure.verse1}`,
      },
      {
        chapterNumber: 2,
        title: 'Chorus',
        fullNarrative: song.structure.chorus,
      },
      ...(song.structure.verse2
        ? [
            {
              chapterNumber: 3,
              title: 'Verse 2',
              fullNarrative: song.structure.verse2,
            },
          ]
        : []),
      ...(song.structure.bridge
        ? [
            {
              chapterNumber: 4,
              title: 'Bridge',
              fullNarrative: song.structure.bridge,
            },
          ]
        : []),
      {
        chapterNumber: 5,
        title: 'Outro',
        fullNarrative: song.structure.outro || song.structure.chorus,
      },
    ];

    setActiveSongAudio({
      title: song.title,
      chapters: chaptersFormatted,
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <Music className="w-6 h-6 text-pink-400" /> AI Song & Rhythm Studio
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Transform heavy concepts into catchy Afrobeat, Hip-hop, or Pop rhythmic lyrics with sticky mnemonic hooks.
          </p>
        </div>

        {generatedSong && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => handleReciteRhythmicNarration(generatedSong)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white text-xs font-semibold shadow-lg shadow-pink-500/25 transition-all cursor-pointer"
            >
              <Volume2 className="w-4 h-4" /> Rhythmic Spoken Delivery
            </button>
            <button
              onClick={() => exportService.exportSongAsTxt(generatedSong)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export Lyrics
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Configuration Grid */}
      <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <DocumentSelector
            selectedDocId={selectedDoc?.id}
            onSelectDocument={(doc) => setSelectedDoc(doc)}
            onUploadClick={() => onNavigate('documents')}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Musical Genre / Style
            </label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-pink-500"
            >
              <option value="Afrobeat-inspired rhythm">Afrobeat (Syncopated groove, energetic, call-and-response)</option>
              <option value="Hip-hop / Rap flow">Hip-Hop (Fast wordplay, multi-syllable rhyme scheme, tight flow)</option>
              <option value="Pop Anthem">Pop Anthem (Big euphoric chorus, singalong melody)</option>
              <option value="Acoustic Folk / Singer-Songwriter">Acoustic Folk (Storytelling ballads, warm acoustic meter)</option>
              <option value="Children Educational Call-and-Response">Children's Educational (Playful, repetitive, easy recall)</option>
              <option value="Lo-fi Chill Hop Study Groove">Lo-fi Study Groove (Relaxed cadence, poetic rhymes)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Vibe / Mood
            </label>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
            >
              <option value="High Energy & Uplifting">High Energy & Uplifting</option>
              <option value="Cool & Confident">Cool & Confident</option>
              <option value="Chill & Relaxed">Chill & Relaxed</option>
              <option value="Dramatic & Intense">Dramatic & Intense</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Tempo
            </label>
            <select
              value={tempo}
              onChange={(e) => setTempo(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
            >
              <option value="Slow (70-85 BPM)">Slow (70-85 BPM)</option>
              <option value="Moderate (90-105 BPM)">Moderate (90-105 BPM)</option>
              <option value="Upbeat (115-125 BPM)">Upbeat (115-125 BPM)</option>
              <option value="Fast (130-145 BPM)">Fast (130-145 BPM)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Complexity
            </label>
            <select
              value={complexity}
              onChange={(e) => setComplexity(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
            >
              <option value="standard">Standard Mnemonic</option>
              <option value="advanced">Advanced Technical Terms</option>
              <option value="simple">Simple & Rhyme-Centric</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <span className="text-xs text-slate-400">
            Generates complete rhyme schemes, verses, chorus, bridge, and rhythm guidance.
          </span>

          <button
            onClick={handleGenerateSong}
            disabled={isGenerating || !selectedDoc}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 disabled:opacity-50 text-white font-bold text-sm shadow-xl shadow-pink-500/25 transition-all cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
            {isGenerating ? 'Composing Educational Lyrics...' : 'Generate Song Lyrics'}
          </button>
        </div>
      </div>

      {/* Generated Song Output */}
      {generatedSong && (
        <div className="glass-panel rounded-3xl p-6 border border-pink-500/30 space-y-6">
          {/* Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-800 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-pink-500/20 text-pink-300 border border-pink-500/30">
                  {generatedSong.genre}
                </span>
                <span className="text-xs text-slate-400">
                  ~{generatedSong.bpmEstimate} BPM &bull; Mood: {generatedSong.mood}
                </span>
              </div>
              <h3 className="text-2xl font-black text-white">{generatedSong.title}</h3>
            </div>

            <button
              onClick={() => handleReciteRhythmicNarration(generatedSong)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold text-xs shadow-lg shadow-pink-500/30 hover:brightness-110 transition-all cursor-pointer self-start sm:self-auto"
            >
              <Play className="w-4 h-4 fill-current" /> Rhythmic Narration
            </button>
          </div>

          {/* Mnemonic Hook Callout */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-950/60 to-purple-950/60 border border-pink-500/30">
            <span className="text-[10px] font-bold text-pink-400 uppercase tracking-wider block mb-1 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-pink-400" /> Unforgettable Mnemonic Hook
            </span>
            <p className="text-base sm:text-lg font-extrabold text-white">
              "{generatedSong.mnemonicHook}"
            </p>
          </div>

          {/* Rhythm Guide */}
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
            <span className="font-bold text-indigo-400 block mb-1">Rhythm & Delivery Guide:</span>
            <p className="text-slate-300 text-[11px] leading-relaxed">{generatedSong.rhythmGuide}</p>
          </div>

          {/* Lyric Sheet Display */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Structured Parts breakdown */}
            <div className="lg:col-span-2 space-y-4">
              <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  [Verse 1]
                </span>
                <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed font-sans">
                  {generatedSong.structure.verse1}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-pink-950/30 border border-pink-500/20">
                <span className="text-xs font-bold text-pink-400 uppercase tracking-wider block mb-2">
                  [Chorus - The Catchy Core]
                </span>
                <p className="text-sm font-semibold text-white whitespace-pre-line leading-relaxed font-sans">
                  {generatedSong.structure.chorus}
                </p>
              </div>

              {generatedSong.structure.verse2 && (
                <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                    [Verse 2]
                  </span>
                  <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed font-sans">
                    {generatedSong.structure.verse2}
                  </p>
                </div>
              )}

              {generatedSong.structure.bridge && (
                <div className="p-4 rounded-2xl bg-purple-950/30 border border-purple-500/20">
                  <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block mb-2">
                    [Bridge - The Turnaround]
                  </span>
                  <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed font-sans">
                    {generatedSong.structure.bridge}
                  </p>
                </div>
              )}

              {generatedSong.structure.outro && (
                <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                    [Outro]
                  </span>
                  <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed font-sans">
                    {generatedSong.structure.outro}
                  </p>
                </div>
              )}
            </div>

            {/* Sidebar: Key Concepts Memorized */}
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-400" /> Concepts Memorized
                </h4>
                <ul className="space-y-2">
                  {generatedSong.keyConceptsMemorized.map((item, idx) => (
                    <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                      <span className="text-pink-400 font-bold">&bull;</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/20 text-xs text-slate-300">
                <p className="font-semibold text-indigo-300 mb-1">Architecture Note:</p>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  SlideVibe generates complete metric lyrics and delivers them through native spoken rhythmic cadence. The song schema is fully ready for future neural synthesis models.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Audio Player for Song narration */}
      {activeSongAudio && (
        <AudioPlayerBar
          title={activeSongAudio.title}
          subtitle={`Song Lyrics &bull; ${generatedSong?.genre || 'Educational Anthem'}`}
          chapters={activeSongAudio.chapters}
          onClose={() => {
            speechService.stop();
            setActiveSongAudio(null);
          }}
        />
      )}
    </div>
  );
};
