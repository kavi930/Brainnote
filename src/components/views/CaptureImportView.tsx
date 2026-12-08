'use client';

import React, { useState } from 'react';
import {
  UploadCloud,
  Globe,
  Youtube,
  FileText,
  Mic,
  Chrome,
  Radio,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  Loader2,
  ExternalLink,
  BookOpen,
} from 'lucide-react';
import { AIArtifact, Note, NoteSource, SourceType } from '@/types';
import { SectionPageHeader } from '@/components/ui/SectionPageHeader';
import { SourceStatusBadge } from '@/components/ui/SourceStatusBadge';

interface CaptureImportViewProps {
  tenantId: string;
  onIngestSuccess: (payload: {
    source: NoteSource;
    note?: Note;
    artifacts?: AIArtifact[];
    initialMarkdown?: string;
  }) => void;
  onOpenExtension: () => void;
  onNavigateToLibrary: () => void;
  onNavigateToChat: () => void;
  onShowToast: (msg: string) => void;
}

type CaptureTab = 'web' | 'youtube' | 'document' | 'media' | 'recording' | 'extension';

export const CaptureImportView: React.FC<CaptureImportViewProps> = ({
  tenantId,
  onIngestSuccess,
  onOpenExtension,
  onNavigateToLibrary,
  onNavigateToChat,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<CaptureTab>('web');

  // Web & YouTube inputs
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [manualText, setManualText] = useState('');
  const [showManualFallback, setShowManualFallback] = useState(false);

  // Document & Media file inputs
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Meeting Recording state
  const [meetingConsentConfirmed, setMeetingConsentConfirmed] = useState(false);
  const [meetingPlatform, setMeetingPlatform] = useState<'zoom' | 'google_meet' | 'microsoft_teams' | 'custom_recording'>('zoom');

  // Ingestion status & result feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<{
    success: boolean;
    status: string;
    extractionLevel?: string;
    title?: string;
    message: string;
    suggestion?: string;
    authors?: string[];
    doi?: string;
    chunksCount?: number;
  } | null>(null);

  const resetFeedback = () => setLastResult(null);

  const handleIngestWebOrYouTube = async (sourceType: 'web' | 'youtube') => {
    resetFeedback();
    if (!urlInput.trim() && !manualText.trim()) {
      setLastResult({
        success: false,
        status: 'failed',
        message: sourceType === 'web' ? 'Please enter a valid website or scientific article URL.' : 'Please enter a YouTube URL.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/sources/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceType,
          url: urlInput.trim(),
          title: titleInput.trim() || undefined,
          rawText: manualText.trim() || undefined,
          tenantId,
        }),
      });
      const data = await res.json();
      setIsSubmitting(false);

      if (!res.ok || !data.success) {
        setLastResult({
          success: false,
          status: data.processingStatus || 'failed',
          extractionLevel: data.extractionLevel || 'none',
          message: data.error || 'Could not extract meaningful content from this source.',
          suggestion: data.suggestedAlternative,
        });
        // Automatically reveal manual paste fallback if blocked or transcript unavailable
        if (data.errorCode === 'SOURCE_BLOCKED' || data.errorCode === 'TRANSCRIPT_UNAVAILABLE' || data.errorCode === 'INSUFFICIENT_CONTENT') {
          setShowManualFallback(true);
        }
        return;
      }

      const src: NoteSource = data.source;
      const meta = (src?.metadata || {}) as Record<string, unknown>;
      setLastResult({
        success: true,
        status: data.processingStatus || src?.processingStatus || 'ready',
        extractionLevel: data.extractionLevel || src?.extractionLevel,
        title: src?.title || data.note?.title,
        message:
          data.isDuplicate
            ? data.message
            : data.extractionLevel === 'abstract_only'
              ? 'Abstract and metadata extracted (full article text is restricted by publisher). You can upload the PDF or paste full text for complete coverage.'
              : 'Source extracted, validated, and indexed for grounded AI Chat and Creation Studio.',
        authors: Array.isArray(meta.authors) ? (meta.authors as string[]) : undefined,
        doi: typeof meta.doi === 'string' ? meta.doi : undefined,
        chunksCount: typeof meta.chunksCount === 'number' ? meta.chunksCount : Array.isArray(meta.chunks) ? meta.chunks.length : undefined,
      });

      if (src) {
        onIngestSuccess({
          source: src,
          note: data.note,
          artifacts: data.artifacts,
          initialMarkdown: data.initialMarkdown,
        });
      }
      setUrlInput('');
      setTitleInput('');
      setManualText('');
      setShowManualFallback(false);
    } catch {
      setIsSubmitting(false);
      setLastResult({
        success: false,
        status: 'failed',
        message: 'Network error contacting the ingestion service.',
      });
    }
  };

  const handleIngestFile = async (sourceType: SourceType) => {
    resetFeedback();
    if (sourceType === 'meeting' && !meetingConsentConfirmed) {
      setLastResult({
        success: false,
        status: 'failed',
        message: 'Participant consent confirmation is required before ingesting meeting recordings.',
      });
      return;
    }

    if (!selectedFile && sourceType !== 'meeting') {
      setLastResult({
        success: false,
        status: 'failed',
        message: 'Please choose a file to upload.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let res: Response;
      if (selectedFile) {
        const formData = new FormData();
        formData.append('sourceType', sourceType);
        formData.append('tenantId', tenantId);
        formData.append('title', titleInput.trim() || selectedFile.name);
        formData.append('file', selectedFile);
        if (sourceType === 'meeting') {
          formData.append('meetingConsentConfirmed', String(meetingConsentConfirmed));
        }
        res = await fetch('/api/sources/ingest', { method: 'POST', body: formData });
      } else {
        res = await fetch('/api/sources/ingest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceType: 'meeting',
            tenantId,
            title: titleInput.trim() || `Recorded ${meetingPlatform.replace('_', ' ')} Meeting`,
            meetingConsentConfirmed,
            meetingPlatform,
            rawText: manualText.trim() || undefined,
          }),
        });
      }

      const data = await res.json();
      setIsSubmitting(false);

      if (!res.ok || !data.success) {
        setLastResult({
          success: false,
          status: data.processingStatus || 'failed',
          message: data.error || 'File ingestion failed.',
          suggestion: data.suggestedAlternative,
        });
        return;
      }

      const src: NoteSource = data.source;
      setLastResult({
        success: true,
        status: data.processingStatus || src?.processingStatus || 'ready',
        extractionLevel: data.extractionLevel || src?.extractionLevel,
        title: src?.title,
        message: data.isDuplicate
          ? data.message
          : 'Document processed and indexed with verifiable page, slide, or speaker citations.',
      });

      if (src) {
        onIngestSuccess({
          source: src,
          note: data.note,
          artifacts: data.artifacts,
          initialMarkdown: data.initialMarkdown,
        });
      }
      setSelectedFile(null);
      setTitleInput('');
      setManualText('');
    } catch {
      setIsSubmitting(false);
      setLastResult({
        success: false,
        status: 'failed',
        message: 'Upload error while sending file to ingestion service.',
      });
    }
  };

  const tabs: { id: CaptureTab; label: string; icon: React.ReactNode; desc: string }[] = [
    { id: 'web', label: 'Website & Scientific Articles', icon: <Globe size={15} />, desc: 'Nature, arXiv, blogs & web pages' },
    { id: 'youtube', label: 'YouTube Videos', icon: <Youtube size={15} />, desc: 'Captions with clickable timestamps' },
    { id: 'document', label: 'PDF / PPTX / DOCX', icon: <FileText size={15} />, desc: 'Papers, decks & Word docs up to 50MB' },
    { id: 'media', label: 'Audio & Video Files', icon: <Mic size={15} />, desc: 'Lectures, podcasts & interviews' },
    { id: 'recording', label: 'Meeting Recording', icon: <Radio size={15} />, desc: 'Consent-verified meeting capture' },
    { id: 'extension', label: 'Browser Extension', icon: <Chrome size={15} />, desc: '1-click web & highlight clipping' },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
      <SectionPageHeader
        icon={<UploadCloud size={18} />}
        title="Capture & Import"
        description="Bring articles, scientific papers, YouTube lectures, PDFs, slides, and meeting recordings into your grounded Knowledge Library."
        actions={
          <button
            onClick={onNavigateToLibrary}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-card-hover)] text-xs font-semibold text-[var(--text-secondary)] transition-colors"
          >
            View Knowledge Library
          </button>
        }
      />

      {/* Capture Source Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                resetFeedback();
              }}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-light)]/50 text-[var(--accent-primary)] shadow-xs'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)]'
              }`}
            >
              <div>{tab.icon}</div>
              <div className="text-xs font-semibold leading-tight text-[var(--text-primary)]">{tab.label}</div>
              <div className="text-[10px] text-[var(--text-muted)] leading-snug">{tab.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Main Capture Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 sm:p-6 space-y-4 shadow-xs">
        {activeTab === 'web' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Website & Scientific Article Extraction</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Extracts title, authors, abstract, DOI, and section headings. Clearly distinguishes full extraction from abstract-only or blocked sites.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Article URL</label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.nature.com/articles/s41467-023-36336-z"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span className="text-[10px] text-[var(--text-muted)]">Sample scientific URL:</span>
                  <button
                    type="button"
                    onClick={() => setUrlInput('https://www.nature.com/articles/s41467-023-36336-z')}
                    className="text-[10px] font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Nature Communications (Viral Expression in Cancer)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Optional Custom Title <span className="text-[var(--text-muted)] font-normal">(auto-detected from article metadata if left blank)</span>
                </label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Auto-detect from article..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowManualFallback(!showManualFallback)}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  {showManualFallback ? 'Hide manual full-text fallback' : 'Site paywalled or blocked? Paste accessible full text directly'}
                </button>
                {showManualFallback && (
                  <textarea
                    rows={5}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Paste accessible full article text here if the publisher restricts automated extraction..."
                    className="mt-2 w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => handleIngestWebOrYouTube('web')}
                  disabled={isSubmitting}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}
                  <span>{isSubmitting ? 'Extracting & Validating...' : 'Extract & Add to Library'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'youtube' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">YouTube Video & Transcript Extraction</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Retrieves available captions with preserved timestamps. If captions are disabled on YouTube, paste a manual transcript below.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">YouTube URL</label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Optional Title</label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Lecture or talk title..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowManualFallback(!showManualFallback)}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  {showManualFallback ? 'Hide manual transcript box' : 'Captions unavailable? Paste or upload manual transcript'}
                </button>
                {showManualFallback && (
                  <textarea
                    rows={5}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="[00:15] Paste timestamped or plain transcript lines here..."
                    className="mt-2 w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] font-mono"
                  />
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => handleIngestWebOrYouTube('youtube')}
                  disabled={isSubmitting}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Youtube size={14} />}
                  <span>{isSubmitting ? 'Extracting Transcript...' : 'Ingest YouTube Video'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {(activeTab === 'document' || activeTab === 'media') && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {activeTab === 'document' ? 'Upload PDF, PPTX, DOCX, or Markdown' : 'Upload Audio or Video File'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {activeTab === 'document'
                  ? 'Preserves page and slide citation anchors for grounded Q&A. Max size 50MB.'
                  : 'Supports MP3, WAV, M4A, MP4, and WebM up to 150MB.'}
              </p>
            </div>

            <label className="flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-[var(--border-medium)] bg-[var(--bg-input)]/50 hover:border-[var(--accent-primary)] cursor-pointer transition-colors text-center">
              <UploadCloud size={26} className="text-[var(--accent-primary)] mb-2" />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {selectedFile ? selectedFile.name : 'Click to select a file from your device'}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] mt-1">
                {selectedFile
                  ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                  : activeTab === 'document'
                    ? '.pdf, .pptx, .docx, .txt, .md'
                    : '.mp3, .wav, .m4a, .mp4, .webm'}
              </span>
              <input
                type="file"
                className="hidden"
                accept={activeTab === 'document' ? '.pdf,.pptx,.docx,.txt,.md' : '.mp3,.wav,.m4a,.mp4,.webm'}
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
            </label>

            <div className="flex justify-end">
              <button
                onClick={() => {
                  const ext = selectedFile?.name.toLowerCase() || '';
                  const type: SourceType =
                    activeTab === 'media'
                      ? ext.endsWith('.mp4') || ext.endsWith('.webm')
                        ? 'video'
                        : 'audio'
                      : ext.endsWith('.pptx')
                        ? 'presentation'
                        : ext.endsWith('.pdf')
                          ? 'pdf'
                          : 'document';
                  handleIngestFile(type);
                }}
                disabled={isSubmitting || !selectedFile}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                <span>{isSubmitting ? 'Processing File...' : 'Upload & Index'}</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'recording' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Meeting Recording & Transcript Capture</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Consent-verified meeting ingestion with speaker labels, minutes, decisions, and action items.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Meeting Title</label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="e.g., Q4 Architecture Review"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Platform</label>
                <select
                  value={meetingPlatform}
                  onChange={(e) => setMeetingPlatform(e.target.value as typeof meetingPlatform)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)]"
                >
                  <option value="zoom">Zoom</option>
                  <option value="google_meet">Google Meet</option>
                  <option value="microsoft_teams">Microsoft Teams</option>
                  <option value="custom_recording">Direct Microphone / Custom Recording</option>
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/60 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={meetingConsentConfirmed}
                onChange={(e) => setMeetingConsentConfirmed(e.target.checked)}
                className="mt-0.5 accent-[var(--accent-primary)]"
              />
              <span className="text-[var(--text-secondary)]">
                I confirm that all meeting participants have been notified and have provided explicit consent to record and transcribe this session.
              </span>
            </label>

            <div className="flex justify-end">
              <button
                onClick={() => handleIngestFile('meeting')}
                disabled={isSubmitting || !meetingConsentConfirmed}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Radio size={14} />}
                <span>{isSubmitting ? 'Processing Meeting...' : 'Capture Meeting Session'}</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'extension' && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 py-2">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Brainnote Browser Extension</h3>
              <p className="text-xs text-[var(--text-secondary)] max-w-xl">
                Clip full web pages, scientific papers from behind institutional logins, YouTube timestamps, and highlighted excerpts directly into your active notebook.
              </p>
            </div>
            <button
              onClick={onOpenExtension}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-xs font-semibold shrink-0"
            >
              <Chrome size={14} />
              <span>Open Extension Guide</span>
            </button>
          </div>
        )}

        {/* Extraction Result & Validation Feedback Banner */}
        {lastResult && (
          <div
            className={`p-4 rounded-xl border text-xs space-y-2 ${
              lastResult.success
                ? lastResult.status === 'partially_extracted'
                  ? 'border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800/60'
                  : 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-800/60'
                : 'border-rose-300 bg-rose-50/70 dark:bg-rose-950/30 dark:border-rose-800/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
                {lastResult.success ? (
                  lastResult.status === 'partially_extracted' ? (
                    <AlertTriangle size={15} className="text-amber-600" />
                  ) : (
                    <CheckCircle2 size={15} className="text-emerald-600" />
                  )
                ) : (
                  <ShieldAlert size={15} className="text-rose-600" />
                )}
                <span>{lastResult.title || (lastResult.success ? 'Source Ingested' : 'Extraction Issue')}</span>
              </div>
              <SourceStatusBadge
                status={lastResult.status}
                extractionLevel={lastResult.extractionLevel}
                showCoverage
                compact
              />
            </div>

            <p className="text-[var(--text-secondary)] leading-relaxed">{lastResult.message}</p>

            {(lastResult.authors?.length || lastResult.doi || lastResult.chunksCount) && (
              <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)] pt-1">
                {lastResult.authors && lastResult.authors.length > 0 && (
                  <span>
                    <strong className="text-[var(--text-primary)]">Authors:</strong>{' '}
                    {lastResult.authors.slice(0, 4).join(', ')}
                    {lastResult.authors.length > 4 ? ` +${lastResult.authors.length - 4}` : ''}
                  </span>
                )}
                {lastResult.doi && (
                  <span>
                    <strong className="text-[var(--text-primary)]">DOI:</strong> {lastResult.doi}
                  </span>
                )}
                {typeof lastResult.chunksCount === 'number' && (
                  <span>
                    <strong className="text-[var(--text-primary)]">Indexed Passages:</strong> {lastResult.chunksCount}
                  </span>
                )}
              </div>
            )}

            {lastResult.suggestion && (
              <p className="text-[11px] font-medium text-[var(--text-primary)]">
                Recommended next step: {lastResult.suggestion}
              </p>
            )}

            {lastResult.success && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={onNavigateToChat}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--accent-primary)] text-white text-[11px] font-semibold"
                >
                  <span>Ask AI Chat Studio</span>
                  <ArrowRight size={12} />
                </button>
                <button
                  onClick={onNavigateToLibrary}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] text-[11px] font-semibold"
                >
                  <BookOpen size={12} />
                  <span>Inspect in Library</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
