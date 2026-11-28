import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Upload,
  Headphones,
  BookOpen,
  Music,
  GraduationCap,
  FileText,
  Clock,
  ArrowRight,
  HardDrive,
  CheckCircle2,
  Zap,
} from 'lucide-react';
import { storageService } from '../services/storageService';
import type { NavTab } from '../components/Navigation';
import type { StoredDocument, GenerationHistoryItem } from '../types';

interface DashboardPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [stats, setStats] = useState({
    documents: 0,
    audioLessons: 0,
    stories: 0,
    songs: 0,
    tutorSessions: 0,
    summaries: 0,
  });
  const [recentDocs, setRecentDocs] = useState<StoredDocument[]>([]);
  const [recentHistory, setRecentHistory] = useState<GenerationHistoryItem[]>([]);
  const [storageEstimate, setStorageEstimate] = useState<{ usedBytes: number; quotaBytes: number; percentage: number }>({
    usedBytes: 0,
    quotaBytes: 0,
    percentage: 0,
  });
  const [isSeeding, setIsSeeding] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    // Check if initial seed is needed
    await storageService.seedSampleIfEmpty();

    const [docs, lessons, stories, songs, sessions, summaries, history, storage] = await Promise.all([
      storageService.getAllDocuments(),
      storageService.getAllAudioLessons(),
      storageService.getAllStories(),
      storageService.getAllSongs(),
      storageService.getAllTutorSessions(),
      storageService.getAllSummaries(),
      storageService.getRecentHistory(6),
      storageService.getStorageEstimate(),
    ]);

    setStats({
      documents: docs.length,
      audioLessons: lessons.length,
      stories: stories.length,
      songs: songs.length,
      tutorSessions: sessions.length,
      summaries: summaries.length,
    });
    setRecentDocs(docs.slice(0, 4));
    setRecentHistory(history);
    setStorageEstimate(storage);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 border border-indigo-500/20 bg-gradient-to-br from-indigo-950/70 via-slate-900/90 to-purple-950/60 shadow-2xl backdrop-blur-xl">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 -mb-16 w-60 h-60 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-semibold mb-4">
            <Zap className="w-3.5 h-3.5 text-indigo-400 fill-indigo-400" />
            AI-Powered Educational Transformation
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
            Turn your slides into <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-300 to-cyan-300">
              immersive learning experiences
            </span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
            Upload PDFs, PowerPoint slides, Word docs, or lecture notes. Transform them into spoken audio lessons, gripping educational stories, rhythmic mnemonic songs, and grounded AI tutor sessions.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('documents')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer"
            >
              <Upload className="w-4 h-4" /> Upload Learning Materials
            </button>
            <button
              onClick={() => onNavigate('tutor')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 font-semibold text-xs sm:text-sm border border-slate-700 transition-all cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-indigo-400" /> Ask AI Tutor
            </button>
          </div>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {[
          { label: 'Documents', count: stats.documents, icon: FileText, color: 'text-blue-400', tab: 'documents' as NavTab },
          { label: 'Audio Lessons', count: stats.audioLessons, icon: Headphones, color: 'text-indigo-400', tab: 'audio-studio' as NavTab },
          { label: 'Stories', count: stats.stories, icon: BookOpen, color: 'text-purple-400', tab: 'story-studio' as NavTab },
          { label: 'Songs & Lyrics', count: stats.songs, icon: Music, color: 'text-pink-400', tab: 'song-studio' as NavTab },
          { label: 'AI Tutor Chats', count: stats.tutorSessions, icon: GraduationCap, color: 'text-emerald-400', tab: 'tutor' as NavTab },
          { label: 'Summaries', count: stats.summaries, icon: Sparkles, color: 'text-cyan-400', tab: 'summarizer' as NavTab },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              onClick={() => onNavigate(item.tab)}
              className="glass-card glass-card-hover rounded-2xl p-4 cursor-pointer relative overflow-hidden group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">{item.label}</span>
                <Icon className={`w-4 h-4 ${item.color}`} />
              </div>
              <div className="text-2xl font-black text-white">{item.count}</div>
              <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1 group-hover:text-indigo-400 transition-colors">
                View in library <ArrowRight className="w-3 h-3" />
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Launch Studios */}
      <div>
        <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400" /> Transformation Studios
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Audio Studio Card */}
          <div
            onClick={() => onNavigate('audio-studio')}
            className="glass-card glass-card-hover rounded-2xl p-5 cursor-pointer relative group border border-slate-800 hover:border-indigo-500/40"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3 group-hover:bg-indigo-600 group-hover:text-white transition-all">
              <Headphones className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-white mb-1">Audio Lesson Studio</h4>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Convert slides into structured spoken lessons with chapter breakdowns, analogies, and 2-host dialogues.
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 group-hover:translate-x-1 transition-transform">
              Launch Audio Studio <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          {/* Story Studio Card */}
          <div
            onClick={() => onNavigate('story-studio')}
            className="glass-card glass-card-hover rounded-2xl p-5 cursor-pointer relative group border border-slate-800 hover:border-purple-500/40"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-3 group-hover:bg-purple-600 group-hover:text-white transition-all">
              <BookOpen className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-white mb-1">AI Story Studio</h4>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Turn hard science or complex history into gripping stories with memorable characters and plot twists.
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-400 group-hover:translate-x-1 transition-transform">
              Launch Story Studio <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          {/* Song Studio Card */}
          <div
            onClick={() => onNavigate('song-studio')}
            className="glass-card glass-card-hover rounded-2xl p-5 cursor-pointer relative group border border-slate-800 hover:border-pink-500/40"
          >
            <div className="w-10 h-10 rounded-xl bg-pink-500/10 text-pink-400 flex items-center justify-center mb-3 group-hover:bg-pink-600 group-hover:text-white transition-all">
              <Music className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-white mb-1">AI Song & Rhythm Studio</h4>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Transform study notes into catchy Afrobeat, Hip-hop, or Pop educational lyrics with mnemonic hooks.
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-400 group-hover:translate-x-1 transition-transform">
              Launch Song Studio <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Two Column Section: Recently Uploaded Documents & Recent Generations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recently Uploaded Documents */}
        <div className="glass-panel rounded-2xl p-5 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-400" /> Recent Documents
            </h4>
            <button
              onClick={() => onNavigate('documents')}
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              View all
            </button>
          </div>

          {recentDocs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No documents yet. Click Upload to begin.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentDocs.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => onNavigate('documents', doc.id)}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 hover:bg-slate-800/60 border border-slate-800/80 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3 truncate">
                    <span className="uppercase text-[10px] font-bold px-2 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {doc.type}
                    </span>
                    <div className="truncate">
                      <p className="text-xs font-semibold text-white group-hover:text-indigo-300 transition-colors truncate">
                        {doc.name}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {doc.pageCount} slides &bull; {(doc.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 transition-colors" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Local Generation History & Storage Integrity */}
        <div className="glass-panel rounded-2xl p-5 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-400" /> Recent Learning Activity
              </h4>
              <button
                onClick={() => onNavigate('library')}
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                My Library
              </button>
            </div>

            {recentHistory.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Activity appears here as you generate lessons, stories, or tutor sessions.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/60 text-xs"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span className="capitalize text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                        {item.type}
                      </span>
                      <span className="text-slate-200 truncate">{item.title}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {new Date(item.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Local-first Privacy Guarantee Card */}
          <div className="mt-4 p-3 rounded-xl bg-slate-900/50 border border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5 text-slate-400">
              <HardDrive className="w-4 h-4 text-indigo-400" />
              <span>
                Storage: <strong className="text-slate-200">{formatBytes(storageEstimate.usedBytes)}</strong> (IndexedDB)
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> 100% On-Device
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
