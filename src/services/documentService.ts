import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import type { StoredDocument, DocumentChunk } from '../types';

// Configure PDF.js worker
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || '4.10.38'}/build/pdf.worker.min.mjs`;
}

export interface ExtractionProgressCallback {
  (progress: { percent: number; message: string; stage: 'reading' | 'extracting' | 'chunking' | 'complete' | 'error' }): void;
}

export const documentService = {
  // Extract text from uploaded File
  async processFile(
    file: File,
    onProgress?: ExtractionProgressCallback
  ): Promise<{ document: StoredDocument; chunks: DocumentChunk[] }> {
    const fileId = `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const extension = file.name.split('.').pop()?.toLowerCase();
    let textContent = '';
    let pageCount = 1;
    const slideHeadings: string[] = [];
    const pageTexts: { pageNumber: number; text: string; heading?: string }[] = [];

    onProgress?.({ percent: 10, message: `Reading ${file.name}...`, stage: 'reading' });

    const arrayBuffer = await file.arrayBuffer();

    if (extension === 'pdf') {
      onProgress?.({ percent: 30, message: 'Extracting PDF pages...', stage: 'extracting' });
      try {
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
        const pdf = await loadingTask.promise;
        pageCount = pdf.numPages;

        for (let i = 1; i <= pageCount; i++) {
          const page = await pdf.getPage(i);
          const textObj = await page.getTextContent();
          const pageStrings = textObj.items.map((item: any) => item.str || '');
          const pageText = pageStrings.join(' ').trim();

          // Try to detect first prominent heading
          const firstLine = pageStrings.find((s: string) => s.trim().length > 3 && s.trim().length < 80) || `Page ${i}`;
          slideHeadings.push(firstLine);

          pageTexts.push({
            pageNumber: i,
            text: pageText,
            heading: firstLine,
          });

          onProgress?.({
            percent: Math.round(30 + (i / pageCount) * 45),
            message: `Extracted page ${i} of ${pageCount}`,
            stage: 'extracting',
          });
        }

        textContent = pageTexts.map((p) => `--- PAGE ${p.pageNumber}: ${p.heading || ''} ---\n${p.text}`).join('\n\n');
      } catch (err: any) {
        console.error('PDF parsing error:', err);
        throw new Error(`Failed to extract text from PDF: ${err.message || 'Corrupt or protected file'}`);
      }
    } else if (extension === 'pptx') {
      onProgress?.({ percent: 30, message: 'Extracting PowerPoint slides...', stage: 'extracting' });
      try {
        const zip = await JSZip.loadAsync(arrayBuffer);
        const slideFiles: { name: string; num: number }[] = [];

        zip.forEach((relativePath) => {
          const match = relativePath.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
          if (match) {
            slideFiles.push({ name: relativePath, num: parseInt(match[1], 10) });
          }
        });

        slideFiles.sort((a, b) => a.num - b.num);
        pageCount = slideFiles.length > 0 ? slideFiles.length : 1;

        const parser = new DOMParser();

        for (let idx = 0; idx < slideFiles.length; idx++) {
          const item = slideFiles[idx];
          const xmlContent = await zip.file(item.name)?.async('text');
          if (xmlContent) {
            const doc = parser.parseFromString(xmlContent, 'application/xml');
            // PowerPoint text elements are <a:t>
            const textNodes = doc.getElementsByTagName('a:t');
            const lines: string[] = [];
            for (let j = 0; j < textNodes.length; j++) {
              const str = textNodes[j].textContent?.trim();
              if (str) lines.push(str);
            }

            const slideText = lines.join(' ');
            const heading = lines[0] || `Slide ${item.num}`;
            slideHeadings.push(heading);

            pageTexts.push({
              pageNumber: item.num,
              text: slideText,
              heading,
            });
          }

          onProgress?.({
            percent: Math.round(30 + ((idx + 1) / slideFiles.length) * 45),
            message: `Extracted slide ${item.num} of ${slideFiles.length}`,
            stage: 'extracting',
          });
        }

        textContent = pageTexts.map((p) => `--- SLIDE ${p.pageNumber}: ${p.heading || ''} ---\n${p.text}`).join('\n\n');
      } catch (err: any) {
        console.error('PPTX parsing error:', err);
        throw new Error(`Failed to extract text from PPTX: ${err.message || 'Corrupt presentation'}`);
      }
    } else if (extension === 'docx') {
      onProgress?.({ percent: 40, message: 'Extracting Word document...', stage: 'extracting' });
      try {
        const result = await mammoth.extractRawText({ arrayBuffer });
        textContent = result.value || '';
        // Approximate page count by word count (~400 words per page)
        const wordCount = textContent.trim().split(/\s+/).length;
        pageCount = Math.max(1, Math.ceil(wordCount / 400));
        slideHeadings.push(file.name.replace(/\.[^/.]+$/, ''));
      } catch (err: any) {
        console.error('DOCX parsing error:', err);
        throw new Error(`Failed to extract text from DOCX: ${err.message}`);
      }
    } else {
      // Default to plain text
      onProgress?.({ percent: 50, message: 'Reading plain text...', stage: 'extracting' });
      textContent = new TextDecoder('utf-8').decode(arrayBuffer);
      const wordCount = textContent.trim().split(/\s+/).length;
      pageCount = Math.max(1, Math.ceil(wordCount / 400));
      slideHeadings.push(file.name.replace(/\.[^/.]+$/, ''));
    }

    if (!textContent || textContent.trim().length === 0) {
      throw new Error('No readable text could be extracted from this document.');
    }

    onProgress?.({ percent: 80, message: 'Chunking document for AI Tutor & RAG...', stage: 'chunking' });

    // Generate chunks
    const chunks = this.chunkDocument(fileId, textContent, pageTexts);

    const storedDoc: StoredDocument = {
      id: fileId,
      name: file.name,
      type: (extension as any) || 'txt',
      size: file.size,
      pageCount,
      uploadDate: new Date().toISOString(),
      lastModified: new Date(file.lastModified).toISOString(),
      textContent,
      slideHeadings: slideHeadings.slice(0, 30),
      originalBlob: file,
    };

    onProgress?.({ percent: 100, message: 'Document processed successfully!', stage: 'complete' });

    return { document: storedDoc, chunks };
  },

  // Chunking strategy: chunk by slides/pages when available, or by paragraphs with max ~450 words
  chunkDocument(
    documentId: string,
    fullText: string,
    pageTexts: { pageNumber: number; text: string; heading?: string }[]
  ): DocumentChunk[] {
    const chunks: DocumentChunk[] = [];

    if (pageTexts.length > 0) {
      pageTexts.forEach((page, idx) => {
        // If a page is very long, subdivide it
        const words = page.text.split(/\s+/);
        if (words.length > 500) {
          const subCount = Math.ceil(words.length / 400);
          for (let s = 0; s < subCount; s++) {
            const subWords = words.slice(s * 400, (s + 1) * 400);
            chunks.push({
              id: `${documentId}_c${idx}_${s}`,
              documentId,
              chunkIndex: chunks.length,
              pageNumber: page.pageNumber,
              heading: `${page.heading || `Page ${page.pageNumber}`} (Part ${s + 1})`,
              text: subWords.join(' '),
              tokenEstimate: Math.round(subWords.length * 1.3),
            });
          }
        } else {
          chunks.push({
            id: `${documentId}_c${idx}`,
            documentId,
            chunkIndex: chunks.length,
            pageNumber: page.pageNumber,
            heading: page.heading || `Page/Slide ${page.pageNumber}`,
            text: page.text,
            tokenEstimate: Math.round(words.length * 1.3),
          });
        }
      });
    } else {
      // Chunk plain text by paragraphs or length
      const paragraphs = fullText.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
      let currentBuffer: string[] = [];
      let currentWordCount = 0;
      let chunkIdx = 0;

      for (const p of paragraphs) {
        const words = p.split(/\s+/);
        if (currentWordCount + words.length > 400 && currentBuffer.length > 0) {
          const chunkText = currentBuffer.join('\n\n');
          chunks.push({
            id: `${documentId}_c${chunkIdx++}`,
            documentId,
            chunkIndex: chunks.length,
            text: chunkText,
            tokenEstimate: Math.round(currentWordCount * 1.3),
          });
          currentBuffer = [p];
          currentWordCount = words.length;
        } else {
          currentBuffer.push(p);
          currentWordCount += words.length;
        }
      }

      if (currentBuffer.length > 0) {
        const chunkText = currentBuffer.join('\n\n');
        chunks.push({
          id: `${documentId}_c${chunkIdx++}`,
          documentId,
          chunkIndex: chunks.length,
          text: chunkText,
          tokenEstimate: Math.round(currentWordCount * 1.3),
        });
      }
    }

    return chunks;
  },
};
