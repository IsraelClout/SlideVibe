import React, { useState, useEffect, useRef } from 'react';
import {
  GraduationCap,
  Sparkles,
  Send,
  Mic,
  MicOff,
  Trash2,
  Copy,
  Bookmark,
  Check,
  Download,
  AlertCircle,
  FileText,
  HelpCircle,
  ChevronRight,
  Info,
  Zap,
} from 'lucide-react';
import { DocumentSelector } from '../components/DocumentSelector';
import { storageService } from '../services/storageService';
import { ragService } from '../services/ragService';
import { geminiService } from '../services/geminiService';
import { exportService } from '../services/exportService';
import type { StoredDocument, TutorMode, TutorSession, TutorMessage, Citation } from '../types';
import type { NavTab } from '../components/Navigation';

interface AITutorPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
  initialDocId?: string;
}

export const AITutorPage: React.FC<AITutorPageProps> = ({ onNavigate, initialDocId }) => {
  const [selectedDoc, setSelectedDoc] = useState<StoredDocument | null>(null);
  const [mode, setMode] = useState<TutorMode>('my_documents');
  const [model, setModel] = useState('gemini-3.1-flash-lite');
  const [fastMode, setFastMode] = useState(true);
  const [sessions, setSessions] = useState<TutorSession[]>([]);
  const [activeSession, setActiveSession] = useState<TutorSession | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (initialDocId) {
      storageService.getDocument(initialDocId).then((doc) => {
        if (doc) {
          setSelectedDoc(doc);
          createNewSession(doc, mode);
        }
      });
    }
  }, [initialDocId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAsking]);

  const loadSessions = async () => {
    const list = await storageService.getAllTutorSessions();
    setSessions(list);
    if (list.length > 0 && !activeSession) {
      handleSelectSession(list[0]);
    } else if (list.length === 0) {
      // Create initial session
      createNewSession(null, 'learn');
    }
  };

  const createNewSession = async (doc: StoredDocument | null, tutorMode: TutorMode) => {
    const newSession: TutorSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      documentId: doc?.id,
      documentTitle: doc?.name,
      title: doc ? `Tutoring: ${doc.name}` : 'General Educational Tutoring',
      mode: tutorMode,
      modelUsed: model,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await storageService.createTutorSession(newSession);
    setActiveSession(newSession);
    setMessages([
      {
        id: `msg_welcome_${Date.now()}`,
        sessionId: newSession.id,
        role: 'assistant',
        content: doc
          ? `Hello! I am your SlideVibe AI Tutor. I have indexed "${doc.name}" (${doc.pageCount} pages/slides). What would you like to explore or solve today?`
          : `Hello! I am your SlideVibe AI Tutor. Select one of your uploaded slide decks or documents, or ask me any concept you wish to master.`,
        timestamp: new Date().toISOString(),
      },
    ]);
    const updated = await storageService.getAllTutorSessions();
    setSessions(updated);
  };

  const handleSelectSession = async (session: TutorSession) => {
    setActiveSession(session);
    setMode(session.mode);
    const chosenModel = session.modelUsed || 'gemini-3.1-flash-lite';
    setModel(chosenModel);
    setFastMode(chosenModel === 'gemini-3.1-flash-lite');
    if (session.documentId) {
      const doc = await storageService.getDocument(session.documentId);
      if (doc) setSelectedDoc(doc);
    } else {
      setSelectedDoc(null);
    }

    const msgs = await storageService.getSessionMessages(session.id);
    if (msgs.length === 0) {
      setMessages([
        {
          id: `msg_init_${Date.now()}`,
          sessionId: session.id,
          role: 'assistant',
          content: `Resumed tutoring session on "${session.title}". What would you like to revise next?`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } else {
      setMessages(msgs);
    }
  };

  const handleSendMessage = async (customPrompt?: string) => {
    const textToSend = customPrompt || inputPrompt;
    if (!textToSend.trim() || !activeSession || isAsking) return;

    setErrorMsg(null);
    const userMsg: TutorMessage = {
      id: `msg_user_${Date.now()}`,
      sessionId: activeSession.id,
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toISOString(),
    };

    const assistantMsgId = `msg_asst_${Date.now()}`;
    const initialAssistantMsg: TutorMessage = {
      id: assistantMsgId,
      sessionId: activeSession.id,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...messages, userMsg];
    setMessages([...updatedMessages, initialAssistantMsg]);
    setInputPrompt('');
    setIsAsking(true);
    await storageService.saveTutorMessage(userMsg);

    try {
      // 1. Instant RAG Retrieval (fast mode = instant 1ms local keyword ranking)
      let retrievedChunks: any[] = [];
      if (selectedDoc) {
        retrievedChunks = await ragService.retrieveContext(textToSend, selectedDoc.id, 5, fastMode);
      }

      // 2. Query Gemini AI Tutor via real-time SSE stream for instant time-to-first-token (<250ms)
      const activeModel = fastMode ? 'gemini-3.1-flash-lite' : model;
      let streamedContent = '';

      const finalResult = await geminiService.askTutorStream(
        {
          message: textToSend,
          history: updatedMessages,
          mode,
          ragContext: retrievedChunks,
          model: activeModel,
          documentTitle: selectedDoc?.name || 'Uploaded Materials',
        },
        (chunkText) => {
          streamedContent += chunkText;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, content: streamedContent } : m
            )
          );
        },
        (meta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, citations: meta.citations } : m
            )
          );
        }
      );

      const finalAssistantMsg: TutorMessage = {
        id: assistantMsgId,
        sessionId: activeSession.id,
        role: 'assistant',
        content: finalResult.reply || streamedContent || 'I understand, let me guide you through this.',
        citations: finalResult.citations,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? finalAssistantMsg : m))
      );
      await storageService.saveTutorMessage(finalAssistantMsg);

      // Update session timestamp & title if first message
      await storageService.updateTutorSession(activeSession.id, {
        title: activeSession.title.startsWith('Tutoring:') ? activeSession.title : textToSend.slice(0, 30) + '...',
        updatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Tutor stream error:', err);
      setErrorMsg(err.message || 'Failed to get answer from AI Tutor');
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId || m.content.length > 0));
    } finally {
      setIsAsking(false);
    }
  };

  // Voice Microphone Recording -> Gemini 3.5 Transcribe
  const handleToggleRecord = async () => {
    if (isRecording) {
      // Stop recording
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    } else {
      // Start recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          stream.getTracks().forEach((track) => track.stop());

          // Convert blob to base64
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64Audio = (reader.result as string).split(',')[1];
            setIsTranscribing(true);
            try {
              const transcript = await geminiService.transcribeAudio(base64Audio, 'audio/webm');
              if (transcript) {
                setInputPrompt((prev) => `${prev ? prev + ' ' : ''}${transcript.trim()}`);
              }
            } catch (err: any) {
              setErrorMsg(`Transcription failed: ${err.message || 'Error'}`);
            } finally {
              setIsTranscribing(false);
            }
          };
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (err: any) {
        setErrorMsg('Microphone access was denied or is not supported.');
      }
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSaveExplanation = async (msg: TutorMessage) => {
    const updated = { ...msg, savedExplanation: true };
    await storageService.saveTutorMessage(updated);
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? updated : m)));
    setSavedId(msg.id);
    setTimeout(() => setSavedId(null), 2000);
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (confirm('Delete this tutor session history?')) {
      await storageService.deleteTutorSession(sessionId);
      const list = await storageService.getAllTutorSessions();
      setSessions(list);
      if (list.length > 0) {
        handleSelectSession(list[0]);
      } else {
        createNewSession(null, 'learn');
      }
    }
  };

  const suggestedQuestions = selectedDoc?.slideHeadings?.slice(0, 3).map((h) => `Explain: ${h}`) || [
    'What are the core concepts here?',
    'Quiz me on the main formulas or definitions',
    'Explain this step-by-step with an analogy',
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-emerald-400" /> SlideVibe AI Tutor
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Grounded local RAG tutoring with document citations, 6 learning modes, and voice input.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {activeSession && (
            <button
              onClick={() => exportService.exportTutorChatAsTxt(activeSession, messages)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export Chat
            </button>
          )}
          <button
            onClick={() => createNewSession(selectedDoc, mode)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/25 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> New Session
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Grid: Sidebar Sessions & Chat Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Control Panel: Document Picker, Modes, Model & Past Sessions */}
        <div className="space-y-5">
          {/* Document Picker */}
          <div className="glass-panel rounded-2xl p-4 border border-slate-800">
            <DocumentSelector
              selectedDocId={selectedDoc?.id}
              onSelectDocument={(doc) => {
                setSelectedDoc(doc);
                if (activeSession) {
                  storageService.updateTutorSession(activeSession.id, {
                    documentId: doc.id,
                    documentTitle: doc.name,
                  });
                }
              }}
              onUploadClick={() => onNavigate('documents')}
              label="Grounding Document"
            />
          </div>

          {/* Mode Selector */}
          <div className="glass-panel rounded-2xl p-4 border border-slate-800 space-y-2">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Learning Mode
            </label>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {[
                { id: 'my_documents' as TutorMode, label: 'My Slides' },
                { id: 'learn' as TutorMode, label: 'Learn' },
                { id: 'practice' as TutorMode, label: 'Practice' },
                { id: 'exam' as TutorMode, label: 'Exam Mode' },
                { id: 'simple' as TutorMode, label: 'ELI5 Simple' },
                { id: 'step_by_step' as TutorMode, label: 'Step-by-Step' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`px-2.5 py-2 rounded-xl text-left font-semibold border transition-all ${
                    mode === m.id
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fast Response Mode Toggle Card */}
          <div className="glass-panel rounded-2xl p-4 border border-emerald-500/30 bg-emerald-950/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold shadow-sm">
                  <Zap className="w-3.5 h-3.5 fill-current" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    Ultra-Fast Tutor
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-500/20 text-emerald-300">
                      ~200ms
                    </span>
                  </h4>
                  <p className="text-[10px] text-emerald-400 font-medium">Instant Token Streaming</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={fastMode}
                onClick={() => {
                  const next = !fastMode;
                  setFastMode(next);
                  if (next) setModel('gemini-3.1-flash-lite');
                }}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  fastMode ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
                title="Toggle Ultra-Fast Mode"
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    fastMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Skips vector indexing lag and streams tokens via <span className="text-emerald-300 font-mono">gemini-3.1-flash-lite</span> with zero thinking delay.
            </p>
          </div>

          {/* Model Selector */}
          <div className="glass-panel rounded-2xl p-4 border border-slate-800 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Gemini Reasoning Engine
            </label>
            <select
              value={model}
              onChange={(e) => {
                const val = e.target.value;
                setModel(val);
                setFastMode(val === 'gemini-3.1-flash-lite');
              }}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (⚡ Fastest / Low-latency)</option>
              <option value="gemini-4-hydrogen">gemini-4-hydrogen (Standard)</option>
              <option value="gemini-4-neon">gemini-4-neon (Complex STEM / Proofs)</option>
              <option value="gemini-4-carbon">gemini-4-carbon (Deep Reasoning / Exam Grading)</option>
            </select>
          </div>

          {/* Saved Tutor Sessions List */}
          <div className="glass-panel rounded-2xl p-4 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
              <span>Past Sessions</span>
              <span>{sessions.length}</span>
            </div>
            <div className="max-h-52 overflow-y-auto space-y-1">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  onClick={() => handleSelectSession(s)}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer transition-colors ${
                    activeSession?.id === s.id
                      ? 'bg-indigo-600/20 text-indigo-300 font-semibold border border-indigo-500/30'
                      : 'text-slate-400 hover:bg-slate-900'
                  }`}
                >
                  <span className="truncate max-w-[170px]">{s.title}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSession(s.id);
                    }}
                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Chat Canvas */}
        <div className="lg:col-span-3 glass-panel rounded-3xl border border-slate-800 flex flex-col h-[750px] shadow-2xl overflow-hidden">
          {/* Chat Header Status */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
            <div className="flex items-center gap-2.5 truncate">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold">
                AI
              </div>
              <div className="truncate">
                <h4 className="text-sm font-bold text-white truncate">
                  {selectedDoc ? selectedDoc.name : 'SlideVibe Knowledge Base'}
                </h4>
                <p className="text-[11px] text-slate-400">
                  Mode: <span className="text-emerald-300 capitalize">{mode.replace('_', ' ')}</span> &bull; Model: {model}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {fastMode && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 shadow-sm">
                  <Zap className="w-3 h-3 text-emerald-400 fill-current" /> Fast Stream (~200ms)
                </span>
              )}
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" /> RAG Grounded
              </span>
            </div>
          </div>

          {/* Messages Thread */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((m) => {
              const isUser = m.role === 'user';
              const isLastMessage = m.id === messages[messages.length - 1]?.id;
              const isStreamingThis = !isUser && isAsking && isLastMessage;

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                        : 'bg-slate-900/90 text-slate-200 border border-slate-800 shadow-md'
                    }`}
                  >
                    <p className="whitespace-pre-line font-sans">
                      {m.content}
                      {isStreamingThis && (
                        <span className="inline-block w-1.5 h-4 ml-1 bg-emerald-400 animate-pulse align-middle rounded-sm" />
                      )}
                    </p>

                    {/* Citations section */}
                    {!isUser && m.citations && m.citations.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Document Citations:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {m.citations.map((c, cIdx) => (
                            <span
                              key={cIdx}
                              className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-indigo-950/60 border border-indigo-500/30 text-indigo-300"
                              title={c.snippet}
                            >
                              [Ref #{c.refIndex}{c.pageNumber ? ` Slide ${c.pageNumber}` : ''}]
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Message Action Bar */}
                  {!isUser && m.content.length > 0 && (
                    <div className="flex items-center gap-2 mt-1 px-1 text-slate-500 text-[11px]">
                      <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <button
                        onClick={() => handleCopy(m.id, m.content)}
                        className="hover:text-slate-300 transition-colors flex items-center gap-1"
                        title="Copy text"
                      >
                        {copiedId === m.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        onClick={() => handleSaveExplanation(m)}
                        className="hover:text-indigo-400 transition-colors flex items-center gap-1"
                        title="Save to My Library"
                      >
                        {m.savedExplanation || savedId === m.id ? (
                          <Check className="w-3 h-3 text-indigo-400" />
                        ) : (
                          <Bookmark className="w-3 h-3" />
                        )}
                        <span>{m.savedExplanation || savedId === m.id ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {isAsking && messages[messages.length - 1]?.role === 'assistant' && !messages[messages.length - 1]?.content && (
              <div className="flex items-start">
                <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3 text-xs text-slate-400 shadow-md">
                  <Sparkles className="w-4 h-4 text-emerald-400 animate-spin" />
                  <span>Grounding question in materials and streaming answer...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Starter Questions */}
          {messages.length <= 2 && (
            <div className="px-4 py-2 border-t border-slate-850 flex flex-wrap gap-1.5 bg-slate-950/40">
              <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider py-1">
                Suggested:
              </span>
              {suggestedQuestions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => handleSendMessage(q)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] text-indigo-300 border border-slate-800 transition-colors truncate max-w-xs"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Chat Input Bar */}
          <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-950/80">
            <div className="flex items-center gap-2">
              {/* Mic Dictation Button (Gemini 3.5 Transcribe) */}
              <button
                type="button"
                onClick={handleToggleRecord}
                className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isRecording
                    ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                    : 'bg-slate-900 text-slate-400 hover:text-white border-slate-800'
                }`}
                title={isRecording ? 'Stop recording & transcribe' : 'Speak your question (Gemini 3.5 Transcribe)'}
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <input
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={isTranscribing ? 'Transcribing your audio with Gemini 3.5...' : 'Ask anything about your slides...'}
                disabled={isAsking || isTranscribing}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />

              <button
                onClick={() => handleSendMessage()}
                disabled={!inputPrompt.trim() || isAsking}
                className="p-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:opacity-40 text-white shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
                title="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
