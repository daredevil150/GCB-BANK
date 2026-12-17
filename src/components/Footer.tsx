import React from 'react';
import { ExternalLink } from 'lucide-react';
import { GcbLogo } from './BrandAssets';
import { MOBILE_APPS } from '../data/gcbData';
import { sanitizeDownloadHref } from './AppDownloadSection';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
  onOpenSidebar: (initialExpandedId?: string) => void;
  googlePlayUrl?: string;
  appStoreUrl?: string;
}

export function Footer({
  onNavigate,
  onOpenSidebar,
  googlePlayUrl,
  appStoreUrl,
}: FooterProps) {
  const gcbMobile = MOBILE_APPS[0];
  const resolvedPlayUrl = sanitizeDownloadHref(googlePlayUrl, gcbMobile.googlePlayUrl);
  const resolvedIosUrl = sanitizeDownloadHref(appStoreUrl, gcbMobile.appStoreUrl);

  return (
    <footer className="bg-[#1B1D20] text-neutral-300">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-neutral-800">
          <div className="md:col-span-4 space-y-3">
            <GcbLogo variant="dark" showSubtitle />
            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed max-w-xs">
              Head Office: Thorpe Road, High Street, Accra, Ghana.
              <br />
              Business Hours: Mon – Fri, 8:30 am – 4:00 pm.
              <br />
              Toll-Free: 0800 422 422 · SWIFT: GHCBGHAC
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              Main Menu
            </h3>
            <ul className="mt-3 space-y-2 text-xs sm:text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenSidebar('personal')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  Personal Banking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenSidebar('business')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  Business Banking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenSidebar('trades-payments')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  Trades &amp; Payments
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('ebanking')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  Internet Banking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('news')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  News &amp; Fee Notices
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              Quick Links
            </h3>
            <ul className="mt-3 space-y-2 text-xs sm:text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('branches')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  Branch Contacts &amp; ATMs
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('fx-rates')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  FX &amp; Reference Rates
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('downloads')}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  Downloads &amp; Tariffs
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenSidebar()}
                  className="hover:text-[#F5B316] transition-colors"
                >
                  Link Your Ghana Card
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              App Download Links
            </h3>
            <p className="mt-3 text-xs text-neutral-400">
              Get the official GCB Mobile App directly from your device store:
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <a
                href={resolvedPlayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white transition-colors"
              >
                <span>
                  {resolvedPlayUrl === gcbMobile.googlePlayUrl
                    ? 'Download on Google Play'
                    : 'Download Android App'}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[#F5B316] shrink-0" />
              </a>
              <a
                href={resolvedIosUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white transition-colors"
              >
                <span>
                  {resolvedIosUrl === gcbMobile.appStoreUrl
                    ? 'Download on Apple App Store'
                    : 'Download iOS App'}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[#F5B316] shrink-0" />
              </a>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-neutral-400">
          <p>
            &copy; {new Date().getFullYear()} GCB Bank PLC · Licensed &amp; Regulated by the Bank of Ghana.
          </p>
          <p>
            Official Domain Reference: www.gcb.com.gh · Electronic Banking Terms &amp; Whistleblower Policy
          </p>
        </div>
      </div>
    </footer>
  );
}
