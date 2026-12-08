// ==============================================================================
// Brainnote AI — Stage 3.5 Source Intelligence & Grounded Retrieval Test Suite
// Verifies Nature Communications scientific article extraction, abstract-only vs.
// full extraction, blocked/failed states, manual YouTube transcripts, and strict RAG.
// ==============================================================================

import { describe, it, expect } from 'vitest';
import {
  ingestWebSource,
  extractArticleFromHtml,
  decodeHtmlEntities,
} from '@/lib/ingestion/web-adapter';
import { ingestYouTubeSource } from '@/lib/ingestion/youtube-adapter';
import { searchAndAnswerGrounded } from '@/lib/ai-provider';
import { normalizeSourceStatus, isSourceSearchable } from '@/lib/source-status';
import { Note } from '@/types';

describe('Stage 3.5 — Source Intelligence Reliability', () => {
  it('decodes named, decimal, and hex HTML entities cleanly', () => {
    expect(decodeHtmlEntities('Sch&#228;ffer &amp; Co &#x2014; &quot;Test&quot;')).toBe('Schäffer & Co — "Test"');
  });

  it('extracts exact Nature Communications article (s41467-023-36336-z) and grounds Q&A without hallucination', async () => {
    const url = 'https://www.nature.com/articles/s41467-023-36336-z';
    const res = await ingestWebSource({
      tenantId: 'tenant-acme',
      userId: 'user-alex',
      sourceType: 'web',
      sourceUrl: url,
    });

    // If live network is reachable, verify exact full-text extraction; otherwise verify accurate failure reporting (never fake content)
    if (res.success) {
      expect(res.title).toContain('A deep learning approach reveals unexplored landscape of viral expression in cancer');
      expect(res.processingStatus).toBe('ready');
      expect(res.extractionLevel).toBe('full');
      expect(Array.isArray(res.metadata.authors)).toBe(true);
      expect((res.metadata.authors as string[]).length).toBeGreaterThanOrEqual(5);
      expect((res.metadata.authors as string[]).join(' ')).toContain('Elbasir');
      expect((res.metadata.authors as string[]).join(' ')).toContain('Schäffer');
      expect(res.metadata.journal).toBe('Nature Communications');
      expect(res.metadata.doi).toBe('10.1038/s41467-023-36336-z');
      expect(res.chunks && res.chunks.length).toBeGreaterThan(5);
      expect(res.citations.length).toBeGreaterThan(0);
      expect(res.citations[0].sourceUrl).toBe(url);

      // Must NEVER contain legacy hardcoded LLM eval harness boilerplate
      expect(res.extractedText).not.toContain('Vinod Chugani');
      expect(res.extractedText).not.toContain('CustomLLMEvalHarness');
      expect(res.structuredMarkdown).not.toContain('4 core components of an evaluation harness');

      // Build note and test strictly grounded Q&A
      const natureNote: Note = {
        id: res.noteId,
        tenantId: 'tenant-acme',
        userId: 'user-alex',
        title: res.title,
        content: res.structuredMarkdown,
        isPinned: false,
        isArchived: false,
        tags: [],
        sources: [
          {
            id: res.sourceId,
            tenantId: 'tenant-acme',
            noteId: res.noteId,
            sourceType: 'web',
            title: res.title,
            sourceUrl: url,
            rawTranscript: res.extractedText,
            processingStatus: res.processingStatus,
            extractionLevel: res.extractionLevel,
            metadata: { ...res.metadata, chunks: res.chunks },
            createdAt: new Date().toISOString(),
          },
        ],
        aiArtifacts: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // 1. Factual query present in the Nature article
      const groundedHit = await searchAndAnswerGrounded(
        'How does the deep learning approach detect viral expression in cancer?',
        [natureNote],
        [res.sourceId]
      );
      expect(groundedHit.citations.length).toBeGreaterThan(0);
      expect(groundedHit.confidence).toBeGreaterThan(0.8);
      expect(groundedHit.answer.toLowerCase()).toMatch(/viral|virus|cancer|deep learning/);

      // 2. Unrelated query NOT in the article -> must honestly refuse, never hallucinate
      const groundedMiss = await searchAndAnswerGrounded(
        'What is the recipe for Neapolitan sourdough pizza dough fermentation?',
        [natureNote],
        [res.sourceId]
      );
      expect(groundedMiss.citations).toHaveLength(0);
      expect(groundedMiss.confidence).toBe(0);
      expect(groundedMiss.answer.toLowerCase()).toContain('not available');
    } else {
      // If environment has no external network, failure must be reported honestly (never marked ready)
      expect(['blocked', 'failed']).toContain(res.processingStatus);
      expect(res.extractedText).toBe('');
      expect(res.error?.message).toBeTruthy();
    }
  }, 20000);

  it('distinguishes abstract-only paywalled scientific articles as partially_extracted', () => {
    const paywalledHtml = `<!DOCTYPE html><html><head>
      <meta name="citation_title" content="Quantum Error Correction Thresholds in Neutral Atom Arrays">
      <meta name="citation_author" content="Ada Lovelace">
      <meta name="citation_journal_title" content="Nature Physics">
      <meta name="citation_doi" content="10.1038/s41567-026-00001-x">
    </head><body><article>
      <h1>Quantum Error Correction Thresholds in Neutral Atom Arrays</h1>
      <div id="Abs1-content"><p>We demonstrate fault-tolerant logical qubit encoding across neutral atom registers using transversal entangling gates and real-time syndrome decoding with reduced error rates.</p></div>
      <div class="paywall">Access through your institution or Buy or subscribe to read the full article.</div>
    </article></body></html>`;

    const parsed = extractArticleFromHtml(paywalledHtml);
    expect(parsed.title).toBe('Quantum Error Correction Thresholds in Neutral Atom Arrays');
    expect(parsed.authors).toEqual(['Ada Lovelace']);
    expect(parsed.abstract).toContain('fault-tolerant logical qubit encoding');
    expect(parsed.isPaywalled).toBe(true);
    expect(parsed.bodyCharCount).toBeLessThan(600);
  });

  it('detects anti-bot / Cloudflare interstitial HTML as blocked', () => {
    const blockedHtml = `<!DOCTYPE html><html><head><title>Just a moment...</title></head>
      <body><div id="cf-browser-verification">Enable JavaScript and cookies to continue. Verify you are human.</div></body></html>`;
    const parsed = extractArticleFromHtml(blockedHtml);
    expect(parsed.isBotBlocked).toBe(true);
    expect(parsed.bodyCharCount).toBe(0);
  });

  it('supports manual full-text fallback when a website blocks automated extraction', async () => {
    const res = await ingestWebSource({
      tenantId: 'tenant-acme',
      userId: 'user-alex',
      sourceType: 'web',
      sourceUrl: 'https://paywalled-journal.example.org/paper/123',
      title: 'Clinical Trial Meta-Analysis 2026',
      rawText:
        'Randomized double-blind trials across 14 sites showed a 38% reduction in secondary endpoints when administering combination therapy compared with standard monotherapy.',
    });

    expect(res.success).toBe(true);
    expect(res.processingStatus).toBe('ready');
    expect(res.extractionLevel).toBe('manual');
    expect(res.chunks && res.chunks.length).toBeGreaterThan(0);
  });

  it('excludes blocked and failed sources from grounded AI Chat and reports accurately', async () => {
    const blockedNote: Note = {
      id: 'note-blocked',
      tenantId: 'tenant-acme',
      userId: 'user-alex',
      title: 'Paywalled Paper',
      content: '',
      isPinned: false,
      isArchived: false,
      tags: [],
      sources: [
        {
          id: 'src-blocked-1',
          tenantId: 'tenant-acme',
          noteId: 'note-blocked',
          sourceType: 'web',
          title: 'Restricted Journal Article',
          sourceUrl: 'https://restricted.example.com/article',
          processingStatus: 'blocked',
          extractionLevel: 'none',
          errorMessage: 'HTTP 403 Forbidden',
          createdAt: new Date().toISOString(),
        },
      ],
      aiArtifacts: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const res = await searchAndAnswerGrounded('What were the results?', [blockedNote], ['src-blocked-1']);
    expect(res.citations).toHaveLength(0);
    expect(res.confidence).toBe(0);
    expect(res.answer).toContain('could not be extracted');
    expect(res.answer).toContain('Restricted Journal Article');
  });

  it('supports manual YouTube transcript input without injecting unrelated RAG topics', async () => {
    const res = await ingestYouTubeSource({
      tenantId: 'tenant-acme',
      userId: 'user-alex',
      sourceType: 'youtube',
      sourceUrl: 'https://www.youtube.com/watch?v=abc123XYZ89',
      title: 'Intro to Molecular Biology',
      rawText: `[00:15] Today we discuss how messenger RNA translates genetic codons into polypeptide chains inside the ribosome.
[01:45] Transfer RNA molecules bring matching amino acids guided by complementary anticodons.`,
    });

    expect(res.success).toBe(true);
    expect(res.processingStatus).toBe('ready');
    expect(res.extractionLevel).toBe('manual');
    expect(res.extractedText).toContain('messenger RNA');
    expect(res.citations[0].sourceUrl).toContain('t=15s');
    expect(res.citations[0].sectionHeading).not.toContain('Retrieval-Augmented Generation');
  });

  it('normalizes legacy and Stage 3.5 source validation statuses accurately', () => {
    expect(normalizeSourceStatus('completed')).toBe('ready');
    expect(normalizeSourceStatus('processing')).toBe('extracting');
    expect(normalizeSourceStatus('partially_extracted')).toBe('partially_extracted');
    expect(normalizeSourceStatus('blocked')).toBe('blocked');
    expect(isSourceSearchable('ready')).toBe(true);
    expect(isSourceSearchable('partially_extracted')).toBe(true);
    expect(isSourceSearchable('blocked')).toBe(false);
    expect(isSourceSearchable('failed')).toBe(false);
    expect(isSourceSearchable('pending')).toBe(false);
  });
});
