export interface StoredDocument {
  id: string;
  name: string;
  type: 'pdf' | 'pptx' | 'docx' | 'txt';
  size: number;
  pageCount: number;
  uploadDate: string;
  lastModified: string;
  textContent: string;
  slideHeadings?: string[];
  summary?: string;
  originalBlob?: Blob;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  chunkIndex: number;
  pageNumber?: number;
  heading?: string;
  text: string;
  embedding?: number[];
  tokenEstimate?: number;
}

export interface AudioLessonChapter {
  chapterNumber: number;
  title: string;
  keyConcept?: string;
  speaker?: string;
  dialogue?: Array<{ speaker: string; text: string }>;
  fullNarrative: string;
  durationEstimate?: number;
}

export interface AudioLesson {
  id: string;
  documentId?: string;
  documentTitle?: string;
  title: string;
  subject?: string;
  format: 'simple_explanation' | 'detailed_lecture' | 'exam_revision' | 'interactive_teaching' | 'two_host' | 'quick_session';
  level: 'beginner' | 'intermediate' | 'advanced';
  hostStyle: 'single' | 'two_host';
  intro: string;
  chapters: AudioLessonChapter[];
  recap: string;
  actionExercise?: string;
  estimatedDurationMinutes?: number;
  voicePreference?: string;
  audioBlob?: Blob;
  createdAt: string;
}

export interface StoryCharacter {
  name: string;
  role: string;
  represents: string;
}

export interface StoryChapter {
  chapterNumber: number;
  title: string;
  content: string;
  conceptRevealed?: string;
}

export interface EducationalStory {
  id: string;
  documentId?: string;
  documentTitle?: string;
  title: string;
  category: string;
  logline: string;
  characters: StoryCharacter[];
  introduction: string;
  chapters: StoryChapter[];
  conclusion: string;
  educationalLessons: string[];
  moralOrTakeaway: string;
  createdAt: string;
}

export interface SongStructure {
  verse1: string;
  chorus: string;
  verse2?: string;
  bridge?: string;
  chorusRepeat?: string;
  outro?: string;
}

export interface EducationalSong {
  id: string;
  documentId?: string;
  documentTitle?: string;
  title: string;
  genre: string;
  bpmEstimate?: number;
  mood: string;
  mnemonicHook: string;
  structure: SongStructure;
  fullLyrics: string;
  rhythmGuide: string;
  keyConceptsMemorized: string[];
  createdAt: string;
}

export type TutorMode = 'learn' | 'practice' | 'exam' | 'simple' | 'my_documents' | 'step_by_step';

export interface TutorSession {
  id: string;
  documentId?: string;
  documentTitle?: string;
  title: string;
  mode: TutorMode;
  modelUsed: string;
  createdAt: string;
  updatedAt: string;
}

export interface Citation {
  refIndex: number;
  pageNumber?: number;
  heading?: string;
  snippet?: string;
}

export interface TutorMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations?: Citation[];
  timestamp: string;
  savedExplanation?: boolean;
}

export interface SummarySection {
  heading: string;
  summary: string;
  coreConcepts?: string[];
}

export interface TermDefinition {
  term: string;
  definition: string;
}

export interface FormulaRule {
  name: string;
  description: string;
}

export interface RevisionQuestion {
  question: string;
  hint?: string;
}

export interface EducationalSummary {
  id: string;
  documentId?: string;
  documentTitle?: string;
  title: string;
  summaryType: 'full' | 'executive' | 'revision_notes' | 'definitions' | 'formulas';
  overview: string;
  keyTakeaways: string[];
  sections: SummarySection[];
  definitions: TermDefinition[];
  formulasOrRules: FormulaRule[];
  revisionQuestions: RevisionQuestion[];
  createdAt: string;
}

export interface GenerationHistoryItem {
  id: string;
  type: 'audio' | 'story' | 'song' | 'summary' | 'tutor';
  itemId: string;
  title: string;
  timestamp: string;
}

export interface UserSettings {
  id: string; // 'default'
  preferredVoice: string;
  speechRate: number;
  speechPitch: number;
  defaultTutorModel: string;
  defaultLevel: string;
  persistentStorageGranted: boolean;
  useGeminiTTS: boolean;
}
