import Dexie, { type Table } from 'dexie';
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

export class SlideVibeDatabase extends Dexie {
  documents!: Table<StoredDocument, string>;
  documentChunks!: Table<DocumentChunk, string>;
  audioLessons!: Table<AudioLesson, string>;
  stories!: Table<EducationalStory, string>;
  songs!: Table<EducationalSong, string>;
  tutorSessions!: Table<TutorSession, string>;
  tutorMessages!: Table<TutorMessage, string>;
  summaries!: Table<EducationalSummary, string>;
  generationHistory!: Table<GenerationHistoryItem, string>;
  userSettings!: Table<UserSettings, string>;

  constructor() {
    super('SlideVibeDB');

    // Schema definition for version 1
    this.version(1).stores({
      documents: 'id, name, type, uploadDate, lastModified',
      documentChunks: 'id, documentId, chunkIndex, pageNumber',
      audioLessons: 'id, documentId, title, format, level, createdAt',
      stories: 'id, documentId, title, category, createdAt',
      songs: 'id, documentId, title, genre, createdAt',
      tutorSessions: 'id, documentId, mode, createdAt, updatedAt',
      tutorMessages: 'id, sessionId, role, timestamp',
      summaries: 'id, documentId, summaryType, createdAt',
      generationHistory: 'id, type, itemId, timestamp',
      userSettings: 'id',
    });
  }
}

export const db = new SlideVibeDatabase();
