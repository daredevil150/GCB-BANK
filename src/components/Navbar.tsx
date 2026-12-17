import React from 'react';
import { Menu, Search, Smartphone } from 'lucide-react';
import { GcbLogo } from './BrandAssets';

interface NavbarProps {
  onOpenSidebar: (initialExpandedId?: string) => void;
  onOpenSearch: () => void;
  onNavigate: (sectionId: string) => void;
  onOpenBankingLogin: () => void;
  isLoggedIn?: boolean;
}

export function Navbar({
  onOpenSidebar,
  onOpenSearch,
  onNavigate,
  onOpenBankingLogin,
  isLoggedIn = false,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line GCB Brand Mark */}
        <button
          type="button"
          onClick={() => onNavigate('hero')}
          className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316] rounded-md py-1"
          aria-label="GCB Bank PLC Home"
        >
          <GcbLogo variant="light" />
        </button>

        {/* Zone 2: 5 concise single-line text nav links (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-700"
        >
          <button
            type="button"
            onClick={() => onOpenSidebar('personal')}
            className="whitespace-nowrap shrink-0 py-1 hover:text-neutral-950 hover:underline underline-offset-4 decoration-[#F5B316] decoration-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316] rounded"
          >
            Personal
          </button>
          <button
            type="button"
            onClick={() => onOpenSidebar('business')}
            className="whitespace-nowrap shrink-0 py-1 hover:text-neutral-950 hover:underline underline-offset-4 decoration-[#F5B316] decoration-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316] rounded"
          >
            Business
          </button>
          <button
            type="button"
            onClick={() => onOpenSidebar('trades-payments')}
            className="whitespace-nowrap shrink-0 py-1 hover:text-neutral-950 hover:underline underline-offset-4 decoration-[#F5B316] decoration-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316] rounded"
          >
            Trades &amp; Payments
          </button>
          <button
            type="button"
            onClick={() => onNavigate('app-download')}
            className="whitespace-nowrap shrink-0 py-1 hover:text-neutral-950 hover:underline underline-offset-4 decoration-[#F5B316] decoration-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316] rounded"
          >
            G-Money
          </button>
          <button
            type="button"
            onClick={() => onNavigate('news')}
            className="whitespace-nowrap shrink-0 py-1 hover:text-neutral-950 hover:underline underline-offset-4 decoration-[#F5B316] decoration-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316] rounded"
          >
            News
          </button>
        </nav>

        {/* Zone 3: Single Primary Action on Desktop; Compact Login + Menu & Search on Mobile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBankingLogin}
            className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-neutral-950 bg-[#F5B316] hover:bg-[#E0A10B] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
          >
            <Smartphone className="w-4 h-4" aria-hidden="true" />
            <span>{isLoggedIn ? 'Banking Dashboard' : 'Banking Login'}</span>
          </button>

          {/* Compact mobile Banking Login / Dashboard action */}
          <button
            type="button"
            onClick={onOpenBankingLogin}
            className="md:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-xs font-bold text-neutral-950 bg-[#F5B316] hover:bg-[#E0A10B] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isLoggedIn ? 'Dashboard' : 'Login'}</span>
          </button>

          {/* Mobile Menu & Search triggers */}
          <button
            type="button"
            onClick={() => onOpenSidebar()}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316]"
            aria-label="Open GCB sidebar menu"
          >
            <Menu className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-neutral-800 hover:bg-neutral-100 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316]"
            aria-label="Search GCB Bank"
          >
            <Search className="w-6 h-6" />
          </button>
        </div>
      </div>
    </header>
  );
}
