import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import {
  BRANCH_DIRECTORY,
  DOWNLOAD_DOCUMENTS,
  MAIN_MENU_ITEMS,
  NEWS_ITEMS,
  SERVICE_TILES,
  TOP_MENU_ITEMS,
} from '../data/gcbData';

interface SearchResult {
  id: string;
  title: string;
  category: string;
  description: string;
  targetSection: string;
}

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (sectionId: string) => void;
}

export function SearchModal({ isOpen, onClose, onNavigate }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const allEntries = useMemo<SearchResult[]>(() => {
    const items: SearchResult[] = [
      {
        id: 'app-download-entry',
        title: 'Download GCB Mobile App & G-Money App',
        category: 'Mobile Banking · Android & iOS',
        description: 'Official Google Play and Apple App Store links, plus USSD *422#.',
        targetSection: 'app-download',
      },
    ];

    for (const tile of SERVICE_TILES) {
      items.push({
        id: `tile-${tile.id}`,
        title: tile.title,
        category: tile.category,
        description: tile.description,
        targetSection: tile.targetSection,
      });
    }

    for (const main of MAIN_MENU_ITEMS) {
      if (main.subItems) {
        for (const sub of main.subItems) {
          items.push({
            id: `sub-${sub.id}`,
            title: sub.label,
            category: main.label,
            description: sub.summary,
            targetSection: sub.targetSection,
          });
        }
      }
    }

    for (const top of TOP_MENU_ITEMS) {
      items.push({
        id: `top-${top.id}`,
        title: top.label,
        category: 'Top Menu',
        description: top.summary,
        targetSection: top.targetSection,
      });
    }

    for (const news of NEWS_ITEMS) {
      items.push({
        id: `news-${news.id}`,
        title: news.title,
        category: news.category,
        description: news.excerpt,
        targetSection: 'news',
      });
    }

    for (const branch of BRANCH_DIRECTORY) {
      items.push({
        id: `branch-${branch.id}`,
        title: branch.name,
        category: `Branch & ATM · ${branch.region}`,
        description: `${branch.address} · ${branch.atmNote}`,
        targetSection: 'branches',
      });
    }

    for (const doc of DOWNLOAD_DOCUMENTS) {
      items.push({
        id: `doc-${doc.id}`,
        title: doc.title,
        category: `Downloads · ${doc.category}`,
        description: doc.summary,
        targetSection: 'downloads',
      });
    }

    return items;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allEntries.slice(0, 7);
    return allEntries.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
    );
  }, [allEntries, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search GCB Bank website"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl bg-white rounded-xl border border-neutral-200 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-neutral-200">
          <Search className="w-5 h-5 text-neutral-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search GCB accounts, app download, fees, branches, Ghana Card..."
            className="w-full text-sm sm:text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-md transition-colors"
            aria-label="Close search"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-neutral-100">
          {filtered.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-neutral-900">
                No matching GCB services found
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Try searching for &ldquo;app&rdquo;, &ldquo;fees&rdquo;, &ldquo;G-Money&rdquo;, &ldquo;Accra&rdquo;, or &ldquo;Ghana Card&rdquo;.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.targetSection);
                  onClose();
                }}
                className="w-full px-5 py-3.5 text-left hover:bg-neutral-50 transition-colors flex items-center justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F5B316]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-500">{item.category}</p>
                  <p className="text-sm font-semibold text-neutral-900 truncate mt-0.5">
                    {item.title}
                  </p>
                  <p className="text-xs text-neutral-600 line-clamp-1 mt-0.5">
                    {item.description}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
