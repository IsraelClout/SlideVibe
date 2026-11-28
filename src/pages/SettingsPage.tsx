import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  HardDrive,
  Shield,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  Sparkles,
  Database,
  Lock,
} from 'lucide-react';
import { storageService } from '../services/storageService';
import { exportService } from '../services/exportService';
import { speechService } from '../services/speechService';
import type { UserSettings } from '../types';

export const SettingsPage: React.FC = () => {
  const [storageEstimate, setStorageEstimate] = useState<{
    usedBytes: number;
    quotaBytes: number;
    percentage: number;
    isPersistent: boolean;
  }>({
    usedBytes: 0,
    quotaBytes: 0,
    percentage: 0,
    isPersistent: false,
  });

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [rate, setRate] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [isPersisting, setIsPersisting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSettingsAndStorage();
    const vList = speechService.getVoices();
    setVoices(vList);
    const curr = speechService.getSelectedVoice();
    if (curr) setSelectedVoice(curr.voiceURI);
  }, []);

  const loadSettingsAndStorage = async () => {
    const [storage, userSettings] = await Promise.all([
      storageService.getStorageEstimate(),
      storageService.getUserSettings(),
    ]);
    setStorageEstimate(storage);
    setSettings(userSettings);
    setRate(userSettings.speechRate || 1.0);
    setPitch(userSettings.speechPitch || 1.0);
  };

  const handleRequestPersistence = async () => {
    setIsPersisting(true);
    const granted = await storageService.requestPersistence();
    await storageService.updateUserSettings({ persistentStorageGranted: granted });
    await loadSettingsAndStorage();
    setIsPersisting(false);
    setStatusMessage(
      granted
        ? 'Persistent browser storage granted! The browser will not purge your SlideVibe data even under disk pressure.'
        : 'Browser did not grant persistent storage. Your local data remains active in standard IndexedDB.'
    );
  };

  const handleVoiceChange = async (uri: string) => {
    setSelectedVoice(uri);
    speechService.setVoice(uri);
    await storageService.updateUserSettings({ preferredVoice: uri });
  };

  const handleRateChange = async (newRate: number) => {
    setRate(newRate);
    speechService.setRate(newRate);
    await storageService.updateUserSettings({ speechRate: newRate });
  };

  const handlePitchChange = async (newPitch: number) => {
    setPitch(newPitch);
    speechService.setPitch(newPitch);
    await storageService.updateUserSettings({ speechPitch: newPitch });
  };

  const handleClearAll = async () => {
    if (
      confirm(
        'WARNING: This will permanently delete all your locally uploaded documents, embeddings, audio lessons, and tutor chat history from this browser. Proceed?'
      )
    ) {
      await storageService.clearAllData();
      await loadSettingsAndStorage();
      setStatusMessage('All local data and storage caches cleared.');
    }
  };

  const handleImportBackup = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const text = await file.text();

    try {
      const res = await storageService.importFullBackup(text);
      if (res.success) {
        await loadSettingsAndStorage();
        setStatusMessage(
          `Backup restored successfully! Restored: ${res.counts.documents || 0} documents, ${res.counts.audioLessons || 0} lessons, ${res.counts.stories || 0} stories.`
        );
      }
    } catch (err: any) {
      alert(`Import failed: ${err.message || 'Invalid backup JSON file'}`);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-24">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <Settings className="w-6 h-6 text-indigo-400" /> Settings & Storage Engine
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Manage local IndexedDB storage, browser persistent storage requests, audio voices, and backup archives.
        </p>
      </div>

      {statusMessage && (
        <div className="p-4 rounded-2xl bg-indigo-950/60 border border-indigo-500/30 text-indigo-200 text-xs flex items-center justify-between">
          <span>{statusMessage}</span>
          <button onClick={() => setStatusMessage(null)} className="p-1 text-slate-400 hover:text-white">
            &times;
          </button>
        </div>
      )}

      {/* Storage Engine Status Card */}
      <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">SlideVibe Storage Engine</h3>
              <p className="text-xs text-slate-400">Default On-Device Persistent IndexedDB</p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
              storageEstimate.isPersistent
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {storageEstimate.isPersistent ? 'Persistent Storage Granted' : 'Standard Storage'}
          </span>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>
              Used: <strong>{formatBytes(storageEstimate.usedBytes)}</strong>
            </span>
            <span>
              Available Quota: <strong>{formatBytes(storageEstimate.quotaBytes)}</strong>
            </span>
          </div>

          <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(2, storageEstimate.percentage)}%` }}
            />
          </div>
        </div>

        {/* Persistent storage action */}
        {!storageEstimate.isPersistent && (
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              <p className="font-semibold text-white">Request Persistent Browser Storage</p>
              <p className="text-slate-400 text-[11px] mt-0.5">
                Prevent the browser from automatically purging your saved slides and audio lessons when disk space is low.
              </p>
            </div>
            <button
              onClick={handleRequestPersistence}
              disabled={isPersisting}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer"
            >
              {isPersisting ? 'Requesting...' : 'Request Persistence'}
            </button>
          </div>
        )}
      </div>

      {/* Voice Preferences */}
      <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-4">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-indigo-400" /> Default Audio Narration Settings
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Default System Voice
            </label>
            <select
              value={selectedVoice}
              onChange={(e) => handleVoiceChange(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Speech Rate: {rate}x
            </label>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={rate}
              onChange={(e) => handleRateChange(parseFloat(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Backup and Restore */}
      <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-4">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Database className="w-4 h-4 text-purple-400" /> Backup & Data Portability
        </h3>
        <p className="text-xs text-slate-400">
          Export your entire SlideVibe workspace (documents, audio scripts, stories, songs, and tutor chats) as a portable JSON backup, or restore on another device.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={() => exportService.downloadFullSystemBackup()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-indigo-400" /> Export Full Workspace Backup (JSON)
          </button>

          <button
            onClick={() => importFileRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-purple-400" /> Restore From Backup (JSON)
          </button>
          <input
            ref={importFileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => handleImportBackup(e.target.files)}
          />

          <button
            onClick={handleClearAll}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 font-semibold text-xs border border-rose-500/30 transition-colors cursor-pointer ml-auto"
          >
            <Trash2 className="w-4 h-4" /> Purge Local Data
          </button>
        </div>
      </div>

      {/* Local-First Privacy Transparency Card */}
      <div className="glass-panel rounded-3xl p-6 border border-emerald-500/20 bg-emerald-950/10 space-y-3">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-400" /> Local-First Architecture & Privacy Guarantee
        </h3>
        <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 font-bold">&bull;</span>
            <span>
              <strong>Zero third-party database dependency:</strong> Your uploaded documents and generated files remain on your device in IndexedDB.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 font-bold">&bull;</span>
            <span>
              <strong>Secure AI queries:</strong> When you request an AI lesson, story, song, or tutor response, only the relevant excerpt is processed through the secure server-side Gemini API.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 font-bold">&bull;</span>
            <span>
              <strong>Offline-capable speech:</strong> All audio narration uses browser-native Web Speech Synthesis with zero network cost and instant playback.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
};
