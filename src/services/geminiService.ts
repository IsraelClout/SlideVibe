import type {
  EducationalSummary,
  AudioLesson,
  EducationalStory,
  EducationalSong,
  TutorMode,
  TutorMessage,
  DocumentChunk,
} from '../types';

export const geminiService = {
  // Check API health
  async checkHealth(): Promise<{ ok: boolean; hasApiKey: boolean }> {
    try {
      const res = await fetch('/api/gemini/health');
      if (res.ok) {
        return await res.json();
      }
      return { ok: false, hasApiKey: false };
    } catch {
      return { ok: false, hasApiKey: false };
    }
  },

  // Summarize document
  async summarize(params: {
    documentText: string;
    title: string;
    summaryType: 'full' | 'executive' | 'revision_notes' | 'definitions' | 'formulas';
    detailLevel?: 'short' | 'medium' | 'detailed';
  }): Promise<Omit<EducationalSummary, 'id' | 'documentId' | 'createdAt'>> {
    const res = await fetch('/api/gemini/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `Summarization failed with status ${res.status}`);
    }

    return await res.json();
  },

  // Generate Audio Lesson Script
  async generateAudioLesson(params: {
    documentText: string;
    title: string;
    format: string;
    level: string;
    hostStyle: 'single' | 'two_host';
  }): Promise<Omit<AudioLesson, 'id' | 'documentId' | 'createdAt'>> {
    const res = await fetch('/api/gemini/audio-lesson', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `Audio lesson generation failed with status ${res.status}`);
    }

    return await res.json();
  },

  // Generate Educational Story
  async generateStory(params: {
    documentText: string;
    title: string;
    category: string;
    length: string;
    style: string;
    targetAge: string;
    difficulty: string;
    language: string;
  }): Promise<Omit<EducationalStory, 'id' | 'documentId' | 'createdAt'>> {
    const res = await fetch('/api/gemini/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `Story generation failed with status ${res.status}`);
    }

    return await res.json();
  },

  // Generate Educational Song Lyrics & Rhythm
  async generateSong(params: {
    documentText: string;
    title: string;
    genre: string;
    mood: string;
    tempo: string;
    language: string;
    complexity: string;
  }): Promise<Omit<EducationalSong, 'id' | 'documentId' | 'createdAt'>> {
    const res = await fetch('/api/gemini/song', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `Song generation failed with status ${res.status}`);
    }

    return await res.json();
  },

  // Ask AI Tutor with real-time SSE streaming for ultra-low latency (<250ms time-to-first-token)
  async askTutorStream(
    params: {
      message: string;
      history: TutorMessage[];
      mode: TutorMode;
      ragContext?: DocumentChunk[];
      model?: string;
      documentTitle?: string;
    },
    onChunk: (chunk: string) => void,
    onMetadata?: (meta: { modelUsed: string; citations: any[] }) => void
  ): Promise<{ reply: string; modelUsed: string; citations: any[] }> {
    const res = await fetch('/api/gemini/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...params, stream: true }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `AI Tutor query failed with status ${res.status}`);
    }

    if (!res.body) {
      throw new Error('Response body stream is not available');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulatedReply = '';
    let metaResult: { modelUsed: string; citations: any[] } = {
      modelUsed: params.model || 'gemini-3.1-flash-lite',
      citations: [],
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() || '';

      for (const block of lines) {
        const line = block.trim();
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === 'metadata') {
              metaResult = { modelUsed: data.modelUsed, citations: data.citations || [] };
              onMetadata?.(metaResult);
            } else if (data.type === 'chunk' && data.text) {
              accumulatedReply += data.text;
              onChunk(data.text);
            } else if (data.type === 'error') {
              throw new Error(data.error || 'Stream error');
            }
          } catch (e: any) {
            // continue parsing
          }
        }
      }
    }

    return {
      reply: accumulatedReply,
      modelUsed: metaResult.modelUsed,
      citations: metaResult.citations,
    };
  },

  // Ask AI Tutor (Multi-turn RAG standard)
  async askTutor(params: {
    message: string;
    history: TutorMessage[];
    mode: TutorMode;
    ragContext?: DocumentChunk[];
    model?: string;
    documentTitle?: string;
  }): Promise<{ reply: string; modelUsed: string; citations: any[] }> {
    const res = await fetch('/api/gemini/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...params, stream: false }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `AI Tutor query failed with status ${res.status}`);
    }

    return await res.json();
  },

  // Generate High-Fidelity Audio via Gemini TTS
  async generateTTS(params: {
    text?: string;
    voiceName?: string;
    isTwoHost?: boolean;
    speakerA?: string;
    speakerB?: string;
    dialogues?: Array<{ speaker: string; text: string }>;
  }): Promise<{ audioBase64: string; mimeType: string }> {
    const res = await fetch('/api/gemini/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'TTS failed' }));
      throw new Error(err.error || `TTS generation failed with status ${res.status}`);
    }

    return await res.json();
  },

  // Transcribe microphone audio
  async transcribeAudio(base64Audio: string, mimeType = 'audio/webm'): Promise<string> {
    const res = await fetch('/api/gemini/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64Audio, mimeType }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Transcription failed' }));
      throw new Error(err.error || `Audio transcription failed with status ${res.status}`);
    }

    const data = await res.json();
    return data.transcript || '';
  },
};
