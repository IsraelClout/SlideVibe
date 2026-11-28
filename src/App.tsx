/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navigation, type NavTab } from './components/Navigation';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { AudioStudioPage } from './pages/AudioStudioPage';
import { StoryStudioPage } from './pages/StoryStudioPage';
import { SongStudioPage } from './pages/SongStudioPage';
import { AITutorPage } from './pages/AITutorPage';
import { SummarizerPage } from './pages/SummarizerPage';
import { LibraryPage } from './pages/LibraryPage';
import { SettingsPage } from './pages/SettingsPage';
import { storageService } from './services/storageService';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [targetDocId, setTargetDocId] = useState<string | undefined>(undefined);

  useEffect(() => {
    // Seed initial sample presentation on first run
    storageService.seedSampleIfEmpty().catch(console.error);
  }, []);

  const handleNavigate = (tab: NavTab, documentId?: string) => {
    if (documentId) {
      setTargetDocId(documentId);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col lg:flex-row font-sans">
      {/* Navigation Layout */}
      <Navigation activeTab={activeTab} onTabChange={(tab) => handleNavigate(tab)} />

      {/* Main Page Canvas */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {activeTab === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}

        {activeTab === 'documents' && (
          <DocumentsPage onNavigate={handleNavigate} selectedDocId={targetDocId} />
        )}

        {activeTab === 'audio-studio' && (
          <AudioStudioPage onNavigate={handleNavigate} initialDocId={targetDocId} />
        )}

        {activeTab === 'story-studio' && (
          <StoryStudioPage onNavigate={handleNavigate} initialDocId={targetDocId} />
        )}

        {activeTab === 'song-studio' && (
          <SongStudioPage onNavigate={handleNavigate} initialDocId={targetDocId} />
        )}

        {activeTab === 'tutor' && (
          <AITutorPage onNavigate={handleNavigate} initialDocId={targetDocId} />
        )}

        {activeTab === 'summarizer' && (
          <SummarizerPage onNavigate={handleNavigate} initialDocId={targetDocId} />
        )}

        {activeTab === 'library' && <LibraryPage onNavigate={handleNavigate} />}

        {activeTab === 'settings' && <SettingsPage />}
      </main>
    </div>
  );
}
