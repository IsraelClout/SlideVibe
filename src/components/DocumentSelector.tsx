import React, { useState, useEffect } from 'react';
import { FileText, Upload, CheckCircle2, ChevronDown } from 'lucide-react';
import { storageService } from '../services/storageService';
import type { StoredDocument } from '../types';

interface DocumentSelectorProps {
  selectedDocId?: string;
  onSelectDocument: (doc: StoredDocument) => void;
  onUploadClick?: () => void;
  label?: string;
}

export const DocumentSelector: React.FC<DocumentSelectorProps> = ({
  selectedDocId,
  onSelectDocument,
  onUploadClick,
  label = 'Select Source Document',
}) => {
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    loadDocs();
  }, []);

  const loadDocs = async () => {
    const list = await storageService.getAllDocuments();
    setDocuments(list);
    if (!selectedDocId && list.length > 0) {
      onSelectDocument(list[0]);
    }
  };

  const selectedDoc = documents.find((d) => d.id === selectedDocId) || documents[0];

  return (
    <div className="relative">
      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
        {label}
      </label>

      {documents.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-slate-700 bg-slate-900/40 text-center">
          <p className="text-xs text-slate-400 mb-2">No learning materials uploaded yet.</p>
          {onUploadClick && (
            <button
              onClick={onUploadClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Document
            </button>
          )}
        </div>
      ) : (
        <div>
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 text-left transition-colors"
          >
            <div className="flex items-center gap-3 truncate">
              <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <FileText className="w-4 h-4" />
              </div>
              <div className="truncate">
                <p className="text-sm font-medium text-white truncate">
                  {selectedDoc?.name || 'Choose document...'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {selectedDoc?.type.toUpperCase()} &bull; {selectedDoc?.pageCount || 1} slides/pages &bull; {(selectedDoc?.size ? selectedDoc.size / 1024 : 0).toFixed(1)} KB
                </p>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>

          {isOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 z-30 p-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl max-h-60 overflow-y-auto">
              {documents.map((doc) => (
                <button
                  key={doc.id}
                  onClick={() => {
                    onSelectDocument(doc);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left text-xs transition-colors ${
                    doc.id === selectedDocId
                      ? 'bg-indigo-600/20 text-indigo-300 font-medium'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                      {doc.type}
                    </span>
                    <span className="truncate">{doc.name}</span>
                  </div>
                  {doc.id === selectedDocId && <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />}
                </button>
              ))}

              {onUploadClick && (
                <div className="pt-1.5 mt-1.5 border-t border-slate-800">
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      onUploadClick();
                    }}
                    className="w-full flex items-center gap-2 p-2 rounded-lg text-xs text-indigo-400 hover:bg-indigo-500/10 font-medium transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload New Document...
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
