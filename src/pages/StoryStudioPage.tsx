import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Sparkles,
  Play,
  Download,
  AlertCircle,
  Volume2,
  Users,
  Award,
  Layers,
  ChevronRight,
} from 'lucide-react';
import { DocumentSelector } from '../components/DocumentSelector';
import { AudioPlayerBar } from '../components/AudioPlayerBar';
import { storageService } from '../services/storageService';
import { geminiService } from '../services/geminiService';
import { speechService } from '../services/speechService';
import { exportService } from '../services/exportService';
import type { StoredDocument, EducationalStory } from '../types';
import type { NavTab } from '../components/Navigation';

interface StoryStudioPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
  initialDocId?: string;
}

export const StoryStudioPage: React.FC<StoryStudioPageProps> = ({ onNavigate, initialDocId }) => {
  const [selectedDoc, setSelectedDoc] = useState<StoredDocument | null>(null);
  const [category, setCategory] = useState('Biology');
  const [style, setStyle] = useState('adventure');
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [targetAge, setTargetAge] = useState('Young Adults & Students');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [language, setLanguage] = useState('English');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedStory, setGeneratedStory] = useState<EducationalStory | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);
  const [activeStoryAudio, setActiveStoryAudio] = useState<{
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

  const handleGenerateStory = async () => {
    if (!selectedDoc) {
      setErrorMsg('Please select a document first.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const result = await geminiService.generateStory({
        documentText: selectedDoc.textContent,
        title: selectedDoc.name,
        category,
        length,
        style,
        targetAge,
        difficulty,
        language,
      });

      const newStory: EducationalStory = {
        id: `story_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        documentId: selectedDoc.id,
        documentTitle: selectedDoc.name,
        title: result.title || `The Story of ${selectedDoc.name}`,
        category: result.category || category,
        logline: result.logline,
        characters: result.characters || [],
        introduction: result.introduction,
        chapters: result.chapters || [],
        conclusion: result.conclusion,
        educationalLessons: result.educationalLessons || [],
        moralOrTakeaway: result.moralOrTakeaway,
        createdAt: new Date().toISOString(),
      };

      setGeneratedStory(newStory);
      setActiveChapterIndex(0);

      // Save locally
      await storageService.saveStory(newStory);
    } catch (err: any) {
      console.error('Story generation error:', err);
      setErrorMsg(err.message || 'Failed to generate educational story');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleListenStory = (story: EducationalStory) => {
    const chaptersFormatted = [
      { chapterNumber: 1, title: 'Introduction', fullNarrative: story.introduction },
      ...story.chapters.map((c) => ({
        chapterNumber: c.chapterNumber + 1,
        title: c.title,
        fullNarrative: c.content,
      })),
      {
        chapterNumber: story.chapters.length + 2,
        title: 'Conclusion & Key Lessons',
        fullNarrative: `${story.conclusion}. Key educational lessons: ${story.educationalLessons.join('. ')}. ${story.moralOrTakeaway}`,
      },
    ];

    setActiveStoryAudio({
      title: story.title,
      chapters: chaptersFormatted,
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-purple-400" /> AI Story Studio
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Turn equations, clinical pathways, and historical slides into compelling narratives that stick.
          </p>
        </div>

        {generatedStory && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => handleListenStory(generatedStory)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white text-xs font-semibold shadow-lg shadow-purple-500/25 transition-all cursor-pointer"
            >
              <Volume2 className="w-4 h-4" /> Listen to Story
            </button>
            <button
              onClick={() => exportService.exportStoryAsTxt(generatedStory)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export Story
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

      {/* Story Studio Controls */}
      <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <DocumentSelector
            selectedDocId={selectedDoc?.id}
            onSelectDocument={(doc) => setSelectedDoc(doc)}
            onUploadClick={() => onNavigate('documents')}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Story Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
            >
              {['Biology', 'Physics', 'Chemistry', 'Mathematics', 'History', 'Geography', 'Computer Science', 'General Education'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Narrative Style
            </label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
            >
              <option value="adventure">Action Adventure & Exploration</option>
              <option value="sci-fi">Sci-Fi Speculative Fiction</option>
              <option value="mystery">Detective Mystery & Investigation</option>
              <option value="historical">Historical Epic & Eyewitness</option>
              <option value="fable">Whimsical Fable & Allegory</option>
              <option value="day-in-the-life">Day-in-the-Life Perspective</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Length & Pacing
            </label>
            <select
              value={length}
              onChange={(e) => setLength(e.target.value as any)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
            >
              <option value="short">Short (3 Chapters, ~3 mins)</option>
              <option value="medium">Medium (4-5 Chapters, ~6 mins)</option>
              <option value="long">Long (Comprehensive Epic, ~10 mins)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Target Audience
            </label>
            <select
              value={targetAge}
              onChange={(e) => setTargetAge(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
            >
              <option value="Primary School (Age 7-11)">Primary School (Age 7-11)</option>
              <option value="Middle School (Age 12-14)">Middle School (Age 12-14)</option>
              <option value="High School (Age 15-18)">High School (Age 15-18)</option>
              <option value="University & Lifelong Learners">University & Lifelong Learners</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <span className="text-xs text-slate-400">
            Preserves full scientific and historical accuracy within characters and plot.
          </span>

          <button
            onClick={handleGenerateStory}
            disabled={isGenerating || !selectedDoc}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-xl shadow-purple-500/25 transition-all cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
            {isGenerating ? 'Weaving Narrative Story...' : 'Generate Educational Story'}
          </button>
        </div>
      </div>

      {/* Generated Story Display */}
      {generatedStory && (
        <div className="glass-panel rounded-3xl p-6 border border-purple-500/30 space-y-6">
          {/* Header */}
          <div className="pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
                {generatedStory.category}
              </span>
              <span className="text-xs text-slate-400">
                {generatedStory.chapters.length} Chapters &bull; Source: {generatedStory.documentTitle || 'Document'}
              </span>
            </div>
            <h3 className="text-2xl font-black text-white">{generatedStory.title}</h3>
            <p className="text-xs sm:text-sm text-purple-200/90 italic mt-1 font-medium">
              "{generatedStory.logline}"
            </p>
          </div>

          {/* Cast of Characters */}
          {generatedStory.characters && generatedStory.characters.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-purple-400" /> Cast of Characters
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {generatedStory.characters.map((char, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                    <p className="font-bold text-white">{char.name}</p>
                    <p className="text-[10px] text-purple-300">{char.role}</p>
                    <p className="text-[10px] text-slate-400 mt-1">Represents: {char.represents}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Chapters and Narrative */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Chapter Tabs */}
            <div className="space-y-1.5">
              <button
                onClick={() => setActiveChapterIndex(-1)}
                className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                  activeChapterIndex === -1
                    ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
                    : 'text-slate-400 hover:bg-slate-900/60'
                }`}
              >
                Prologue & Setting
              </button>
              {generatedStory.chapters.map((ch, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveChapterIndex(idx)}
                  className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                    activeChapterIndex === idx
                      ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:bg-slate-900/60'
                  }`}
                >
                  <span className="block text-[10px] text-slate-500">Chapter {ch.chapterNumber}</span>
                  <span className="truncate block">{ch.title}</span>
                </button>
              ))}
              <button
                onClick={() => setActiveChapterIndex(99)}
                className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition-all ${
                  activeChapterIndex === 99
                    ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
                    : 'text-slate-400 hover:bg-slate-900/60'
                }`}
              >
                Epilogue & Lessons
              </button>
            </div>

            {/* Main Reading Canvas */}
            <div className="lg:col-span-3 p-6 rounded-2xl bg-slate-950/80 border border-slate-800 font-sans text-sm text-slate-200 leading-relaxed">
              {activeChapterIndex === -1 && (
                <div>
                  <h4 className="text-base font-bold text-purple-300 mb-3">Prologue: The Opening Scene</h4>
                  <p className="whitespace-pre-line leading-relaxed text-slate-300">{generatedStory.introduction}</p>
                </div>
              )}

              {activeChapterIndex >= 0 && activeChapterIndex < generatedStory.chapters.length && (
                <div>
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-850">
                    <h4 className="text-base font-bold text-white">
                      Chapter {generatedStory.chapters[activeChapterIndex].chapterNumber}: {generatedStory.chapters[activeChapterIndex].title}
                    </h4>
                    {generatedStory.chapters[activeChapterIndex].conceptRevealed && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300">
                        Concept: {generatedStory.chapters[activeChapterIndex].conceptRevealed}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-slate-200">
                    {generatedStory.chapters[activeChapterIndex].content}
                  </p>
                </div>
              )}

              {activeChapterIndex === 99 && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-base font-bold text-purple-300 mb-2">Resolution</h4>
                    <p className="whitespace-pre-line text-slate-300">{generatedStory.conclusion}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800">
                    <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-400" /> Key Educational Lessons Learned
                    </h5>
                    <ul className="space-y-1.5">
                      {generatedStory.educationalLessons.map((l, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                          <span className="text-purple-400 font-bold">&bull;</span>
                          <span>{l}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/20 text-xs">
                    <span className="font-bold text-purple-300 block mb-0.5">Closing Thought:</span>
                    <span className="text-slate-300 italic">{generatedStory.moralOrTakeaway}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sticky Audio Player for Story narration */}
      {activeStoryAudio && (
        <AudioPlayerBar
          title={activeStoryAudio.title}
          subtitle={`Story &bull; ${generatedStory?.category || 'Educational Story'}`}
          chapters={activeStoryAudio.chapters}
          onClose={() => {
            speechService.stop();
            setActiveStoryAudio(null);
          }}
        />
      )}
    </div>
  );
};
