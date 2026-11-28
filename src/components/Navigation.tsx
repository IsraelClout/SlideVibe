import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Files,
  Headphones,
  BookOpen,
  Music,
  GraduationCap,
  FileText,
  BookmarkCheck,
  Settings,
  HardDrive,
  Sparkles,
  Zap,
} from 'lucide-react';
import { storageService } from '../services/storageService';
import { geminiService } from '../services/geminiService';

export type NavTab =
  | 'dashboard'
  | 'documents'
  | 'audio-studio'
  | 'story-studio'
  | 'song-studio'
  | 'tutor'
  | 'summarizer'
  | 'library'
  | 'settings';

interface NavigationProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

export const Navigation: React.FC<NavigationProps> = ({ activeTab, onTabChange }) => {
  const [storageInfo, setStorageInfo] = useState<{ usedBytes: number; quotaBytes: number; percentage: number }>({
    usedBytes: 0,
    quotaBytes: 0,
    percentage: 0,
  });
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    // Check storage & API health
    const checkStatus = async () => {
      const storage = await storageService.getStorageEstimate();
      setStorageInfo(storage);

      const health = await geminiService.checkHealth();
      setApiOnline(health.ok);
    };

    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const navItems = [
    { id: 'dashboard' as NavTab, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'documents' as NavTab, label: 'Documents', icon: Files },
    { id: 'audio-studio' as NavTab, label: 'Audio Studio', icon: Headphones, badge: 'Voice' },
    { id: 'story-studio' as NavTab, label: 'Story Studio', icon: BookOpen },
    { id: 'song-studio' as NavTab, label: 'Song Studio', icon: Music, badge: 'Rhythm' },
    { id: 'tutor' as NavTab, label: 'AI Tutor', icon: GraduationCap, badge: 'RAG' },
    { id: 'summarizer' as NavTab, label: 'AI Summarizer', icon: FileText },
    { id: 'library' as NavTab, label: 'My Library', icon: BookmarkCheck },
    { id: 'settings' as NavTab, label: 'Settings', icon: Settings },
  ];

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-slate-800/80 bg-slate-950/80 backdrop-blur-xl shrink-0 h-screen sticky top-0 select-none">
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-cyan-400 p-0.5 shadow-lg shadow-indigo-500/20 flex items-center justify-center">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Zap className="w-5 h-5 text-indigo-400 fill-indigo-400" />
              </div>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight flex items-center gap-1.5">
                SLIDE<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">VIBE</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-medium">Turn slides into experiences</p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-600/25'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer: Storage & API Engine Status */}
        <div className="p-4 border-t border-slate-800/80 space-y-3 bg-slate-950/40">
          {/* Storage Meter */}
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 text-[11px]">
            <div className="flex items-center justify-between text-slate-400 mb-1.5">
              <span className="flex items-center gap-1 font-medium text-slate-300">
                <HardDrive className="w-3.5 h-3.5 text-indigo-400" /> Local Storage
              </span>
              <span className="font-mono text-[10px] text-indigo-300">
                {formatBytes(storageInfo.usedBytes)}
              </span>
            </div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(4, storageInfo.percentage)}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">100% on-device IndexedDB</p>
          </div>

          {/* AI Engine Status */}
          <div className="flex items-center justify-between px-2 py-1 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              Gemini AI Engine
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  apiOnline ? 'bg-emerald-400 shadow-xs shadow-emerald-400/50 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="text-[10px] font-medium text-slate-300">
                {apiOnline ? 'Online' : 'Checking'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-slate-950/90 border-b border-slate-800/80 sticky top-0 z-40 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center p-0.5">
            <Zap className="w-4 h-4 text-white fill-white" />
          </div>
          <span className="text-base font-bold text-white tracking-tight">
            SLIDE<span className="text-indigo-400">VIBE</span>
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-[10px] font-medium">
            Local First
          </span>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 border-t border-slate-800/90 backdrop-blur-xl px-2 py-1.5 flex items-center justify-around">
        {[
          { id: 'dashboard' as NavTab, label: 'Home', icon: LayoutDashboard },
          { id: 'documents' as NavTab, label: 'Docs', icon: Files },
          { id: 'audio-studio' as NavTab, label: 'Audio', icon: Headphones },
          { id: 'story-studio' as NavTab, label: 'Story', icon: BookOpen },
          { id: 'song-studio' as NavTab, label: 'Song', icon: Music },
          { id: 'tutor' as NavTab, label: 'Tutor', icon: GraduationCap },
          { id: 'library' as NavTab, label: 'Saved', icon: BookmarkCheck },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center py-1 px-2 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-4 h-4 mb-0.5 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
