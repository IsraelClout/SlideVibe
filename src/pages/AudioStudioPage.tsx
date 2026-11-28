import React, { useState, useEffect } from 'react';
import {
  Headphones,
  Sparkles,
  Play,
  Pause,
  Download,
  Bookmark,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Users,
  Mic,
  Clock,
  BookOpen,
} from 'lucide-react';
import { DocumentSelector } from '../components/DocumentSelector';
import { AudioPlayerBar } from '../components/AudioPlayerBar';
import { storageService } from '../services/storageService';
import { geminiService } from '../services/geminiService';
import { speechService } from '../services/speechService';
import type { StoredDocument, AudioLesson, AudioLessonChapter } from '../types';
import type { NavTab } from '../components/Navigation';

interface AudioStudioPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
  initialDocId?: string;
}

export const AudioStudioPage: React.FC<AudioStudioPageProps> = ({ onNavigate, initialDocId }) => {
  const [selectedDoc, setSelectedDoc] = useState<StoredDocument | null>(null);
  const [format, setFormat] = useState<'detailed_lecture' | 'simple_explanation' | 'exam_revision' | 'interactive_teaching' | 'two_host' | 'quick_session'>('detailed_lecture');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [hostStyle, setHostStyle] = useState<'single' | 'two_host'>('single');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedLesson, setGeneratedLesson] = useState<AudioLesson | null>(null);
  const [activePlayerLesson, setActivePlayerLesson] = useState<AudioLesson | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);

  useEffect(() => {
    if (initialDocId) {
      storageService.getDocument(initialDocId).then((doc) => {
        if (doc) setSelectedDoc(doc);
      });
    }
  }, [initialDocId]);

  const handleGenerateLesson = async () => {
    if (!selectedDoc) {
      setErrorMsg('Please select a document first.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setSavedSuccess(false);

    try {
      const result = await geminiService.generateAudioLesson({
        documentText: selectedDoc.textContent,
        title: selectedDoc.name,
        format,
        level,
        hostStyle: format === 'two_host' ? 'two_host' : hostStyle,
      });

      const newLesson: AudioLesson = {
        id: `lesson_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        documentId: selectedDoc.id,
        documentTitle: selectedDoc.name,
        title: result.title || `Audio Lesson: ${selectedDoc.name}`,
        subject: result.subject,
        format,
        level,
        hostStyle: format === 'two_host' ? 'two_host' : hostStyle,
        intro: result.intro,
        chapters: result.chapters || [],
        recap: result.recap,
        actionExercise: result.actionExercise,
        estimatedDurationMinutes: result.estimatedDurationMinutes || 5,
        createdAt: new Date().toISOString(),
      };

      setGeneratedLesson(newLesson);
      setActiveChapterIndex(0);

      // Auto-save to local library
      await storageService.saveAudioLesson(newLesson);
      setSavedSuccess(true);
    } catch (err: any) {
      console.error('Audio lesson generation error:', err);
      setErrorMsg(err.message || 'Failed to generate audio lesson');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePlayLesson = (lesson: AudioLesson) => {
    setActivePlayerLesson(lesson);
  };

  const exportScriptAsTxt = (lesson: AudioLesson) => {
    const text = `=====================================================
${lesson.title.toUpperCase()}
SlideVibe Audio Studio Lesson Script
Format: ${lesson.format.toUpperCase()} | Level: ${lesson.level.toUpperCase()}
Created: ${new Date(lesson.createdAt).toLocaleDateString()}
Source Document: ${lesson.documentTitle || 'Uploaded Slides'}
=====================================================

INTRO:
${lesson.intro}

CHAPTERS:
${lesson.chapters
  .map(
    (ch) => `--- Chapter ${ch.chapterNumber}: ${ch.title} ---
[Speaker: ${ch.speaker || 'Educator'}]
${ch.fullNarrative}
`
  )
  .join('\n')}

RECAP:
${lesson.recap}

ACTION EXERCISE:
${lesson.actionExercise || 'None'}

-----------------------------------------------------
Generated with SlideVibe - Turn your slides into experiences.
`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lesson.title.replace(/[^\w\s-]/gi, '').trim() || 'audio_lesson'}_script.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <Headphones className="w-6 h-6 text-indigo-400" /> Audio Lesson Studio
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Transform slides into narrated, chapter-by-chapter spoken lectures and 2-host audio dialogues.
          </p>
        </div>

        {generatedLesson && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => handlePlayLesson(generatedLesson)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white text-xs font-semibold shadow-lg shadow-indigo-500/25 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" /> Play Full Lesson
            </button>
            <button
              onClick={() => exportScriptAsTxt(generatedLesson)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
              title="Download script as TXT"
            >
              <Download className="w-4 h-4" /> Export Script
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
          {/* Document Picker */}
          <div>
            <DocumentSelector
              selectedDocId={selectedDoc?.id}
              onSelectDocument={(doc) => setSelectedDoc(doc)}
              onUploadClick={() => onNavigate('documents')}
            />
          </div>

          {/* Level Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Target Learning Level
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'beginner', label: 'Beginner', desc: 'Fundamentals & analogies' },
                { id: 'intermediate', label: 'Intermediate', desc: 'Balanced academic depth' },
                { id: 'advanced', label: 'Advanced', desc: 'Rigor & technical mastery' },
              ].map((lvl) => (
                <button
                  key={lvl.id}
                  onClick={() => setLevel(lvl.id as any)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    level === lvl.id
                      ? 'border-indigo-500 bg-indigo-500/15 text-white shadow-xs'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold">{lvl.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{lvl.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Lesson Formats */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
            Lesson Presentation Format
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { id: 'detailed_lecture', label: 'Detailed Lecture', desc: 'Comprehensive multi-chapter breakdown' },
              { id: 'two_host', label: 'Two-Host Dialogue', desc: 'Engaging banter between Host & Co-host' },
              { id: 'simple_explanation', label: 'Simple Explanation', desc: 'ELI5 plain language with metaphors' },
              { id: 'exam_revision', label: 'Exam Revision', desc: 'High-yield points, recall prompts, traps' },
              { id: 'interactive_teaching', label: 'Interactive Socratic', desc: 'Posing questions & guiding answers' },
              { id: 'quick_session', label: 'Quick Micro-Lesson', desc: 'Condensed 3-minute key takeaway recap' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFormat(f.id as any)}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  format === f.id
                    ? 'border-indigo-500 bg-indigo-500/15 text-white shadow-xs'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div>
                  <p className="text-xs font-bold">{f.label}</p>
                  <p className="text-[10px] text-slate-400 mt-1 leading-snug">{f.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Generate Button */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 text-indigo-400" />
            <span>Narrated via native speech synthesis or Gemini Flash TTS</span>
          </div>

          <button
            onClick={handleGenerateLesson}
            disabled={isGenerating || !selectedDoc}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:opacity-50 text-white font-bold text-sm shadow-xl shadow-indigo-500/25 transition-all cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
            {isGenerating ? 'Synthesizing Spoken Lesson...' : 'Generate Spoken Lesson'}
          </button>
        </div>
      </div>

      {/* Generated Lesson Studio Screen */}
      {generatedLesson && (
        <div className="glass-panel rounded-3xl p-6 border border-indigo-500/30 space-y-6">
          {/* Lesson Header Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-800 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {generatedLesson.format.replace('_', ' ')}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300">
                  {generatedLesson.level}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> ~{generatedLesson.estimatedDurationMinutes} mins
                </span>
              </div>
              <h3 className="text-xl font-black text-white">{generatedLesson.title}</h3>
              <p className="text-xs text-slate-400 mt-1">{generatedLesson.intro}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePlayLesson(generatedLesson)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold text-xs shadow-lg shadow-indigo-500/30 hover:brightness-110 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" /> Play Narration
              </button>
            </div>
          </div>

          {/* Chapters List and Active Screenplay View */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chapters navigation */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                Lesson Chapters ({generatedLesson.chapters.length})
              </h4>
              {generatedLesson.chapters.map((ch, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveChapterIndex(idx)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    activeChapterIndex === idx
                      ? 'border-indigo-500 bg-indigo-500/20 text-white'
                      : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-indigo-300">Chapter {ch.chapterNumber}</span>
                    <span className="text-[10px] text-slate-400">~{ch.durationEstimate || 2}m</span>
                  </div>
                  <p className="text-xs font-semibold truncate">{ch.title}</p>
                  {ch.keyConcept && (
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">{ch.keyConcept}</p>
                  )}
                </button>
              ))}

              {/* Recap Box */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs mt-4">
                <p className="font-bold text-indigo-300 mb-1">Lesson Recap:</p>
                <p className="text-slate-300 text-[11px] leading-relaxed">{generatedLesson.recap}</p>
              </div>

              {generatedLesson.actionExercise && (
                <div className="p-3.5 rounded-xl bg-purple-950/40 border border-purple-500/20 text-xs">
                  <p className="font-bold text-purple-300 mb-1">Listener Exercise:</p>
                  <p className="text-slate-300 text-[11px] leading-relaxed">{generatedLesson.actionExercise}</p>
                </div>
              )}
            </div>

            {/* Active Chapter Dialogue & Narrative Screen */}
            <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
              {generatedLesson.chapters[activeChapterIndex] && (
                <div>
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-850">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                        Chapter {generatedLesson.chapters[activeChapterIndex].chapterNumber}
                      </span>
                      <h4 className="text-base font-bold text-white">
                        {generatedLesson.chapters[activeChapterIndex].title}
                      </h4>
                    </div>

                    <button
                      onClick={() => {
                        setActivePlayerLesson(generatedLesson);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 text-xs font-semibold transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Narrate This Chapter
                    </button>
                  </div>

                  {/* Two-host dialogue or single speaker screenplay */}
                  {generatedLesson.chapters[activeChapterIndex].dialogue &&
                  generatedLesson.chapters[activeChapterIndex].dialogue!.length > 0 ? (
                    <div className="space-y-3.5">
                      {generatedLesson.chapters[activeChapterIndex].dialogue!.map((d, dIdx) => (
                        <div key={dIdx} className="flex gap-3 items-start">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold shrink-0 ${
                              d.speaker === 'Sam'
                                ? 'bg-purple-900/40 text-purple-300 border border-purple-500/20'
                                : 'bg-blue-900/40 text-blue-300 border border-blue-500/20'
                            }`}
                          >
                            {d.speaker}:
                          </span>
                          <p className="text-xs text-slate-200 leading-relaxed font-normal">
                            {d.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {generatedLesson.chapters[activeChapterIndex].fullNarrative}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Sticky Audio Player when active */}
      {activePlayerLesson && (
        <AudioPlayerBar
          title={activePlayerLesson.title}
          subtitle={`Source: ${activePlayerLesson.documentTitle || 'Document'}`}
          chapters={activePlayerLesson.chapters}
          initialChapterIndex={activeChapterIndex}
          onClose={() => setActivePlayerLesson(null)}
        />
      )}
    </div>
  );
};
