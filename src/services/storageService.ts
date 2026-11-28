import { db } from '../storage/db';
import type {
  StoredDocument,
  DocumentChunk,
  AudioLesson,
  EducationalStory,
  EducationalSong,
  TutorSession,
  TutorMessage,
  EducationalSummary,
  GenerationHistoryItem,
  UserSettings,
} from '../types';

export const storageService = {
  // Storage usage and quota estimation
  async getStorageEstimate(): Promise<{ usedBytes: number; quotaBytes: number; percentage: number; isPersistent: boolean }> {
    let usedBytes = 0;
    let quotaBytes = 0;
    let isPersistent = false;

    if (navigator.storage && navigator.storage.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        usedBytes = estimate.usage || 0;
        quotaBytes = estimate.quota || 0;
      } catch (err) {
        console.warn('Storage estimate failed:', err);
      }
    }

    if (navigator.storage && navigator.storage.persisted) {
      try {
        isPersistent = await navigator.storage.persisted();
      } catch (err) {
        console.warn('Persistent storage check failed:', err);
      }
    }

    const percentage = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;
    return { usedBytes, quotaBytes, percentage, isPersistent };
  },

  // Request persistent storage
  async requestPersistence(): Promise<boolean> {
    if (navigator.storage && navigator.storage.persist) {
      try {
        return await navigator.storage.persist();
      } catch (err) {
        console.warn('Request persistence failed:', err);
      }
    }
    return false;
  },

  // Documents
  async saveDocument(doc: StoredDocument): Promise<void> {
    await db.documents.put(doc);
  },

  async getAllDocuments(): Promise<StoredDocument[]> {
    return await db.documents.orderBy('uploadDate').reverse().toArray();
  },

  async getDocument(id: string): Promise<StoredDocument | undefined> {
    return await db.documents.get(id);
  },

  async deleteDocument(id: string): Promise<void> {
    await db.transaction('rw', [db.documents, db.documentChunks, db.audioLessons, db.stories, db.songs, db.summaries, db.tutorSessions, db.tutorMessages], async () => {
      await db.documents.delete(id);
      await db.documentChunks.where('documentId').equals(id).delete();
      // Optional: keep or delete generated content linked to document
    });
  },

  // Document Chunks (for RAG)
  async saveChunks(chunks: DocumentChunk[]): Promise<void> {
    await db.documentChunks.bulkPut(chunks);
  },

  async getChunksForDocument(documentId: string): Promise<DocumentChunk[]> {
    return await db.documentChunks.where('documentId').equals(documentId).sortBy('chunkIndex');
  },

  async getAllChunks(): Promise<DocumentChunk[]> {
    return await db.documentChunks.toArray();
  },

  // Audio Lessons
  async saveAudioLesson(lesson: AudioLesson): Promise<void> {
    await db.audioLessons.put(lesson);
    await this.logHistory('audio', lesson.id, lesson.title);
  },

  async getAllAudioLessons(): Promise<AudioLesson[]> {
    return await db.audioLessons.orderBy('createdAt').reverse().toArray();
  },

  async getAudioLesson(id: string): Promise<AudioLesson | undefined> {
    return await db.audioLessons.get(id);
  },

  async deleteAudioLesson(id: string): Promise<void> {
    await db.audioLessons.delete(id);
  },

  // Stories
  async saveStory(story: EducationalStory): Promise<void> {
    await db.stories.put(story);
    await this.logHistory('story', story.id, story.title);
  },

  async getAllStories(): Promise<EducationalStory[]> {
    return await db.stories.orderBy('createdAt').reverse().toArray();
  },

  async getStory(id: string): Promise<EducationalStory | undefined> {
    return await db.stories.get(id);
  },

  async deleteStory(id: string): Promise<void> {
    await db.stories.delete(id);
  },

  // Songs
  async saveSong(song: EducationalSong): Promise<void> {
    await db.songs.put(song);
    await this.logHistory('song', song.id, song.title);
  },

  async getAllSongs(): Promise<EducationalSong[]> {
    return await db.songs.orderBy('createdAt').reverse().toArray();
  },

  async getSong(id: string): Promise<EducationalSong | undefined> {
    return await db.songs.get(id);
  },

  async deleteSong(id: string): Promise<void> {
    await db.songs.delete(id);
  },

  // Summaries
  async saveSummary(summary: EducationalSummary): Promise<void> {
    await db.summaries.put(summary);
    await this.logHistory('summary', summary.id, summary.title);
  },

  async getAllSummaries(): Promise<EducationalSummary[]> {
    return await db.summaries.orderBy('createdAt').reverse().toArray();
  },

  async getSummary(id: string): Promise<EducationalSummary | undefined> {
    return await db.summaries.get(id);
  },

  async deleteSummary(id: string): Promise<void> {
    await db.summaries.delete(id);
  },

  // Tutor Sessions & Messages
  async createTutorSession(session: TutorSession): Promise<void> {
    await db.tutorSessions.put(session);
    await this.logHistory('tutor', session.id, session.title);
  },

  async getAllTutorSessions(): Promise<TutorSession[]> {
    return await db.tutorSessions.orderBy('updatedAt').reverse().toArray();
  },

  async getTutorSession(id: string): Promise<TutorSession | undefined> {
    return await db.tutorSessions.get(id);
  },

  async updateTutorSession(id: string, updates: Partial<TutorSession>): Promise<void> {
    await db.tutorSessions.update(id, { ...updates, updatedAt: new Date().toISOString() });
  },

  async deleteTutorSession(sessionId: string): Promise<void> {
    await db.transaction('rw', [db.tutorSessions, db.tutorMessages], async () => {
      await db.tutorSessions.delete(sessionId);
      await db.tutorMessages.where('sessionId').equals(sessionId).delete();
    });
  },

  async saveTutorMessage(msg: TutorMessage): Promise<void> {
    await db.tutorMessages.put(msg);
  },

  async getSessionMessages(sessionId: string): Promise<TutorMessage[]> {
    return await db.tutorMessages.where('sessionId').equals(sessionId).sortBy('timestamp');
  },

  // Generation History
  async logHistory(type: GenerationHistoryItem['type'], itemId: string, title: string): Promise<void> {
    const item: GenerationHistoryItem = {
      id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type,
      itemId,
      title,
      timestamp: new Date().toISOString(),
    };
    await db.generationHistory.put(item);
  },

  async getRecentHistory(limit = 10): Promise<GenerationHistoryItem[]> {
    return await db.generationHistory.orderBy('timestamp').reverse().limit(limit).toArray();
  },

  // User Settings
  async getUserSettings(): Promise<UserSettings> {
    const existing = await db.userSettings.get('default');
    if (existing) return existing;

    const defaultSettings: UserSettings = {
      id: 'default',
      preferredVoice: '',
      speechRate: 1.0,
      speechPitch: 1.0,
      defaultTutorModel: 'gemini-4-hydrogen',
      defaultLevel: 'intermediate',
      persistentStorageGranted: false,
      useGeminiTTS: false,
    };
    await db.userSettings.put(defaultSettings);
    return defaultSettings;
  },

  async updateUserSettings(settings: Partial<UserSettings>): Promise<void> {
    const current = await this.getUserSettings();
    await db.userSettings.put({ ...current, ...settings, id: 'default' });
  },

  // Backup & Restore
  async exportFullBackup(): Promise<string> {
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      documents: await db.documents.toArray(),
      documentChunks: await db.documentChunks.toArray(),
      audioLessons: await db.audioLessons.toArray(),
      stories: await db.stories.toArray(),
      songs: await db.songs.toArray(),
      tutorSessions: await db.tutorSessions.toArray(),
      tutorMessages: await db.tutorMessages.toArray(),
      summaries: await db.summaries.toArray(),
      userSettings: await db.userSettings.toArray(),
    };
    return JSON.stringify(backup, null, 2);
  },

  async importFullBackup(jsonContent: string): Promise<{ success: boolean; counts: Record<string, number> }> {
    const data = JSON.parse(jsonContent);
    const counts: Record<string, number> = {};

    await db.transaction('rw', [
      db.documents,
      db.documentChunks,
      db.audioLessons,
      db.stories,
      db.songs,
      db.tutorSessions,
      db.tutorMessages,
      db.summaries,
      db.userSettings,
    ], async () => {
      if (Array.isArray(data.documents)) {
        await db.documents.bulkPut(data.documents);
        counts.documents = data.documents.length;
      }
      if (Array.isArray(data.documentChunks)) {
        await db.documentChunks.bulkPut(data.documentChunks);
        counts.chunks = data.documentChunks.length;
      }
      if (Array.isArray(data.audioLessons)) {
        await db.audioLessons.bulkPut(data.audioLessons);
        counts.audioLessons = data.audioLessons.length;
      }
      if (Array.isArray(data.stories)) {
        await db.stories.bulkPut(data.stories);
        counts.stories = data.stories.length;
      }
      if (Array.isArray(data.songs)) {
        await db.songs.bulkPut(data.songs);
        counts.songs = data.songs.length;
      }
      if (Array.isArray(data.tutorSessions)) {
        await db.tutorSessions.bulkPut(data.tutorSessions);
        counts.tutorSessions = data.tutorSessions.length;
      }
      if (Array.isArray(data.tutorMessages)) {
        await db.tutorMessages.bulkPut(data.tutorMessages);
        counts.tutorMessages = data.tutorMessages.length;
      }
      if (Array.isArray(data.summaries)) {
        await db.summaries.bulkPut(data.summaries);
        counts.summaries = data.summaries.length;
      }
      if (Array.isArray(data.userSettings)) {
        await db.userSettings.bulkPut(data.userSettings);
      }
    });

    return { success: true, counts };
  },

  async clearAllData(): Promise<void> {
    await db.transaction('rw', [
      db.documents,
      db.documentChunks,
      db.audioLessons,
      db.stories,
      db.songs,
      db.tutorSessions,
      db.tutorMessages,
      db.summaries,
      db.generationHistory,
    ], async () => {
      await db.documents.clear();
      await db.documentChunks.clear();
      await db.audioLessons.clear();
      await db.stories.clear();
      await db.songs.clear();
      await db.tutorSessions.clear();
      await db.tutorMessages.clear();
      await db.summaries.clear();
      await db.generationHistory.clear();
    });
  },

  // Seed sample starter presentation slides if empty
  async seedSampleIfEmpty(): Promise<boolean> {
    const count = await db.documents.count();
    if (count > 0) return false;

    const sampleDocId = 'doc_sample_photosynthesis';
    const sampleText = `SLIDE 1: Photosynthesis & Cellular Respiration: The Bioenergetic Cycle
Department of Biological Sciences - Lecture Series
Instructor: Dr. Maya Lin

Key Learning Objectives:
1. Master the light-dependent reactions within thylakoid membranes.
2. Understand the Calvin Cycle (light-independent reactions) in the stroma.
3. Compare ATP yield and electron transport between chloroplasts and mitochondria.

SLIDE 2: The Solar Capture Mechanism - Chloroplast Architecture
- Chloroplasts possess a double membrane: outer and inner membranes enclosing the fluid stroma.
- Suspended within the stroma are thylakoids stacked into grana.
- Thylakoid membranes harbor Photosystem II (P680) and Photosystem I (P700).
- Photolysis of water: 2 H2O -> 4 H+ + 4 e- + O2. This reaction releases oxygen into Earth's atmosphere!
- The electron transport chain pumps protons into the thylakoid lumen, establishing a steep electrochemical proton gradient.
- Chemiosmosis: ATP synthase channels H+ ions back into the stroma to synthesize ATP from ADP and inorganic phosphate.

SLIDE 3: The Calvin Cycle (Carbon Fixation)
- Location: Chloroplast Stroma.
- Phase 1: Carbon Fixation catalyzed by RuBisCO (Ribulose-1,5-bisphosphate carboxylase-oxygenase).
  Equation: 3 CO2 + 3 RuBP -> 6 molecules of 3-PGA (3-phosphoglycerate).
- Phase 2: Reduction: 6 ATP and 6 NADPH are consumed to convert 3-PGA into 6 G3P (Glyceraldehyde-3-phosphate).
  One G3P exits the cycle to form glucose and other carbohydrates.
- Phase 3: Regeneration of RuBP: The remaining 5 G3P molecules use 3 additional ATP to regenerate 3 RuBP molecules.
- Net stoichiometry for 1 glucose molecule (C6H12O6): Requires 6 CO2, 18 ATP, and 12 NADPH.

SLIDE 4: Cellular Respiration - The Inverse Engine
- Equation: C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O + ~30-32 ATP.
- Glycolysis: Cytoplasm, anaerobic. Cleaves 1 glucose into 2 pyruvate, yielding net 2 ATP and 2 NADH.
- Pyruvate Oxidation & Krebs (Citric Acid) Cycle: Mitochondrial matrix. Releases CO2, generates 2 ATP, 8 NADH, 2 FADH2.
- Oxidative Phosphorylation: Inner mitochondrial membrane (cristae). Electron transport chain with oxygen as the terminal electron acceptor forming H2O.
- ATP Synthase rotary motor generates the bulk (~26-28) of cellular ATP.

SLIDE 5: Ecological & Global Significance
- Photosynthesis and Cellular Respiration are complementary metabolic engines.
- Cyanobacteria and terrestrial plants produce the oxygen that aerobic life depends on.
- Anthropogenic fossil fuel combustion releases sequestered ancient carbon, outpacing global photosynthetic carbon capture and driving climate disruption.`;

    const sampleDoc: StoredDocument = {
      id: sampleDocId,
      name: 'Photosynthesis & Cellular Respiration.pptx',
      type: 'pptx',
      size: 42000,
      pageCount: 5,
      uploadDate: new Date().toISOString(),
      lastModified: new Date().toISOString(),
      textContent: sampleText,
      slideHeadings: [
        'Photosynthesis & Cellular Respiration: The Bioenergetic Cycle',
        'The Solar Capture Mechanism - Chloroplast Architecture',
        'The Calvin Cycle (Carbon Fixation)',
        'Cellular Respiration - The Inverse Engine',
        'Ecological & Global Significance',
      ],
      summary: 'Comprehensive lecture slides covering light reactions, the Calvin cycle, chloroplast anatomy, mitochondrial respiration, and the global carbon balance.',
    };

    await this.saveDocument(sampleDoc);

    // Save initial chunks for RAG
    const chunks: DocumentChunk[] = [
      {
        id: `${sampleDocId}_c1`,
        documentId: sampleDocId,
        chunkIndex: 0,
        pageNumber: 1,
        heading: 'Photosynthesis & Cellular Respiration: The Bioenergetic Cycle',
        text: 'SLIDE 1: Photosynthesis & Cellular Respiration: The Bioenergetic Cycle. Objectives: Master light-dependent reactions in thylakoids, understand Calvin Cycle in stroma, compare ATP yield between chloroplasts and mitochondria.',
      },
      {
        id: `${sampleDocId}_c2`,
        documentId: sampleDocId,
        chunkIndex: 1,
        pageNumber: 2,
        heading: 'The Solar Capture Mechanism - Chloroplast Architecture',
        text: 'SLIDE 2: Chloroplast Architecture & Light Reactions. Thylakoid membranes harbor Photosystem II (P680) and Photosystem I (P700). Photolysis: 2 H2O -> 4 H+ + 4 e- + O2. Electron transport pumps protons creating electrochemical gradient driving ATP synthase.',
      },
      {
        id: `${sampleDocId}_c3`,
        documentId: sampleDocId,
        chunkIndex: 2,
        pageNumber: 3,
        heading: 'The Calvin Cycle (Carbon Fixation)',
        text: 'SLIDE 3: The Calvin Cycle in stroma. RuBisCO fixes 3 CO2 with RuBP into 3-PGA. Reduction uses 6 ATP and 6 NADPH to yield G3P for glucose. Regeneration consumes 3 ATP to recreate RuBP. Total for 1 glucose: 6 CO2, 18 ATP, 12 NADPH.',
      },
      {
        id: `${sampleDocId}_c4`,
        documentId: sampleDocId,
        chunkIndex: 3,
        pageNumber: 4,
        heading: 'Cellular Respiration - The Inverse Engine',
        text: 'SLIDE 4: Cellular Respiration. C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O + 30-32 ATP. Glycolysis in cytoplasm yields 2 ATP, Krebs cycle in mitochondrial matrix yields 2 ATP + NADH/FADH2, Oxidative phosphorylation on cristae produces ~26-28 ATP using oxygen as terminal electron acceptor.',
      },
      {
        id: `${sampleDocId}_c5`,
        documentId: sampleDocId,
        chunkIndex: 4,
        pageNumber: 5,
        heading: 'Ecological & Global Significance',
        text: 'SLIDE 5: Ecological Significance. Photosynthesis and cellular respiration are complementary. Cyanobacteria and plants produce the oxygen aerobic organisms require. Fossil fuel emissions outpace photosynthetic sinks.',
      },
    ];

    await this.saveChunks(chunks);

    // Also seed a sample Audio Lesson and Story so the library looks rich immediately!
    const sampleAudio: AudioLesson = {
      id: 'lesson_sample_photosynthesis',
      documentId: sampleDocId,
      documentTitle: sampleDoc.name,
      title: 'Solar Engines: From Light Waves to Living Sugar',
      subject: 'Cellular Biology',
      format: 'detailed_lecture',
      level: 'intermediate',
      hostStyle: 'single',
      intro: 'Welcome to SlideVibe Audio Studio! In this audio lesson, we uncover how plant cells convert photons into chemical energy.',
      chapters: [
        {
          chapterNumber: 1,
          title: 'The Chloroplast Solar Panel',
          keyConcept: 'Photolysis & Thylakoid Proton Gradients',
          speaker: 'Educator',
          fullNarrative: 'Picture a chloroplast not as a static green circle in your textbook, but as a microscopic solar refinery. Inside the fluid stroma are microscopic stacks called thylakoids. When photons strike Photosystem II, water molecules are split in photolysis: 2 H2O molecules break down into 4 protons, 4 electrons, and the oxygen we breathe right now.',
          durationEstimate: 2,
        },
        {
          chapterNumber: 2,
          title: 'The Calvin Cycle: Sugar Crafting in the Stroma',
          keyConcept: 'RuBisCO and Carbon Fixation',
          speaker: 'Educator',
          fullNarrative: 'Now we shift into the stroma for the Calvin cycle. The catalyst here is RuBisCO, arguably the most abundant enzyme on Earth. RuBisCO grabs carbon dioxide from the air and fixes it into 3-PGA. With energy supplied by ATP and NADPH, this converts into high-energy G3P molecules.',
          durationEstimate: 2,
        },
        {
          chapterNumber: 3,
          title: 'Cellular Respiration: Unlocking the Vault',
          keyConcept: 'Mitochondrial ATP Synthase',
          speaker: 'Educator',
          fullNarrative: 'The sugar produced by photosynthesis is like currency locked in a vault. Mitochondria unlock that energy through glycolysis, the Krebs cycle, and the electron transport chain on the inner cristae, generating 30 to 32 ATP molecules.',
          durationEstimate: 2,
        },
      ],
      recap: 'Light reactions in thylakoids yield ATP, NADPH, and O2. The Calvin cycle uses ATP/NADPH to fix CO2 into sugar. Cellular respiration burns that sugar to recharge ATP.',
      actionExercise: 'Why would the Calvin cycle quickly stop in darkness even though it is named the light-independent reaction?',
      estimatedDurationMinutes: 6,
      createdAt: new Date().toISOString(),
    };
    await this.saveAudioLesson(sampleAudio);

    return true;
  },
};
