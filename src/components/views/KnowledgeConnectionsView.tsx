'use client';

import React, { useMemo, useState } from 'react';
import {
  Network,
  Search,
  BookOpen,
  FileText,
  Sparkles,
  ArrowRight,
  Link2,
  Globe,
  Youtube,
  Mic,
} from 'lucide-react';
import { Notebook, Note, NoteSource, PrimaryNavSection } from '@/types';
import { SectionPageHeader } from '@/components/ui/SectionPageHeader';
import { SourceStatusBadge } from '@/components/ui/SourceStatusBadge';
import { retrieveGroundedContext } from '@/lib/search/retrieval';

interface KnowledgeConnectionsViewProps {
  notebooks: Notebook[];
  notes: Note[];
  onSelectNotebook: (id: string) => void;
  onSelectNote: (noteId: string) => void;
  onNavigate: (section: PrimaryNavSection) => void;
}

const CONCEPT_STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'their', 'there', 'these', 'those',
  'through', 'under', 'using', 'where', 'which', 'while', 'within', 'without', 'would',
  'could', 'should', 'between', 'because', 'before', 'being', 'other', 'section', 'article',
  'source', 'notes', 'notebook', 'study', 'summary', 'extracted', 'https', 'http', 'www',
]);

function extractKeyTerms(text: string): string[] {
  const counts = new Map<string, number>();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5 && !CONCEPT_STOP_WORDS.has(w) && !/^\d+$/.test(w));
  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([term]) => term);
}

