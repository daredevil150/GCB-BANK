import React, { useEffect, useState } from 'react';
import { X, ChevronRight, ChevronDown, Smartphone, ArrowRight } from 'lucide-react';
import {
  MAIN_MENU_ITEMS,
  TOP_MENU_ITEMS,
  MainMenuItem,
  TopMenuItem,
} from '../data/gcbData';

interface SidebarDrawerProps {
  isOpen: boolean;
  initialExpandedId?: string;
  isLoggedIn?: boolean;
  onOpenBankingLogin?: () => void;
  onClose: () => void;
  onNavigate: (sectionId: string) => void;
  onSelectTopMenuItem: (item: TopMenuItem) => void;
}

export function SidebarDrawer({
  isOpen,
  initialExpandedId,
  isLoggedIn = false,
  onOpenBankingLogin,
  onClose,
  onNavigate,
  onSelectTopMenuItem,
}: SidebarDrawerProps) {
  const [expandedId, setExpandedId] = useState<string | null>(initialExpandedId ?? null);

  useEffect(() => {
    if (isOpen) {
      setExpandedId(initialExpandedId ?? null);
    }
  }, [isOpen, initialExpandedId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleMainClick = (item: MainMenuItem) => {
    if (item.subItems && item.subItems.length > 0) {
      setExpandedId((prev) => (prev === item.id ? null : item.id));
    } else {
      onNavigate(item.targetSection);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="GCB Navigation Sidebar"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel matching GCB Mobile Sidebar Screenshots */}
      <aside className="relative z-10 w-[300px] sm:w-[340px] max-w-[85vw] h-full bg-white shadow-2xl flex flex-col overflow-hidden">
        {/* SIDEBAR top strip */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 bg-white">
          <span className="text-xs font-semibold tracking-wider uppercase text-neutral-500">
            SIDEBAR
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-11 h-11 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316]"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Menu Content */}
        <div className="flex-1 overflow-y-auto divide-y divide-neutral-200">
          {/* MAIN MENU */}
          <div className="pb-2">
            <div className="px-5 pt-5 pb-3">
              <h2 className="font-display text-sm font-extrabold tracking-wide uppercase text-neutral-900">
                MAIN MENU
              </h2>
            </div>
            <ul className="divide-y divide-neutral-200 border-t border-b border-neutral-200">
              {MAIN_MENU_ITEMS.map((item) => {
                const hasSub = Boolean(item.subItems && item.subItems.length > 0);
                const isExpanded = expandedId === item.id;
                const isGoldBar = item.highlighted || isExpanded;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleMainClick(item)}
                      className={`w-full flex items-center justify-between px-5 py-3.5 text-left text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900 ${
                        isGoldBar
                          ? 'bg-[#F5B316] text-neutral-950 hover:bg-[#E0A10B]'
                          : 'bg-white text-neutral-800 hover:bg-neutral-50'
                      }`}
                    >
                      <span className="whitespace-nowrap truncate pr-2">{item.label}</span>
                      {hasSub &&
                        (isExpanded ? (
                          <ChevronDown className="w-4 h-4 shrink-0 text-neutral-900" />
                        ) : (
                          <ChevronRight className="w-4 h-4 shrink-0 text-neutral-700" />
                        ))}
                    </button>

                    {hasSub && isExpanded && item.subItems && (
                      <div className="bg-neutral-50 border-t border-neutral-200 divide-y divide-neutral-200">
                        {item.subItems.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onNavigate(sub.targetSection);
                              onClose();
                            }}
                            className="w-full px-6 py-3 text-left hover:bg-neutral-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F5B316]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-neutral-900">
                                {sub.label}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                            </div>
                            <p className="mt-0.5 text-xs text-neutral-600 line-clamp-2">
                              {sub.summary}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Direct Banking Login & App Download Callouts inside Drawer */}
          <div className="p-4 bg-neutral-50 space-y-2.5">
            {onOpenBankingLogin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBankingLogin();
                }}
                className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-3 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
              >
                <span className="flex items-center gap-2.5 text-left">
                  <Smartphone className="w-5 h-5 text-neutral-950 shrink-0" />
                  <span>
                    <span className="block text-sm font-bold">
                      {isLoggedIn ? 'Open Banking Dashboard' : 'Mobile Banking Login'}
                    </span>
                    <span className="block text-xs text-neutral-900/80">
                      Accounts, Transfers &amp; MoMo
                    </span>
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 text-neutral-950 shrink-0" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onNavigate('app-download');
                onClose();
              }}
              className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-3 bg-[#222222] text-white rounded-lg hover:bg-neutral-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316]"
            >
              <span className="flex items-center gap-2.5 text-left">
                <Smartphone className="w-5 h-5 text-[#F5B316] shrink-0" />
                <span>
                  <span className="block text-sm font-semibold">Download GCB Mobile App</span>
                  <span className="block text-xs text-neutral-300">Google Play &amp; App Store</span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#F5B316] shrink-0" />
            </button>
          </div>

          {/* TOP MENU */}
          <div className="pb-6">
            <div className="px-5 pt-5 pb-3">
              <h2 className="font-display text-sm font-extrabold tracking-wide uppercase text-neutral-900">
                TOP MENU
              </h2>
            </div>
            <ul className="divide-y divide-neutral-200 border-t border-b border-neutral-200">
              {TOP_MENU_ITEMS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTopMenuItem(item);
                      onClose();
                    }}
                    className="w-full px-5 py-3.5 text-left text-[15px] font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F5B316]"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
