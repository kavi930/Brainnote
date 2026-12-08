// ==============================================================================
// Brainnote AI — Hybrid Search & RAG Retrieval Engine (Stage 3.5)
// Combines BM25 Lexical Full-Text Search with Semantic Vector Cosine Similarity
// Strictly Enforces Source Selection, Validation Status & Section/Page/Timestamp Citations
// ==============================================================================

import { Note, NoteSource, CitationAnchor } from '@/types';
import { TextChunk } from '@/lib/ingestion/types';
import { isSourceSearchable, normalizeSourceStatus } from '@/lib/source-status';

export interface ScoredChunk {
  chunk: TextChunk;
  lexicalScore: number;
  semanticScore: number;
  combinedScore: number;
  citation: CitationAnchor;
}

export interface RetrievalResult {
  query: string;
  matchedChunks: ScoredChunk[];
  totalCandidateChunks: number;
  activeSourceCount: number;
  scopedSourceIds: string[];
  blockedOrFailedSources: { id: string; title: string; status: string; errorMessage?: string }[];
  partialSources: { id: string; title: string }[];
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one',
  'our', 'out', 'has', 'his', 'how', 'man', 'new', 'now', 'old', 'see', 'two', 'way', 'who',
  'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'what', 'when', 'where', 'which',
  'while', 'with', 'from', 'that', 'this', 'they', 'them', 'then', 'than', 'have', 'been',
  'were', 'will', 'would', 'could', 'should', 'there', 'their', 'about', 'into', 'over',
  'such', 'some', 'does', 'doing', 'done', 'being', 'very', 'just', 'also', 'more', 'most',
  'other', 'these', 'those', 'paper', 'article', 'source', 'document', 'video', 'text',
  'tell', 'explain', 'describe', 'give', 'show', 'find', 'list', 'summarize', 'summary',
]);

/**
 * Tokenizes text into lowercase normalized informative tokens (filtering stop words).
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

function toVector(tokens: string[]): Map<string, number> {
  const vec = new Map<string, number>();
  for (const token of tokens) {
    vec.set(token, (vec.get(token) || 0) + 1);
  }
  return vec;
}

function cosineSimilarity(vecA: Map<string, number>, vecB: Map<string, number>): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (const count of vecA.values()) normA += count * count;
  for (const count of vecB.values()) normB += count * count;
  if (normA === 0 || normB === 0) return 0;

  for (const [term, countA] of vecA.entries()) {
    const countB = vecB.get(term);
    if (countB) dotProduct += countA * countB;
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Extracts searchable TextChunks from notes and attached sources.
 * Skips sources that are blocked, failed, pending, or empty so AI Chat never hallucinates on unextracted sources.
 */
export function extractCandidateChunks(
  notes: Note[],
  selectedSourceIds?: string[]
): TextChunk[] {
  return extractCandidateChunksDetailed(notes, selectedSourceIds).chunks;
}

