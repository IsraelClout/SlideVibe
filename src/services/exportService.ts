import type {
  AudioLesson,
  EducationalStory,
  EducationalSong,
  EducationalSummary,
  TutorSession,
  TutorMessage,
  StoredDocument,
} from '../types';
import { storageService } from './storageService';

function triggerDownload(content: string | Blob, filename: string, mimeType = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const exportService = {
  // Export Audio Lesson as TXT
  exportAudioLessonAsTxt(lesson: AudioLesson) {
    const text = `=====================================================
${lesson.title.toUpperCase()}
SlideVibe Spoken Audio Lesson Script
Format: ${lesson.format.toUpperCase()} | Level: ${lesson.level.toUpperCase()}
Created: ${new Date(lesson.createdAt).toLocaleDateString()}
Source Document: ${lesson.documentTitle || 'Uploaded Document'}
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
    const cleanFilename = `${lesson.title.replace(/[^\w\s-]/gi, '').trim() || 'audio_lesson'}_script.txt`;
    triggerDownload(text, cleanFilename);
  },
  // Export story as TXT
  exportStoryAsTxt(story: EducationalStory) {
    const text = `=====================================================
${story.title.toUpperCase()}
SlideVibe Educational Story Studio
Category: ${story.category} | Created: ${new Date(story.createdAt).toLocaleDateString()}
=====================================================

LOGLINE:
${story.logline}

CHARACTERS:
${story.characters.map((c) => `- ${c.name} (${c.role}): Represents ${c.represents}`).join('\n')}

INTRODUCTION:
${story.introduction}

CHAPTERS:
${story.chapters
  .map(
    (ch) => `--- Chapter ${ch.chapterNumber}: ${ch.title} ---
${ch.content}
[Core Concept: ${ch.conceptRevealed || 'Academic application'}]
`
  )
  .join('\n')}

CONCLUSION:
${story.conclusion}

EDUCATIONAL TAKEAWAYS:
${story.educationalLessons.map((l, i) => `${i + 1}. ${l}`).join('\n')}

CLOSING THOUGHT:
${story.moralOrTakeaway}

-----------------------------------------------------
Generated with SlideVibe - Turn your slides into experiences.
`;
    const cleanFilename = `${story.title.replace(/[^\w\s-]/gi, '').trim() || 'story'}.txt`;
    triggerDownload(text, cleanFilename);
  },

  // Export song lyrics as TXT
  exportSongAsTxt(song: EducationalSong) {
    const text = `=====================================================
${song.title.toUpperCase()}
SlideVibe AI Song Studio
Genre: ${song.genre} | Mood: ${song.mood} | BPM: ~${song.bpmEstimate || 110}
=====================================================

MNEMONIC HOOK:
"${song.mnemonicHook}"

RHYTHM & FLOW GUIDE:
${song.rhythmGuide}

LYRICS:
${song.fullLyrics}

CONCEPTS MEMORIZED:
${song.keyConceptsMemorized.map((c, i) => `${i + 1}. ${c}`).join('\n')}

-----------------------------------------------------
Generated with SlideVibe - Turn your slides into experiences.
`;
    const cleanFilename = `${song.title.replace(/[^\w\s-]/gi, '').trim() || 'lyrics'}.txt`;
    triggerDownload(text, cleanFilename);
  },

  // Export summary as TXT
  exportSummaryAsTxt(summary: EducationalSummary) {
    const text = `=====================================================
${summary.title.toUpperCase()}
SlideVibe Educational Summary
Type: ${summary.summaryType.toUpperCase()} | Created: ${new Date(summary.createdAt).toLocaleDateString()}
=====================================================

OVERVIEW:
${summary.overview}

KEY TAKEAWAYS:
${summary.keyTakeaways.map((t, i) => `${i + 1}. ${t}`).join('\n')}

SECTIONS:
${(summary.sections || [])
  .map(
    (s) => `### ${s.heading}
${s.summary}
${s.coreConcepts && s.coreConcepts.length > 0 ? `Key Concepts: ${s.coreConcepts.join(', ')}` : ''}
`
  )
  .join('\n')}

DEFINITIONS:
${(summary.definitions || []).map((d) => `- ${d.term}: ${d.definition}`).join('\n')}

FORMULAS & RULES:
${(summary.formulasOrRules || []).map((f) => `- ${f.name}: ${f.description}`).join('\n')}

REVISION QUESTIONS:
${(summary.revisionQuestions || [])
  .map((q, i) => `Q${i + 1}: ${q.question}\nHint: ${q.hint || 'Check document overview'}`)
  .join('\n\n')}

-----------------------------------------------------
Generated with SlideVibe - Turn your slides into experiences.
`;
    const cleanFilename = `${summary.title.replace(/[^\w\s-]/gi, '').trim() || 'summary'}.txt`;
    triggerDownload(text, cleanFilename);
  },

  // Export tutor session transcript
  exportTutorChatAsTxt(session: TutorSession, messages: TutorMessage[]) {
    const text = `=====================================================
SLIDEVIBE AI TUTOR SESSION
Topic: ${session.title}
Mode: ${session.mode.toUpperCase()} | Model: ${session.modelUsed}
Date: ${new Date(session.createdAt).toLocaleString()}
=====================================================

${messages
  .map(
    (m) => `[${m.role.toUpperCase()}] (${new Date(m.timestamp).toLocaleTimeString()}):
${m.content}
${
  m.citations && m.citations.length > 0
    ? `Citations: ${m.citations.map((c) => `[Ref #${c.refIndex}${c.pageNumber ? ` Page ${c.pageNumber}` : ''}]`).join(', ')}`
    : ''
}
-----------------------------------------------------`
  )
  .join('\n\n')}
`;
    const cleanFilename = `Tutor_${session.title.replace(/[^\w\s-]/gi, '').trim() || 'session'}.txt`;
    triggerDownload(text, cleanFilename);
  },

  // Export document metadata as JSON
  exportDocumentMetadataAsJson(doc: StoredDocument) {
    const metadata = {
      id: doc.id,
      name: doc.name,
      type: doc.type,
      sizeBytes: doc.size,
      pageCount: doc.pageCount,
      uploadDate: doc.uploadDate,
      slideHeadings: doc.slideHeadings,
      summary: doc.summary,
    };
    triggerDownload(JSON.stringify(metadata, null, 2), `${doc.name}_metadata.json`, 'application/json');
  },

  // Download original uploaded file
  downloadOriginalFile(doc: StoredDocument) {
    if (doc.originalBlob) {
      triggerDownload(doc.originalBlob, doc.name, doc.originalBlob.type);
    } else {
      // Re-create text file if blob was text
      triggerDownload(doc.textContent, doc.name, 'text/plain');
    }
  },

  // Full system JSON backup
  async downloadFullSystemBackup() {
    const backupJson = await storageService.exportFullBackup();
    const dateStr = new Date().toISOString().split('T')[0];
    triggerDownload(backupJson, `slidevibe_backup_${dateStr}.json`, 'application/json');
  },
};