export const KnowledgeConnectionsView: React.FC<KnowledgeConnectionsViewProps> = ({
  notebooks,
  notes,
  onSelectNotebook,
  onSelectNote,
  onNavigate,
}) => {
  const [crossQuery, setCrossQuery] = useState('');
  const [selectedConcept, setSelectedConcept] = useState<string | null>(null);

  const allSources = useMemo(() => {
    const list: (NoteSource & { notebookId: string; notebookTitle: string })[] = [];
    notebooks.forEach((nb) => {
      (nb.sources || []).forEach((s) => {
        list.push({ ...s, notebookId: nb.id, notebookTitle: nb.title });
      });
    });
    return list;
  }, [notebooks]);

  // Compute real shared concepts across sources and personal notes
  const { conceptMap, relatedPairs } = useMemo(() => {
    const termItems = new Map<string, { id: string; title: string; kind: 'source' | 'note'; notebookId?: string }[]>();

    const itemTerms: { id: string; title: string; kind: 'source' | 'note'; notebookId?: string; terms: Set<string> }[] = [];

    allSources.forEach((src) => {
      const terms = extractKeyTerms(`${src.title} ${(src.rawTranscript || '').slice(0, 3500)}`);
      const termSet = new Set(terms);
      itemTerms.push({ id: src.id, title: src.title, kind: 'source', notebookId: src.notebookId, terms: termSet });
      termSet.forEach((t) => {
        const list = termItems.get(t) || [];
        list.push({ id: src.id, title: src.title, kind: 'source', notebookId: src.notebookId });
        termItems.set(t, list);
      });
    });

    notes
      .filter((n) => n.noteKind === 'personal' || !n.sources?.length)
      .forEach((n) => {
        const terms = extractKeyTerms(`${n.title} ${(n.content || '').slice(0, 3500)}`);
        const termSet = new Set(terms);
        itemTerms.push({ id: n.id, title: n.title, kind: 'note', terms: termSet });
        termSet.forEach((t) => {
          const list = termItems.get(t) || [];
          list.push({ id: n.id, title: n.title, kind: 'note' });
          termItems.set(t, list);
        });
      });

    const sortedConcepts = Array.from(termItems.entries())
      .map(([concept, items]) => ({ concept, items }))
      .sort((a, b) => b.items.length - a.items.length)
      .slice(0, 14);

    // Pairwise shared-term links between distinct items
    const pairs: {
      from: { id: string; title: string; kind: 'source' | 'note'; notebookId?: string };
      to: { id: string; title: string; kind: 'source' | 'note'; notebookId?: string };
      shared: string[];
    }[] = [];

    for (let i = 0; i < itemTerms.length; i++) {
      for (let j = i + 1; j < itemTerms.length; j++) {
        const shared = Array.from(itemTerms[i].terms).filter((t) => itemTerms[j].terms.has(t));
        if (shared.length >= 1) {
          pairs.push({
            from: itemTerms[i],
            to: itemTerms[j],
            shared: shared.slice(0, 4),
          });
        }
      }
    }

    pairs.sort((a, b) => b.shared.length - a.shared.length);

    return { conceptMap: sortedConcepts, relatedPairs: pairs.slice(0, 8) };
  }, [allSources, notes]);

  // Cross-source grounded search results
  const searchResults = useMemo(() => {
    if (!crossQuery.trim()) return null;
    return retrieveGroundedContext(crossQuery.trim(), notes, undefined, { topK: 6 });
  }, [crossQuery, notes]);

  // Graph layout nodes (deterministic radial placement around workspace hub)
  const graphNodes = useMemo(() => {
    const nodes: {
      id: string;
      label: string;
      kind: 'hub' | 'source' | 'concept';
      x: number;
      y: number;
    }[] = [{ id: 'hub', label: 'Knowledge Graph', kind: 'hub', x: 320, y: 155 }];

    const displaySources = allSources.slice(0, 5);
    displaySources.forEach((src, i) => {
      const angle = (Math.PI * 2 * i) / Math.max(1, displaySources.length) - Math.PI / 2;
      nodes.push({
        id: src.id,
        label: src.title.length > 22 ? `${src.title.slice(0, 22)}…` : src.title,
        kind: 'source',
        x: 320 + Math.cos(angle) * 185,
        y: 155 + Math.sin(angle) * 105,
      });
    });

    const displayConcepts = conceptMap.slice(0, 6);
    displayConcepts.forEach((c, i) => {
      const angle = (Math.PI * 2 * i) / Math.max(1, displayConcepts.length) + 0.4;
      nodes.push({
        id: `c-${c.concept}`,
        label: c.concept,
        kind: 'concept',
        x: 320 + Math.cos(angle) * 95,
        y: 155 + Math.sin(angle) * 60,
      });
    });

    return nodes;
  }, [allSources, conceptMap]);

  const activeConceptObj = conceptMap.find((c) => c.concept === selectedConcept);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <SectionPageHeader
        icon={<Network size={18} />}
        title="Knowledge Connections"
        description="Discover related sources and personal notes, search across your entire workspace, and explore shared concepts."
        badge={`${allSources.length} sources · ${conceptMap.length} concepts`}
      />

      {/* 1. Cross-Source Search */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={crossQuery}
            onChange={(e) => setCrossQuery(e.target.value)}
            placeholder="Cross-source search across all ingested articles, PDFs, YouTube transcripts, and notes..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        {searchResults && (
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
              Found {searchResults.matchedChunks.length} grounded passage(s) across {searchResults.activeSourceCount} source(s)
            </div>
            {searchResults.matchedChunks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {searchResults.matchedChunks.map((m) => (
                  <div
                    key={m.chunk.id}
                    className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--accent-primary)] truncate">
                        {m.citation.formattedReference}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] shrink-0 capitalize">
                        {m.chunk.sourceType}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                      {m.chunk.text}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                No verified passages matched &ldquo;{crossQuery}&rdquo; across your indexed sources.
              </p>
            )}
          </div>
        )}
      </div>

      {/* 2. Knowledge Graph & Connected Concepts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Interactive Knowledge Graph */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Workspace Knowledge Graph
            </h3>
            <div className="flex items-center gap-3 text-[10px] text-[var(--text-muted)]">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)]" /> Sources
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Shared Concepts
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]/40">
            <svg viewBox="0 0 640 310" className="w-full h-64 sm:h-72">
              {/* Edges from Hub to Concepts & Sources */}
              {graphNodes
                .filter((n) => n.kind !== 'hub')
                .map((n) => (
                  <line
                    key={`edge-${n.id}`}
                    x1={320}
                    y1={155}
                    x2={n.x}
                    y2={n.y}
                    stroke="currentColor"
                    className="text-[var(--border-medium)]"
                    strokeWidth={n.kind === 'concept' ? 1.5 : 1}
                    strokeDasharray={n.kind === 'source' ? '4 3' : undefined}
                  />
                ))}

              {/* Nodes */}
              {graphNodes.map((n) => {
                const isSelected = selectedConcept && n.id === `c-${selectedConcept}`;
                const fill =
                  n.kind === 'hub'
                    ? '#4f46e5'
                    : n.kind === 'source'
                      ? '#2563eb'
                      : isSelected
                        ? '#059669'
                        : '#10b981';

                return (
                  <g
                    key={n.id}
                    className={n.kind === 'concept' ? 'cursor-pointer' : undefined}
                    onClick={() => {
                      if (n.kind === 'concept') {
                        setSelectedConcept(n.label);
                      }
                    }}
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={n.kind === 'hub' ? 22 : n.kind === 'source' ? 12 : 9}
                      fill={fill}
                      opacity={0.9}
                    />
                    <text
                      x={n.x}
                      y={n.y + (n.kind === 'hub' ? 35 : 23)}
                      textAnchor="middle"
                      className="fill-[var(--text-primary)] text-[10px] font-medium"
                    >
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Connected Concepts Index */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Connected Concepts
            </h3>
            {selectedConcept && (
              <button
                onClick={() => setSelectedConcept(null)}
                className="text-[11px] text-[var(--accent-primary)] hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          {conceptMap.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {conceptMap.map((c) => (
                <button
                  key={c.concept}
                  onClick={() => setSelectedConcept(c.concept === selectedConcept ? null : c.concept)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                    selectedConcept === c.concept
                      ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]'
                  }`}
                >
                  {c.concept} <span className="opacity-70">({c.items.length})</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Capture sources or write notes to automatically extract connected domain concepts.
            </p>
          )}

          {activeConceptObj && (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                Items referencing &ldquo;{activeConceptObj.concept}&rdquo;
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {activeConceptObj.items.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    onClick={() => {
                      if (item.kind === 'note') {
                        onSelectNote(item.id);
                        onNavigate('notepad');
                      } else if (item.notebookId) {
                        onSelectNotebook(item.notebookId);
                        onNavigate('library');
                      }
                    }}
                    className="w-full text-left p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)] text-[11px] flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-[var(--text-primary)]">{item.title}</span>
                    <span className="text-[10px] text-[var(--text-muted)] uppercase shrink-0">{item.kind}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Related Sources & Notes */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2">
          <Link2 size={15} className="text-[var(--accent-primary)]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Related Sources &amp; Notes
          </h3>
        </div>

        {relatedPairs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {relatedPairs.map((pair, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-2"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span className="truncate flex-1">{pair.from.title}</span>
                  <ArrowRight size={13} className="text-[var(--text-muted)] shrink-0" />
                  <span className="truncate flex-1 text-right">{pair.to.title}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {pair.shared.map((term) => (
                    <span
                      key={term}
                      className="px-2 py-0.5 rounded text-[10px] font-medium bg-[var(--accent-primary-light)] text-[var(--accent-primary)]"
                    >
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-[var(--text-muted)] py-4">
            Add multiple sources or personal notes on related topics to surface automatic cross-document connections.
          </div>
        )}
      </div>
    </div>
  );
};