export function extractCandidateChunksDetailed(
  notes: Note[],
  selectedSourceIds?: string[]
): {
  chunks: TextChunk[];
  blockedOrFailedSources: { id: string; title: string; status: string; errorMessage?: string }[];
  partialSources: { id: string; title: string }[];
} {
  const chunks: TextChunk[] = [];
  const blockedOrFailedSources: { id: string; title: string; status: string; errorMessage?: string }[] = [];
  const partialSources: { id: string; title: string }[] = [];

  for (const note of notes) {
    const sources: NoteSource[] = note.sources || [];
    for (const source of sources) {
      // Strictly filter to selected source IDs when selective grounding is active
      if (selectedSourceIds && !selectedSourceIds.includes(source.id)) {
        continue;
      }

      const canonicalStatus = normalizeSourceStatus(source.processingStatus);
      if (!isSourceSearchable(canonicalStatus)) {
        blockedOrFailedSources.push({
          id: source.id,
          title: source.title || note.title,
          status: canonicalStatus,
          errorMessage: source.errorMessage,
        });
        continue;
      }

      if (canonicalStatus === 'partially_extracted' || source.extractionLevel === 'abstract_only') {
        partialSources.push({ id: source.id, title: source.title || note.title });
      }

      // 1. Prefer pre-parsed structured chunks stored in source.metadata.chunks
      const metaChunks = (source.metadata as Record<string, unknown> | undefined)?.chunks as TextChunk[] | undefined;
      if (metaChunks && Array.isArray(metaChunks) && metaChunks.length > 0) {
        for (const mc of metaChunks) {
          chunks.push({
            ...mc,
            sourceId: mc.sourceId || source.id,
            sourceTitle: mc.sourceTitle || source.title || note.title,
            sourceType: mc.sourceType || source.sourceType,
            sourceUrl: mc.sourceUrl || source.sourceUrl,
          });
        }
        continue;
      }

      // 2. Fallback: parse markdown/transcript into section-aware / page-aware / timestamp-aware chunks
      const contentToChunk = (source.rawTranscript || note.content || '').trim();
      if (!contentToChunk) continue;

      const blocks = contentToChunk.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
      let activeHeading: string | undefined;

      blocks.forEach((rawBlock, idx) => {
        const block = rawBlock.trim();
        const headingMatch = block.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
          activeHeading = headingMatch[1].trim();
          return;
        }

        const pageMatch = block.match(/\[Page\s+(\d+)\]/i);
        const slideMatch = block.match(/\[Slide\s+(\d+)/i);
        const timeMatch = block.match(/\[(\d{1,2}):(\d{2})/);

        let timestampSeconds: number | undefined;
        if (timeMatch) {
          timestampSeconds = parseInt(timeMatch[1], 10) * 60 + parseInt(timeMatch[2], 10);
        }

        chunks.push({
          id: `${source.id}-fallback-${idx}`,
          sourceId: source.id,
          sourceTitle: source.title || note.title,
          sourceType: source.sourceType,
          sourceUrl: source.sourceUrl,
          sectionHeading: activeHeading,
          chunkIndex: idx,
          text: block,
          pageNumber: pageMatch ? parseInt(pageMatch[1], 10) : undefined,
          slideNumber: slideMatch ? parseInt(slideMatch[1], 10) : undefined,
          timestampSeconds,
          charStart: 0,
          charEnd: block.length,
          tokenCountEstimate: Math.max(1, Math.ceil(block.length / 4)),
        });
      });
    }
  }

  return { chunks, blockedOrFailedSources, partialSources };
}

/**
 * Executes hybrid BM25 + Vector retrieval across active, selected sources.
 * Strictly respects selective grounding and source readiness validation.
 */
export function retrieveGroundedContext(
  query: string,
  notes: Note[],
  selectedSourceIds?: string[],
  options: { topK?: number; minScore?: number } = {}
): RetrievalResult {
  const topK = options.topK || 5;
  const minScore = options.minScore ?? 0.08;

  if (selectedSourceIds && selectedSourceIds.length === 0) {
    return {
      query,
      matchedChunks: [],
      totalCandidateChunks: 0,
      activeSourceCount: 0,
      scopedSourceIds: [],
      blockedOrFailedSources: [],
      partialSources: [],
    };
  }

  const { chunks: candidateChunks, blockedOrFailedSources, partialSources } =
    extractCandidateChunksDetailed(notes, selectedSourceIds);

  if (candidateChunks.length === 0) {
    return {
      query,
      matchedChunks: [],
      totalCandidateChunks: 0,
      activeSourceCount: 0,
      scopedSourceIds: selectedSourceIds || [],
      blockedOrFailedSources,
      partialSources,
    };
  }

  const queryTokens = tokenize(query);
  const queryVector = toVector(queryTokens);

  // If the user asked a high-level overview question ("summarize this", "what is this article about?")
  // with few/no specific content keywords, surface the lead/Abstract/Overview chunks directly.
  const isOverviewQuery =
    queryTokens.length === 0 ||
    /\b(summarize|overview|main\s+idea|what\s+is\s+this\s+(article|paper|video|document)\s+about|key\s+findings|abstract)\b/i.test(
      query
    );

  // 1. Compute BM25 Inverse Document Frequency (IDF)
  const docCount = candidateChunks.length;
  const docFreq = new Map<string, number>();

  for (const chunk of candidateChunks) {
    const combinedText = `${chunk.sectionHeading || ''} ${chunk.text}`;
    const chunkTokens = new Set(tokenize(combinedText));
    for (const token of chunkTokens) {
      docFreq.set(token, (docFreq.get(token) || 0) + 1);
    }
  }

  const idf = new Map<string, number>();
  for (const [token, freq] of docFreq.entries()) {
    idf.set(token, Math.log((docCount - freq + 0.5) / (freq + 0.5) + 1));
  }

  const totalLength = candidateChunks.reduce((sum, c) => sum + tokenize(c.text).length, 0);
  const avgDl = totalLength / Math.max(1, docCount);

  const k1 = 1.2;
  const b = 0.75;

  // 2. Score candidate chunks
  const scored: ScoredChunk[] = candidateChunks.map((chunk) => {
    const combinedText = `${chunk.sectionHeading || ''} ${chunk.text}`;
    const chunkTokens = tokenize(combinedText);
    const chunkVector = toVector(chunkTokens);
    const dl = chunkTokens.length;

    let bm25Score = 0;
    let exactTokenHits = 0;
    for (const qToken of queryTokens) {
      let termFreq = chunkVector.get(qToken) || 0;
      // Prefix stem fallback (e.g., "virus" / "viral", "cancer" / "cancers")
      if (termFreq === 0 && qToken.length >= 5) {
        const stem = qToken.slice(0, Math.min(qToken.length - 1, 6));
        for (const [ct, cnt] of chunkVector.entries()) {
          if (ct.startsWith(stem)) {
            termFreq += cnt * 0.7;
          }
        }
      }
      if (termFreq > 0) {
        exactTokenHits++;
        const termIdf = idf.get(qToken) || 0.25;
        const numerator = termFreq * (k1 + 1);
        const denominator = termFreq + k1 * (1 - b + b * (dl / Math.max(1, avgDl)));
        bm25Score += termIdf * (numerator / Math.max(1, denominator));
      }
    }

    const semanticScore = cosineSimilarity(queryVector, chunkVector);
    let combinedScore = bm25Score * 0.65 + semanticScore * 0.35;

    // For explicit overview queries ("summarize", "what is this article about"), prioritize Abstract / Introduction / early chunks
    if (isOverviewQuery && exactTokenHits === 0) {
      const headingLower = (chunk.sectionHeading || '').toLowerCase();
      if (headingLower.includes('abstract') || headingLower.includes('overview') || chunk.chunkIndex === 0) {
        combinedScore = Math.max(combinedScore, 0.85);
      } else if (headingLower.includes('introduction') || headingLower.includes('results') || chunk.chunkIndex <= 2) {
        combinedScore = Math.max(combinedScore, 0.6);
      }
    }

    // Build clickable, structured citation anchor
    const shortTitle = chunk.sourceTitle.length > 42 ? `${chunk.sourceTitle.slice(0, 42)}…` : chunk.sourceTitle;
    const excerpt = chunk.text.slice(0, 220).replace(/\n/g, ' ');
    let formattedRef = `[${shortTitle}]`;
    let citationUrl = chunk.sourceUrl;

    if (chunk.slideNumber) {
      formattedRef = `[${shortTitle} Slide ${chunk.slideNumber}]`;
    } else if (chunk.pageNumber) {
      formattedRef = `[${shortTitle} p. ${chunk.pageNumber}]`;
    } else if (chunk.timestampSeconds !== undefined) {
      const mins = Math.floor(chunk.timestampSeconds / 60);
      const secs = chunk.timestampSeconds % 60;
      const timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      formattedRef = `[${shortTitle} @ ${timeStr}]`;
      if (citationUrl && citationUrl.includes('youtube.com/watch') && !citationUrl.includes('&t=')) {
        citationUrl = `${citationUrl}&t=${chunk.timestampSeconds}s`;
      }
    } else if (chunk.sectionHeading) {
      formattedRef = `[${shortTitle} — ${chunk.sectionHeading}]`;
    }

    const citation: CitationAnchor = {
      sourceId: chunk.sourceId,
      sourceTitle: chunk.sourceTitle,
      sourceType: chunk.sourceType,
      sourceUrl: citationUrl,
      sectionHeading: chunk.sectionHeading,
      pageNumber: chunk.pageNumber,
      slideNumber: chunk.slideNumber,
      timestampSeconds: chunk.timestampSeconds,
      citationText: excerpt,
      formattedReference: formattedRef,
    };

    return {
      chunk,
      lexicalScore: bm25Score,
      semanticScore,
      combinedScore,
      citation,
    };
  });

  const matchedChunks = scored
    .filter((s) => s.combinedScore >= minScore)
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, topK);

  const uniqueSources = new Set(candidateChunks.map((c) => c.sourceId));

  return {
    query,
    matchedChunks,
    totalCandidateChunks: candidateChunks.length,
    activeSourceCount: uniqueSources.size,
    scopedSourceIds: selectedSourceIds || Array.from(uniqueSources),
    blockedOrFailedSources,
    partialSources,
  };
}
