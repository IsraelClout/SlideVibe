export interface SpeechState {
  isPlaying: boolean;
  isPaused: boolean;
  currentChapterIndex: number;
  currentText: string;
  playbackRate: number;
  pitch: number;
  selectedVoiceURI: string;
  engine: 'browser' | 'gemini_tts';
}

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onChapterChange?: (chapterIndex: number) => void;
  onWordBoundary?: (charIndex: number) => void;
  onError?: (err: any) => void;
}

class SpeechEngine {
  private synth: SpeechSynthesis | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private chapters: { title: string; text: string; speaker?: string }[] = [];
  private currentChapterIdx = 0;
  private isPaused = false;
  private isPlaying = false;
  private playbackRate = 1.0;
  private pitch = 1.0;
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private availableVoices: SpeechSynthesisVoice[] = [];
  private callbacks: SpeechCallbacks = {};
  private htmlAudio: HTMLAudioElement | null = null;
  private keepAliveInterval: any = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  private loadVoices(): SpeechSynthesisVoice[] {
    if (!this.synth) return [];
    this.availableVoices = this.synth.getVoices();
    if (!this.selectedVoice && this.availableVoices.length > 0) {
      this.selectedVoice =
        this.availableVoices.find(
          (v) =>
            v.lang.startsWith('en') &&
            (v.name.includes('Google') ||
              v.name.includes('Natural') ||
              v.name.includes('Samantha') ||
              v.name.includes('Daniel') ||
              v.name.includes('Karen'))
        ) ||
        this.availableVoices.find((v) => v.lang.startsWith('en')) ||
        this.availableVoices[0];
    }
    return this.availableVoices;
  }

  getVoices(): SpeechSynthesisVoice[] {
    if (this.availableVoices.length === 0) {
      this.loadVoices();
    }
    return this.availableVoices;
  }

  setVoice(voiceURI: string) {
    const voice = this.availableVoices.find((v) => v.voiceURI === voiceURI);
    if (voice) {
      this.selectedVoice = voice;
    }
  }

  getSelectedVoice(): SpeechSynthesisVoice | null {
    return this.selectedVoice;
  }

  setRate(rate: number) {
    this.playbackRate = Math.max(0.5, Math.min(2.0, rate));
    if (this.htmlAudio) {
      this.htmlAudio.playbackRate = this.playbackRate;
    }
  }

  getRate(): number {
    return this.playbackRate;
  }

  setPitch(pitch: number) {
    this.pitch = Math.max(0.5, Math.min(1.5, pitch));
  }

  // Play structured chapters with automatic progression
  playChapters(
    chapters: { title: string; text: string; speaker?: string }[],
    startIndex = 0,
    callbacks?: SpeechCallbacks
  ) {
    this.stopHtmlAudio();
    this.chapters = chapters;
    this.currentChapterIdx = startIndex;
    if (callbacks) this.callbacks = callbacks;

    if (this.chapters.length === 0) return;

    this.isPlaying = true;
    this.isPaused = false;

    // In Chrome, if synth is already speaking, cancel first then wait a tick
    if (this.synth && (this.synth.speaking || this.synth.pending)) {
      this.synth.cancel();
      setTimeout(() => {
        if (this.isPlaying) {
          this.speakCurrentChapter();
        }
      }, 60);
    } else {
      this.speakCurrentChapter();
    }
  }

  // Play a single string of text
  playText(text: string, title = 'Narration', callbacks?: SpeechCallbacks) {
    this.playChapters([{ title, text }], 0, callbacks);
  }

  private startKeepAlive() {
    this.stopKeepAlive();
    // Chrome bug: SpeechSynthesis pauses after ~15s if no user interaction occurs
    this.keepAliveInterval = setInterval(() => {
      if (this.synth && this.isPlaying && !this.isPaused) {
        if (this.synth.paused) {
          this.synth.resume();
        }
      }
    }, 5000);
  }

  private stopKeepAlive() {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
  }

