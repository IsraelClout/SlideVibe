import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  Download,
  Eye,
  Headphones,
  BookOpen,
  Music,
  GraduationCap,
  Sparkles,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  X,
  Edit2,
} from 'lucide-react';
import { storageService } from '../services/storageService';
import { documentService } from '../services/documentService';
import { exportService } from '../services/exportService';
import { ragService } from '../services/ragService';
import type { StoredDocument, DocumentChunk } from '../types';
import type { NavTab } from '../components/Navigation';

interface DocumentsPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
  selectedDocId?: string;
}

export const DocumentsPage: React.FC<DocumentsPageProps> = ({ onNavigate, selectedDocId }) => {
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ percent: number; message: string }>({
    percent: 0,
    message: '',
  });
  const [activeDocForPreview, setActiveDocForPreview] = useState<StoredDocument | null>(null);
  const [docChunks, setDocChunks] = useState<DocumentChunk[]>([]);
  const [previewTab, setPreviewTab] = useState<'text' | 'slides' | 'chunks'>('text');
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  useEffect(() => {
    if (selectedDocId && documents.length > 0) {
      const match = documents.find((d) => d.id === selectedDocId);
      if (match) {
        handleOpenPreview(match);
      }
    }
  }, [selectedDocId, documents]);

  const loadDocuments = async () => {
    const list = await storageService.getAllDocuments();
    setDocuments(list);
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    setIsUploading(true);
    setErrorMsg(null);
    setUploadProgress({ percent: 5, message: `Starting upload for ${file.name}...` });

    try {
      const { document: processedDoc, chunks } = await documentService.processFile(file, (p) => {
        setUploadProgress({ percent: p.percent, message: p.message });
      });

      // Save to IndexedDB
      await storageService.saveDocument(processedDoc);
      await storageService.saveChunks(chunks);

      // Asynchronously trigger embedding indexing in the background
      ragService.indexChunksWithEmbeddings(chunks).catch((err) => {
        console.warn('Background embedding indexing notice:', err);
      });

      await loadDocuments();
      setActiveDocForPreview(processedDoc);
      setDocChunks(chunks);
    } catch (err: any) {
      console.error('File upload error:', err);
      setErrorMsg(err.message || 'Failed to process document');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (docId: string, docName: string) => {
    if (confirm(`Are you sure you want to delete "${docName}" and its local embeddings?`)) {
      await storageService.deleteDocument(docId);
      if (activeDocForPreview?.id === docId) {
        setActiveDocForPreview(null);
      }
      await loadDocuments();
    }
  };

  const handleOpenPreview = async (doc: StoredDocument) => {
    setActiveDocForPreview(doc);
    const chunks = await storageService.getChunksForDocument(doc.id);
    setDocChunks(chunks);
  };

  const filteredDocs = documents.filter((d) =>
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.textContent.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-400" /> Document Library
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Upload PDF, PowerPoint (.pptx), Word (.docx), or text files. Stored 100% locally on your device.
          </p>
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" /> Upload Document
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.pptx,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files)}
        />
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFileUpload(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-3xl p-6 sm:p-8 text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-indigo-400 bg-indigo-500/10 scale-[1.01]'
            : 'border-slate-800 bg-slate-900/40 hover:border-indigo-500/40 hover:bg-slate-900/60'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto mb-3">
          <Upload className="w-6 h-6" />
        </div>
        <h4 className="text-sm sm:text-base font-bold text-white mb-1">
          Drop your slides, lecture notes, or textbooks here
        </h4>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Supports <span className="text-indigo-300 font-medium">.pdf, .pptx, .docx, .txt</span>. Files are parsed entirely within your browser and stored in IndexedDB.
        </p>
      </div>

      {/* Uploading Progress Modal / Indicator */}
      {isUploading && (
        <div className="p-4 rounded-2xl bg-indigo-950/60 border border-indigo-500/30 flex flex-col gap-2 shadow-xl">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-indigo-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400 animate-spin" />
              {uploadProgress.message}
            </span>
            <span className="font-mono text-indigo-300">{uploadProgress.percent}%</span>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${uploadProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="p-1 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Stats Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search documents or text..."
            className="w-full bg-slate-900/80 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div className="text-xs text-slate-400 font-medium self-end sm:self-auto">
          Total Documents: <strong className="text-white">{documents.length}</strong>
        </div>
      </div>

      {/* Documents Grid / List */}
      {filteredDocs.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900/30 border border-slate-800 text-slate-400 text-xs">
          No matching documents found. Upload a presentation or document to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => (
            <div
              key={doc.id}
              className="glass-card rounded-2xl p-4 border border-slate-800/80 hover:border-slate-700 transition-all flex flex-col justify-between group"
            >
              <div>
                {/* Type & Meta */}
                <div className="flex items-center justify-between mb-3">
                  <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                    {doc.type}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(doc.uploadDate).toLocaleDateString()}
                  </span>
                </div>

                {/* Title */}
                <h3 className="text-sm font-bold text-white mb-1.5 truncate group-hover:text-indigo-300 transition-colors">
                  {doc.name}
                </h3>

                <p className="text-[11px] text-slate-400 mb-3 flex items-center gap-2">
                  <span>{doc.pageCount} pages / slides</span>
                  &bull;
                  <span>{(doc.size / 1024).toFixed(1)} KB</span>
                </p>

                {doc.slideHeadings && doc.slideHeadings.length > 0 && (
                  <div className="mb-4">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Key Headings:
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {doc.slideHeadings.slice(0, 3).map((h, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300 truncate max-w-[160px]"
                        >
                          {h}
                        </span>
                      ))}
                      {doc.slideHeadings.length > 3 && (
                        <span className="text-[10px] text-slate-500">+{doc.slideHeadings.length - 3} more</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                {/* 1-Click Transformation Launchers */}
                <div className="grid grid-cols-4 gap-1 text-[10px]">
                  <button
                    onClick={() => onNavigate('audio-studio', doc.id)}
                    className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/20 flex flex-col items-center gap-1 transition-colors"
                    title="Generate Audio Lesson"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Audio</span>
                  </button>
                  <button
                    onClick={() => onNavigate('story-studio', doc.id)}
                    className="p-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/20 flex flex-col items-center gap-1 transition-colors"
                    title="Generate Story"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Story</span>
                  </button>
                  <button
                    onClick={() => onNavigate('song-studio', doc.id)}
                    className="p-1.5 rounded-lg bg-pink-500/10 hover:bg-pink-500/20 text-pink-300 border border-pink-500/20 flex flex-col items-center gap-1 transition-colors"
                    title="Generate Song"
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>Song</span>
                  </button>
                  <button
                    onClick={() => onNavigate('tutor', doc.id)}
                    className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 flex flex-col items-center gap-1 transition-colors"
                    title="Ask AI Tutor"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Tutor</span>
                  </button>
                </div>

                {/* Management Utilities */}
                <div className="flex items-center justify-between pt-1 text-slate-400">
                  <button
                    onClick={() => handleOpenPreview(doc)}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> View Text
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => exportService.downloadOriginalFile(doc)}
                      className="p-1.5 hover:text-white rounded-lg transition-colors"
                      title="Download original file"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(doc.id, doc.name)}
                      className="p-1.5 hover:text-rose-400 rounded-lg transition-colors"
                      title="Delete document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Document Inspector Modal */}
      {activeDocForPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-4xl max-h-[85vh] rounded-2xl flex flex-col shadow-2xl border border-slate-700 overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div className="truncate">
                <h3 className="text-base font-bold text-white truncate">{activeDocForPreview.name}</h3>
                <p className="text-xs text-slate-400">
                  {activeDocForPreview.pageCount} pages/slides &bull; {docChunks.length} RAG chunks &bull; {(activeDocForPreview.size / 1024).toFixed(1)} KB
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportService.exportDocumentMetadataAsJson(activeDocForPreview)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-medium transition-colors"
                  title="Export metadata JSON"
                >
                  Export JSON
                </button>
                <button
                  onClick={() => setActiveDocForPreview(null)}
                  className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Tabs */}
            <div className="px-4 border-b border-slate-800 flex gap-4 text-xs font-semibold">
              <button
                onClick={() => setPreviewTab('text')}
                className={`py-3 border-b-2 transition-colors ${
                  previewTab === 'text'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Extracted Text
              </button>
              <button
                onClick={() => setPreviewTab('chunks')}
                className={`py-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                  previewTab === 'chunks'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> RAG Chunks ({docChunks.length})
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto flex-1 font-mono text-xs text-slate-300 leading-relaxed bg-slate-950/60">
              {previewTab === 'text' ? (
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-200 leading-relaxed">
                  {activeDocForPreview.textContent}
                </pre>
              ) : (
                <div className="space-y-3 font-sans">
                  {docChunks.map((chunk, idx) => (
                    <div key={chunk.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                      <div className="flex items-center justify-between mb-1.5 text-slate-400">
                        <span className="font-semibold text-indigo-300">
                          Chunk #{idx + 1} {chunk.heading ? `(${chunk.heading})` : ''}
                        </span>
                        <span className="text-[10px]">
                          {chunk.tokenEstimate || 0} tokens &bull; {chunk.embedding ? 'Embedded' : 'Keyword indexed'}
                        </span>
                      </div>
                      <p className="text-slate-200 leading-relaxed">{chunk.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-900/80 flex items-center justify-between">
              <span className="text-xs text-slate-400">Transform this material:</span>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const id = activeDocForPreview.id;
                    setActiveDocForPreview(null);
                    onNavigate('audio-studio', id);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
                >
                  Create Audio Lesson
                </button>
                <button
                  onClick={() => {
                    const id = activeDocForPreview.id;
                    setActiveDocForPreview(null);
                    onNavigate('tutor', id);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
                >
                  Ask AI Tutor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
