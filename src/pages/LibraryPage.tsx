import React, { useState, useEffect } from 'react';
import {
  BookmarkCheck,
  Headphones,
  BookOpen,
  Music,
  FileText,
  GraduationCap,
  Trash2,
  Download,
  Play,
  Search,
  Clock,
  Sparkles,
  ExternalLink,
  Eye,
  X,
} from 'lucide-react';
import { storageService } from '../services/storageService';
import { exportService } from '../services/exportService';
import { speechService } from '../services/speechService';
import { AudioPlayerBar } from '../components/AudioPlayerBar';
import type {
  AudioLesson,
  EducationalStory,
  EducationalSong,
  EducationalSummary,
  TutorMessage,
} from '../types';
import type { NavTab } from '../components/Navigation';

interface LibraryPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
}

export const LibraryPage: React.FC<LibraryPageProps> = ({ onNavigate }) => {
  const [activeCategory, setActiveCategory] = useState<'all' | 'audio' | 'stories' | 'songs' | 'summaries' | 'tutor'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [audioLessons, setAudioLessons] = useState<AudioLesson[]>([]);
  const [stories, setStories] = useState<EducationalStory[]>([]);
  const [songs, setSongs] = useState<EducationalSong[]>([]);
  const [summaries, setSummaries] = useState<EducationalSummary[]>([]);
  const [savedExplanations, setSavedExplanations] = useState<TutorMessage[]>([]);
  const [activePlayingLesson, setActivePlayingLesson] = useState<AudioLesson | null>(null);

  // Preview modal for stories, lyrics, or summaries
  const [previewItem, setPreviewItem] = useState<{
    type: 'story' | 'song' | 'summary';
    data: any;
  } | null>(null);

  useEffect(() => {
    loadLibrary();
  }, []);

  const loadLibrary = async () => {
    const [allLessons, allStories, allSongs, allSummaries, allMessages] = await Promise.all([
      storageService.getAllAudioLessons(),
      storageService.getAllStories(),
      storageService.getAllSongs(),
      storageService.getAllSummaries(),
      // Fetch saved explanations
      storageService.getAllTutorSessions().then(async (sessions) => {
        const msgs: TutorMessage[] = [];
        for (const s of sessions) {
          const sMsgs = await storageService.getSessionMessages(s.id);
          msgs.push(...sMsgs.filter((m) => m.savedExplanation));
        }
        return msgs;
      }),
    ]);

    setAudioLessons(allLessons);
    setStories(allStories);
    setSongs(allSongs);
    setSummaries(allSummaries);
    setSavedExplanations(allMessages);
  };

  const handleDeleteAudioLesson = async (id: string) => {
    if (confirm('Delete this audio lesson from your local library?')) {
      await storageService.deleteAudioLesson(id);
      await loadLibrary();
    }
  };

  const handleDeleteStory = async (id: string) => {
    if (confirm('Delete this story?')) {
      await storageService.deleteStory(id);
      await loadLibrary();
    }
  };

  const handleDeleteSong = async (id: string) => {
    if (confirm('Delete this song?')) {
      await storageService.deleteSong(id);
      await loadLibrary();
    }
  };

  const handleDeleteSummary = async (id: string) => {
    if (confirm('Delete this summary?')) {
      await storageService.deleteSummary(id);
      await loadLibrary();
    }
  };

  const totalItems =
    audioLessons.length + stories.length + songs.length + summaries.length + savedExplanations.length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <BookmarkCheck className="w-6 h-6 text-indigo-400" /> My Learning Library
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            All your generated spoken lessons, stories, song lyrics, and study notes stored persistently in IndexedDB.
          </p>
        </div>

        <div className="text-xs text-slate-400">
          Saved Items: <strong className="text-white">{totalItems}</strong>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          {[
            { id: 'all', label: 'All', icon: BookmarkCheck, count: totalItems },
            { id: 'audio', label: 'Audio Lessons', icon: Headphones, count: audioLessons.length },
            { id: 'stories', label: 'Stories', icon: BookOpen, count: stories.length },
            { id: 'songs', label: 'Songs', icon: Music, count: songs.length },
            { id: 'summaries', label: 'Summaries', icon: FileText, count: summaries.length },
            { id: 'tutor', label: 'Tutor Notes', icon: GraduationCap, count: savedExplanations.length },
          ].map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id as any)}
                className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
                <span className="text-[10px] opacity-75">({cat.count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved library..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Content Grid */}
      {totalItems === 0 ? (
        <div className="py-16 text-center rounded-3xl bg-slate-900/40 border border-slate-800 text-slate-400 text-xs">
          <BookmarkCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          Your personal library is empty. Generate an audio lesson, story, song, or summary to see it here!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Audio Lessons */}
          {(activeCategory === 'all' || activeCategory === 'audio') &&
            audioLessons
              .filter((l) => l.title.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((lesson) => (
                <div
                  key={lesson.id}
                  className="glass-card rounded-2xl p-4 border border-indigo-500/20 hover:border-indigo-500/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300">
                        Audio Lesson &bull; {lesson.chapters.length} Ch
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(lesson.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white mb-1 truncate">{lesson.title}</h4>
                    <p className="text-xs text-slate-400 line-clamp-2 mb-3">{lesson.intro}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      onClick={() => setActivePlayingLesson(lesson)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Play Narration
                    </button>

                    <div className="flex items-center gap-1 text-slate-400">
                      <button
                        onClick={() => exportService.exportAudioLessonAsTxt(lesson)}
                        className="p-1.5 hover:text-white"
                        title="Export TXT"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAudioLesson(lesson.id)}
                        className="p-1.5 hover:text-rose-400"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

          {/* Stories */}
          {(activeCategory === 'all' || activeCategory === 'stories') &&
            stories
              .filter((s) => s.title.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((story) => (
                <div
                  key={story.id}
                  className="glass-card rounded-2xl p-4 border border-purple-500/20 hover:border-purple-500/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300">
                        Story &bull; {story.category}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(story.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white mb-1 truncate">{story.title}</h4>
                    <p className="text-xs text-slate-400 line-clamp-2 mb-3">"{story.logline}"</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      onClick={() => setPreviewItem({ type: 'story', data: story })}
                      className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" /> Read Story
                    </button>

                    <div className="flex items-center gap-1 text-slate-400">
                      <button
                        onClick={() => exportService.exportStoryAsTxt(story)}
                        className="p-1.5 hover:text-white"
                        title="Export TXT"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteStory(story.id)}
                        className="p-1.5 hover:text-rose-400"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

          {/* Songs */}
          {(activeCategory === 'all' || activeCategory === 'songs') &&
            songs
              .filter((s) => s.title.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((song) => (
                <div
                  key={song.id}
                  className="glass-card rounded-2xl p-4 border border-pink-500/20 hover:border-pink-500/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-300">
                        Song &bull; {song.genre}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(song.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white mb-1 truncate">{song.title}</h4>
                    <p className="text-xs text-pink-300/90 font-medium italic truncate mb-3">
                      "{song.mnemonicHook}"
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      onClick={() => setPreviewItem({ type: 'song', data: song })}
                      className="flex items-center gap-1 text-xs text-pink-400 hover:text-pink-300 font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Lyrics
                    </button>

                    <div className="flex items-center gap-1 text-slate-400">
                      <button
                        onClick={() => speechService.playText(song.fullLyrics, song.title)}
                        className="p-1.5 hover:text-pink-400"
                        title="Recite with rhythm"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => exportService.exportSongAsTxt(song)}
                        className="p-1.5 hover:text-white"
                        title="Export TXT"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteSong(song.id)}
                        className="p-1.5 hover:text-rose-400"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

          {/* Summaries */}
          {(activeCategory === 'all' || activeCategory === 'summaries') &&
            summaries
              .filter((s) => s.title.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((sum) => (
                <div
                  key={sum.id}
                  className="glass-card rounded-2xl p-4 border border-cyan-500/20 hover:border-cyan-500/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300">
                        {sum.summaryType}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(sum.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white mb-1 truncate">{sum.title}</h4>
                    <p className="text-xs text-slate-400 line-clamp-2 mb-3">{sum.overview}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      onClick={() => setPreviewItem({ type: 'summary', data: sum })}
                      className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Summary
                    </button>

                    <div className="flex items-center gap-1 text-slate-400">
                      <button
                        onClick={() => exportService.exportSummaryAsTxt(sum)}
                        className="p-1.5 hover:text-white"
                        title="Export TXT"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteSummary(sum.id)}
                        className="p-1.5 hover:text-rose-400"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

          {/* Saved Tutor Explanations */}
          {(activeCategory === 'all' || activeCategory === 'tutor') &&
            savedExplanations
              .filter((m) => m.content.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((msg) => (
                <div
                  key={msg.id}
                  className="glass-card rounded-2xl p-4 border border-emerald-500/20 hover:border-emerald-500/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                        Saved Tutor Explanation
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(msg.timestamp).toLocaleDateString()}
                      </span>
                    </div>

                    <p className="text-xs text-slate-200 line-clamp-4 leading-relaxed font-sans mb-3">
                      {msg.content}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">Saved note</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(msg.content);
                        alert('Copied explanation to clipboard!');
                      }}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                    >
                      Copy Note
                    </button>
                  </div>
                </div>
              ))}
        </div>
      )}

      {/* Floating Audio Player when active */}
      {activePlayingLesson && (
        <AudioPlayerBar
          title={activePlayingLesson.title}
          subtitle={activePlayingLesson.documentTitle || 'Audio Lesson'}
          chapters={activePlayingLesson.chapters}
          onClose={() => setActivePlayingLesson(null)}
        />
      )}

      {/* Item Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl max-h-[85vh] rounded-2xl flex flex-col shadow-2xl border border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                  {previewItem.type.toUpperCase()}
                </span>
                <h3 className="text-base font-bold text-white">{previewItem.data.title}</h3>
              </div>
              <button
                onClick={() => setPreviewItem(null)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-950/60 font-sans">
              {previewItem.type === 'story' && (
                <div className="space-y-4">
                  <p className="italic text-purple-300 font-medium">"{previewItem.data.logline}"</p>
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <h5 className="font-bold text-white mb-1">Prologue</h5>
                    <p className="whitespace-pre-line text-slate-300">{previewItem.data.introduction}</p>
                  </div>
                  {previewItem.data.chapters.map((ch: any, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <h5 className="font-bold text-white mb-1">
                        Chapter {ch.chapterNumber}: {ch.title}
                      </h5>
                      <p className="whitespace-pre-line text-slate-300">{ch.content}</p>
                    </div>
                  ))}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <h5 className="font-bold text-white mb-1">Resolution & Lessons</h5>
                    <p className="whitespace-pre-line text-slate-300">{previewItem.data.conclusion}</p>
                  </div>
                </div>
              )}

              {previewItem.type === 'song' && (
                <div className="space-y-3 font-mono text-xs whitespace-pre-line">
                  <div className="p-3 rounded-xl bg-pink-950/40 border border-pink-500/20 text-white font-sans text-sm">
                    <strong>Hook:</strong> "{previewItem.data.mnemonicHook}"
                  </div>
                  <pre className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-sans text-xs leading-relaxed text-slate-200">
                    {previewItem.data.fullLyrics}
                  </pre>
                </div>
              )}

              {previewItem.type === 'summary' && (
                <div className="space-y-3 font-sans">
                  <p className="text-slate-300 leading-relaxed">{previewItem.data.overview}</p>
                  {previewItem.data.keyTakeaways && (
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <h5 className="font-bold text-cyan-300 mb-1.5">Key Points:</h5>
                      <ul className="space-y-1">
                        {previewItem.data.keyTakeaways.map((t: string, i: number) => (
                          <li key={i} className="flex gap-2 text-slate-300">
                            &bull; <span>{t}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
