import type { DocumentChunk } from '../types';
import { storageService } from './storageService';

// Cosine similarity between two vectors
function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length !== vecB.length || vecA.length === 0) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
  return magnitude === 0 ? 0 : dotProduct / magnitude;
}

// Keyword-based fallback search (BM25-style term frequency with length penalty)
function keywordScore(query: string, text: string): number {
  const queryTerms = query.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter((t) => t.length > 2);
  if (queryTerms.length === 0) return 0;

  const targetText = text.toLowerCase();
  let score = 0;

  for (const term of queryTerms) {
    const regex = new RegExp(`\\b${term}\\b`, 'g');
    const matches = targetText.match(regex);
    if (matches) {
      score += matches.length * 2.0; // exact word match
    } else if (targetText.includes(term)) {
      score += 0.8; // substring match
    }
  }

  // Length normalization
  const words = text.split(/\s+/).length;
  return score / (1 + Math.log10(words + 10));
}

export const ragService = {
  // Generate embeddings for document chunks via server
  async indexChunksWithEmbeddings(chunks: DocumentChunk[]): Promise<DocumentChunk[]> {
    // Only embed chunks that don't have embeddings yet
    const unindexed = chunks.filter((c) => !c.embedding || c.embedding.length === 0);
    if (unindexed.length === 0) return chunks;

    try {
      const texts = unindexed.map((c) => `${c.heading ? `${c.heading}: ` : ''}${c.text}`);
      const response = await fetch('/api/gemini/embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts }),
      });

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.embeddings)) {
          unindexed.forEach((chunk, idx) => {
            if (data.embeddings[idx] && data.embeddings[idx].length > 0) {
              chunk.embedding = data.embeddings[idx];
            }
          });
          // Update in IndexedDB
          await storageService.saveChunks(unindexed);
        }
      }
    } catch (err) {
      console.warn('Embedding generation failed, falling back to local keyword index:', err);
    }

    return chunks;
  },

  // Retrieve top relevant chunks for a question (instant local execution)
  async retrieveContext(
    query: string,
    documentId?: string,
    topK = 5,
    fast = true
  ): Promise<DocumentChunk[]> {
    let candidateChunks: DocumentChunk[] = [];

    if (documentId) {
      candidateChunks = await storageService.getChunksForDocument(documentId);
    } else {
      candidateChunks = await storageService.getAllChunks();
    }

    if (candidateChunks.length === 0) {
      return [];
    }

    // In fast mode, skip extra network HTTP call for query embedding to achieve near-instant retrieval (<2ms)
    let queryEmbedding: number[] | null = null;
    if (!fast) {
      try {
        const embedRes = await fetch('/api/gemini/embed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: [query] }),
        });
        if (embedRes.ok) {
          const data = await embedRes.json();
          if (data.embeddings?.[0]?.length > 0) {
            queryEmbedding = data.embeddings[0];
          }
        }
      } catch {
        queryEmbedding = null;
      }
    }

    // Rank candidate chunks
    const scored = candidateChunks.map((chunk) => {
      let score = 0;
      if (queryEmbedding && chunk.embedding && chunk.embedding.length > 0) {
        const sim = cosineSimilarity(queryEmbedding, chunk.embedding);
        const kw = keywordScore(query, chunk.text);
        // Hybrid: 70% semantic, 30% keyword
        score = sim * 0.7 + Math.min(1, kw * 0.1) * 0.3;
      } else {
        // Pure keyword fallback
        score = keywordScore(query, chunk.text);
      }
      return { chunk, score };
    });

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    // Return top K chunks with positive score, or at least first 2 chunks if score is 0
    const relevant = scored.filter((s) => s.score > 0).slice(0, topK).map((s) => s.chunk);
    if (relevant.length === 0 && candidateChunks.length > 0) {
      return candidateChunks.slice(0, Math.min(2, candidateChunks.length));
    }

    return relevant;
  },
};