  private speakCurrentChapter() {
    if (!this.synth || this.currentChapterIdx >= this.chapters.length) {
      this.isPlaying = false;
      this.isPaused = false;
      this.stopKeepAlive();
      this.callbacks.onEnd?.();
      return;
    }

    const chapter = this.chapters[this.currentChapterIdx];
    if (!chapter || !chapter.text || !chapter.text.trim()) {
      // Empty chapter, move to next
      if (this.currentChapterIdx < this.chapters.length - 1) {
        this.currentChapterIdx++;
        this.speakCurrentChapter();
      } else {
        this.isPlaying = false;
        this.isPaused = false;
        this.stopKeepAlive();
        this.callbacks.onEnd?.();
      }
      return;
    }

    this.callbacks.onChapterChange?.(this.currentChapterIdx);

    try {
      if (this.synth.paused) {
        this.synth.resume();
      }

      const utterance = new SpeechSynthesisUtterance(chapter.text);

      // Verify voice is valid in current voices list
      const voices = this.getVoices();
      let targetVoice = this.selectedVoice;
      if (targetVoice && !voices.some((v) => v.voiceURI === targetVoice?.voiceURI)) {
        targetVoice = voices.find((v) => v.lang.startsWith('en')) || voices[0] || null;
      }
      if (targetVoice) {
        utterance.voice = targetVoice;
      }

      utterance.rate = this.playbackRate;
      utterance.pitch = this.pitch;

      utterance.onstart = () => {
        this.isPlaying = true;
        this.isPaused = false;
        this.startKeepAlive();
        this.callbacks.onStart?.();
      };

      utterance.onboundary = (event) => {
        if (event.name === 'word') {
          this.callbacks.onWordBoundary?.(event.charIndex);
        }
      };

      utterance.onpause = () => {
        this.isPaused = true;
        this.callbacks.onPause?.();
      };

      utterance.onresume = () => {
        this.isPaused = false;
        this.callbacks.onResume?.();
      };

      utterance.onend = () => {
        this.stopKeepAlive();
        // Advance to next chapter
        if (this.currentChapterIdx < this.chapters.length - 1) {
          this.currentChapterIdx++;
          setTimeout(() => {
            if (this.isPlaying && !this.isPaused) {
              this.speakCurrentChapter();
            }
          }, 350);
        } else {
          this.isPlaying = false;
          this.isPaused = false;
          this.callbacks.onEnd?.();
        }
      };

      utterance.onerror = async (e: any) => {
        const errType = e?.error || (typeof e === 'string' ? e : 'unknown');

        // 'interrupted' and 'canceled' are standard cancellation events emitted on chapter change / stop
        if (errType === 'interrupted' || errType === 'canceled') {
          return;
        }

        console.warn('SpeechSynthesis notice:', errType);
        this.stopKeepAlive();

        // Attempt automatic graceful fallback to Gemini TTS if native speech fails (e.g. not-allowed or synthesis-failed)
        try {
          const fallbackRes = await fetch('/api/gemini/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: chapter.text.slice(0, 1500) }),
          });
          if (fallbackRes.ok) {
            const data = await fallbackRes.json();
            if (data.audioBase64) {
              this.playAudioWav(data.audioBase64, {
                onEnd: () => {
                  if (this.currentChapterIdx < this.chapters.length - 1) {
                    this.currentChapterIdx++;
                    this.speakCurrentChapter();
                  } else {
                    this.isPlaying = false;
                    this.isPaused = false;
                    this.callbacks.onEnd?.();
                  }
                },
              });
              return;
            }
          }
        } catch (fbErr) {
          console.warn('Gemini TTS auto-fallback failed:', fbErr);
        }

        this.isPlaying = false;
        this.isPaused = false;
        this.callbacks.onError?.(errType);
      };

      this.currentUtterance = utterance;
      this.synth.speak(utterance);

      if (this.synth.paused) {
        this.synth.resume();
      }
    } catch (err: any) {
      console.warn('Speech speak exception:', err);
      this.isPlaying = false;
      this.isPaused = false;
    }
  }

  pause() {
    if (this.htmlAudio && !this.htmlAudio.paused) {
      this.htmlAudio.pause();
      this.isPaused = true;
      this.callbacks.onPause?.();
      return;
    }
    if (this.synth && this.synth.speaking) {
      this.synth.pause();
      this.isPaused = true;
      this.callbacks.onPause?.();
    }
  }

  resume() {
    if (this.htmlAudio && this.htmlAudio.paused) {
      this.htmlAudio.play();
      this.isPaused = false;
      this.callbacks.onResume?.();
      return;
    }
    if (this.synth && this.synth.paused) {
      this.synth.resume();
      this.isPaused = false;
      this.callbacks.onResume?.();
    }
  }

  private stopHtmlAudio() {
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.currentTime = 0;
      this.htmlAudio = null;
    }
  }

  stop() {
    this.stopKeepAlive();
    this.stopHtmlAudio();
    if (this.synth) {
      this.synth.cancel();
    }
    this.isPlaying = false;
    this.isPaused = false;
    this.currentChapterIdx = 0;
  }

  nextChapter() {
    if (this.currentChapterIdx < this.chapters.length - 1) {
      this.currentChapterIdx++;
      if (this.synth?.speaking) {
        this.synth.cancel();
      }
      setTimeout(() => this.speakCurrentChapter(), 40);
    }
  }

  prevChapter() {
    if (this.currentChapterIdx > 0) {
      this.currentChapterIdx--;
      if (this.synth?.speaking) {
        this.synth.cancel();
      }
      setTimeout(() => this.speakCurrentChapter(), 40);
    }
  }

  jumpToChapter(index: number) {
    if (index >= 0 && index < this.chapters.length) {
      this.currentChapterIdx = index;
      if (this.synth?.speaking) {
        this.synth.cancel();
      }
      setTimeout(() => this.speakCurrentChapter(), 40);
    }
  }

  // Play high-fidelity WAV generated by Gemini TTS API
  playAudioWav(base64Wav: string, callbacks?: SpeechCallbacks) {
    this.stop();
    if (callbacks) this.callbacks = callbacks;

    const audioUrl = `data:audio/wav;base64,${base64Wav}`;
    const audio = new Audio(audioUrl);
    audio.playbackRate = this.playbackRate;

    audio.onplay = () => {
      this.isPlaying = true;
      this.isPaused = false;
      this.callbacks.onStart?.();
    };

    audio.onpause = () => {
      this.isPaused = true;
      this.callbacks.onPause?.();
    };

    audio.onended = () => {
      this.isPlaying = false;
      this.isPaused = false;
      this.callbacks.onEnd?.();
    };

    audio.onerror = (err) => {
      this.isPlaying = false;
      this.isPaused = false;
      this.callbacks.onError?.(err);
    };

    this.htmlAudio = audio;
    audio.play().catch((playErr) => {
      console.warn('Audio play failed:', playErr);
      this.isPlaying = false;
      this.isPaused = false;
    });
  }

  getState() {
    return {
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      currentChapterIndex: this.currentChapterIdx,
      currentText: this.chapters[this.currentChapterIdx]?.text || '',
      playbackRate: this.playbackRate,
      pitch: this.pitch,
      selectedVoiceURI: this.selectedVoice?.voiceURI || '',
      totalChapters: this.chapters.length,
      currentChapterTitle: this.chapters[this.currentChapterIdx]?.title || '',
    };
  }
}

export const speechService = new SpeechEngine();
