import React, { useState, useEffect } from 'react';
import {
  FileText,
  Sparkles,
  Download,
  AlertCircle,
  Bookmark,
  CheckCircle2,
  BookOpen,
  ListOrdered,
  HelpCircle,
  Calculator,
} from 'lucide-react';
import { DocumentSelector } from '../components/DocumentSelector';
import { storageService } from '../services/storageService';
import { geminiService } from '../services/geminiService';
import { exportService } from '../services/exportService';
import type { StoredDocument, EducationalSummary } from '../types';
import type { NavTab } from '../components/Navigation';

interface SummarizerPageProps {
  onNavigate: (tab: NavTab, documentId?: string) => void;
  initialDocId?: string;
}

export const SummarizerPage: React.FC<SummarizerPageProps> = ({ onNavigate, initialDocId }) => {
  const [selectedDoc, setSelectedDoc] = useState<StoredDocument | null>(null);
  const [summaryType, setSummaryType] = useState<'full' | 'executive' | 'revision_notes' | 'definitions' | 'formulas'>('full');
  const [detailLevel, setDetailLevel] = useState<'short' | 'medium' | 'detailed'>('medium');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedSummary, setGeneratedSummary] = useState<EducationalSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialDocId) {
      storageService.getDocument(initialDocId).then((doc) => {
        if (doc) setSelectedDoc(doc);
      });
    }
  }, [initialDocId]);

  const handleGenerateSummary = async () => {
    if (!selectedDoc) {
      setErrorMsg('Please select a document first.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const result = await geminiService.summarize({
        documentText: selectedDoc.textContent,
        title: selectedDoc.name,
        summaryType,
        detailLevel,
      });

      const newSummary: EducationalSummary = {
        id: `summary_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        documentId: selectedDoc.id,
        documentTitle: selectedDoc.name,
        title: result.title || `Summary: ${selectedDoc.name}`,
        summaryType,
        overview: result.overview,
        keyTakeaways: result.keyTakeaways || [],
        sections: result.sections || [],
        definitions: result.definitions || [],
        formulasOrRules: result.formulasOrRules || [],
        revisionQuestions: result.revisionQuestions || [],
        createdAt: new Date().toISOString(),
      };

      setGeneratedSummary(newSummary);

      // Save locally
      await storageService.saveSummary(newSummary);
    } catch (err: any) {
      console.error('Summarize error:', err);
      setErrorMsg(err.message || 'Failed to generate educational summary');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-cyan-400" /> AI Educational Summarizer
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Extract high-yield revision notes, key definitions, formulas, and self-check questions from your documents.
          </p>
        </div>

        {generatedSummary && (
          <button
            onClick={() => exportService.exportSummaryAsTxt(generatedSummary)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-4 h-4" /> Export Summary TXT
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Configuration Card */}
      <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <DocumentSelector
            selectedDocId={selectedDoc?.id}
            onSelectDocument={(doc) => setSelectedDoc(doc)}
            onUploadClick={() => onNavigate('documents')}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Summary Format
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'full', label: 'Full Synthesis', desc: 'Overview + Sections' },
                { id: 'executive', label: 'Quick Executive', desc: 'High-level bullet brief' },
                { id: 'revision_notes', label: 'Revision Notes', desc: 'Exam recall checklist' },
                { id: 'definitions', label: 'Term Definitions', desc: 'Glossary of all terms' },
                { id: 'formulas', label: 'Formulas & Rules', desc: 'Equations and mechanics' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSummaryType(t.id as any)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    summaryType === t.id
                      ? 'border-cyan-500 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold">{t.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{t.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Detail Level:</span>
            {(['short', 'medium', 'detailed'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setDetailLevel(lvl)}
                className={`px-2.5 py-1 rounded-lg capitalize text-xs ${
                  detailLevel === lvl
                    ? 'bg-cyan-600 text-white font-semibold'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <button
            onClick={handleGenerateSummary}
            disabled={isGenerating || !selectedDoc}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 disabled:opacity-50 text-white font-bold text-sm shadow-xl shadow-cyan-500/25 transition-all cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
            {isGenerating ? 'Synthesizing Summary...' : 'Generate Summary'}
          </button>
        </div>
      </div>

      {/* Summary Output */}
      {generatedSummary && (
        <div className="glass-panel rounded-3xl p-6 border border-cyan-500/30 space-y-6">
          <div className="pb-4 border-b border-slate-800">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              {generatedSummary.summaryType.toUpperCase()}
            </span>
            <h3 className="text-2xl font-black text-white mt-2">{generatedSummary.title}</h3>
          </div>

          {/* Overview */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
            <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-2">
              Overview Synthesis
            </h4>
            <p className="text-sm text-slate-200 leading-relaxed font-sans">{generatedSummary.overview}</p>
          </div>

          {/* Key Takeaways */}
          {generatedSummary.keyTakeaways && generatedSummary.keyTakeaways.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Key Takeaway Points
              </h4>
              <ul className="space-y-2">
                {generatedSummary.keyTakeaways.map((takeaway, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-200">
                    <span className="text-cyan-400 font-bold">&bull;</span>
                    <span>{takeaway}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Sections Breakdown */}
          {generatedSummary.sections && generatedSummary.sections.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Section Breakdown
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {generatedSummary.sections.map((sec, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
                    <h5 className="text-sm font-bold text-white">{sec.heading}</h5>
                    <p className="text-xs text-slate-300 leading-relaxed">{sec.summary}</p>
                    {sec.coreConcepts && sec.coreConcepts.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {sec.coreConcepts.map((c, ci) => (
                          <span key={ci} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Definitions Table */}
          {generatedSummary.definitions && generatedSummary.definitions.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-purple-400" /> Extracted Glossary & Definitions
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {generatedSummary.definitions.map((def, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                    <strong className="text-purple-300 block mb-0.5">{def.term}</strong>
                    <span className="text-slate-300">{def.definition}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Formulas or Rules */}
          {generatedSummary.formulasOrRules && generatedSummary.formulasOrRules.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-blue-400" /> Formulas & Governing Rules
              </h4>
              <div className="space-y-2">
                {generatedSummary.formulasOrRules.map((f, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                    <strong className="text-blue-300 block mb-0.5">{f.name}</strong>
                    <span className="text-slate-300 font-mono text-[11px]">{f.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Revision Self-Check Questions */}
          {generatedSummary.revisionQuestions && generatedSummary.revisionQuestions.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-amber-400" /> Revision Self-Assessment
              </h4>
              <div className="space-y-2.5">
                {generatedSummary.revisionQuestions.map((q, i) => (
                  <div key={i} className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                    <p className="font-semibold text-white mb-1">
                      {i + 1}. {q.question}
                    </p>
                    {q.hint && <p className="text-[11px] text-slate-400 italic">Hint: {q.hint}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
