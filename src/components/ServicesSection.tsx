import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Landmark,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { SERVICE_TILES } from '../data/gcbData';
import { ResilientImage } from './ResilientImage';
import moneyTransferImg from '../assets/images/tile_money_transfer_1797301843525.jpg';
import ebankingImg from '../assets/images/tile_ebanking_business_1797301843453.jpg';
import saveAtHomeImg from '../assets/images/tile_save_at_home_1797301844605.jpg';

interface ServicesSectionProps {
  onNavigate: (sectionId: string) => void;
}

const TILE_MEDIA: Record<string, { src: string; alt: string }> = {
  'money-transfer': {
    src: moneyTransferImg,
    alt: 'Ghanaian family receiving international money transfer alert on phone',
  },
  ebanking: {
    src: ebankingImg,
    alt: 'Ghanaian business owner managing corporate eBanking on laptop and smartphone',
  },
  'save-at-home': {
    src: saveAtHomeImg,
    alt: 'Ghanaian couple planning home savings goals on a balcony',
  },
};

const EBANKING_CHANNELS = [
  {
    id: 'personal-ib',
    title: 'Personal Internet Banking',
    subtitle: 'Everyday Self-Service Portal',
    description:
      'Review real-time account balances, download certified statements, schedule standing orders, pay ECG and Ghana Water bills, and initiate local GhIPSS or international SWIFT transfers.',
    highlights: [
      '24/7 balance, transaction history & e-statement downloads',
      'Intra-bank, ACH, GhIPSS Instant Pay & SWIFT transfers',
      'Chequebook requests, card limits & beneficiary management',
    ],
    channelNote: 'Official Portal: ib.gcb.com.gh · Protected by 2FA Token',
  },
  {
    id: 'corporate-ib',
    title: 'Corporate Internet Banking',
    subtitle: 'Multi-Signatory Business Suite',
    description:
      'Built for Ghanaian SMEs, institutions, and multinational corporates requiring maker-checker authorization workflows, bulk salary processing, and treasury visibility.',
    highlights: [
      'Configurable multi-level approval & signatory matrix',
      'Bulk payroll, supplier batch payments & tax schedules',
      'Real-time ERP reconciliation & liquidity sweeps',
    ],
    channelNote: 'Dedicated Corporate Desk · corporate@gcb.com.gh',
  },
  {
    id: 'epay-portal',
    title: 'GCB ePay & Customs Duty',
    subtitle: 'ICUMS & Institutional Collections',
    description:
      'Process Ghana Revenue Authority customs duties, port clearance fees, and statutory institutional payments quickly with instant digital receipt verification.',
    highlights: [
      'Direct ICUMS customs declaration settlement',
      'Instant payment confirmation across Tema & Takoradi ports',
      'Zero queue branch & online settlement options',
    ],
    channelNote: 'Available online & across 185+ GCB branches',
  },
];

export function ServicesSection({ onNavigate }: ServicesSectionProps) {
  const [activeChannelId, setActiveChannelId] = useState(EBANKING_CHANNELS[0].id);
  const activeChannel =
    EBANKING_CHANNELS.find((c) => c.id === activeChannelId) ?? EBANKING_CHANNELS[0];

  return (
    <section id="services" className="py-12 sm:py-16 bg-white border-b border-neutral-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Personal, Business &amp; Remittances
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 text-balance">
              Core Banking &amp; Digital Services
            </h2>
          </div>
          <p className="text-sm text-neutral-600 max-w-md">
            Designed around how Ghana banks—combining 185+ branches with instant mobile, USSD, and trade finance channels.
          </p>
        </div>

        {/* Service Tiles with People Photography */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {SERVICE_TILES.map((tile) => {
            const media = TILE_MEDIA[tile.id];
            return (
              <article
                key={tile.id}
                className="group bg-[#F4F4F4] hover:bg-[#ECECEC] border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
              >
                <div>
                  {media ? (
                    <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-200">
                      <ResilientImage
                        src={media.src}
                        alt={media.alt}
                        fallbackTitle={tile.title}
                        fallbackSubtitle={tile.category}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    /* Clean typographic & mobile card visual for slot 4 (GCB Mobile App) */
                    <div className="aspect-[4/3] w-full bg-[#1D1F22] p-5 flex flex-col justify-between text-white">
                      <div className="flex items-center justify-between text-xs text-neutral-300">
                        <span className="font-semibold text-[#F5B316]">GCB Mobile &amp; G-Money</span>
                        <span className="font-mono">*422#</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-[#F5B316] text-neutral-950 flex items-center justify-center shrink-0">
                          <Smartphone className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="font-display text-sm font-bold">Android &amp; iOS</p>
                          <p className="text-[11px] text-neutral-300">
                            Official Store Downloads
                          </p>
                        </div>
                      </div>
                      <p className="text-[11px] text-neutral-400">
                        Instant transfers · Biometric login · ECG Prepaid
                      </p>
                    </div>
                  )}

                  <div className="p-5">
                    <span className="text-xs font-medium text-neutral-500">
                      {tile.category}
                    </span>

                    <h3 className="mt-1.5 font-display text-xl font-bold text-neutral-950">
                      {tile.title}
                    </h3>
                    <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                      {tile.description}
                    </p>

                    <ul className="mt-4 pt-3 border-t border-neutral-200/80 space-y-1.5">
                      {tile.features.map((feat) => (
                        <li key={feat} className="text-xs text-neutral-700 font-medium">
                          {feat}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-5 pb-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(tile.targetSection)}
                    className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-neutral-950 group-hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316] rounded"
                  >
                    <span>{tile.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 text-neutral-700 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* eBanking & Internet Banking Interactive Guide */}
        <div
          id="ebanking"
          className="mt-12 rounded-xl border border-neutral-200 bg-neutral-50 overflow-hidden"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5 p-6 sm:p-8 bg-[#222222] text-white flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#F5B316]">
                  <span>Internet Banking</span>
                  <span aria-hidden="true">·</span>
                  <span>eBanking Suite</span>
                </div>
                <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-balance">
                  Bank Smart Across Every Digital Channel
                </h3>
                <p className="mt-3 text-sm text-neutral-300 leading-relaxed">
                  Explore our secure digital portals for individuals, corporate treasury teams, and customs ePay settlements. For mobile banking on the go, download the official GCB Mobile App.
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                {EBANKING_CHANNELS.map((channel) => {
                  const isActive = channel.id === activeChannel.id;
                  return (
                    <button
                      key={channel.id}
                      type="button"
                      onClick={() => setActiveChannelId(channel.id)}
                      className={`w-full text-left px-4 py-3 rounded-lg border text-sm font-semibold transition-colors flex items-center justify-between ${
                        isActive
                          ? 'bg-[#F5B316] text-neutral-950 border-[#F5B316]'
                          : 'bg-white/5 text-neutral-200 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <span>{channel.title}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 bg-white flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                  <span>{activeChannel.subtitle}</span>
                  <span className="inline-flex items-center gap-1.5 text-neutral-700 font-medium">
                    <ShieldCheck className="w-4 h-4 text-[#D97706]" />
                    Bank of Ghana Regulated
                  </span>
                </div>

                <h4 className="mt-3 font-display text-xl sm:text-2xl font-bold text-neutral-950">
                  {activeChannel.title}
                </h4>
                <p className="mt-2.5 text-sm sm:text-base text-neutral-600 leading-relaxed">
                  {activeChannel.description}
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {activeChannel.highlights.map((item, idx) => (
                    <div
                      key={item}
                      className="p-4 rounded-lg bg-neutral-50 border border-neutral-200"
                    >
                      <span className="font-mono text-xs font-semibold text-neutral-500">
                        0{idx + 1}.
                      </span>
                      <p className="mt-1.5 text-xs sm:text-sm font-medium text-neutral-900 leading-snug">
                        {item}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs font-mono text-neutral-600">
                  {activeChannel.channelNote}
                </span>
                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => onNavigate('app-download')}
                    className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Get Mobile App</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('branches')}
                    className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Visit a Branch</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Amber Club & GCB Capital Strip */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-6 rounded-xl border border-neutral-200 bg-white flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-neutral-500">
                Private Relationship Banking
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-neutral-950">
                Amber Club
              </h3>
              <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">
                Invitation-only priority banking, dedicated relationship advisors, and curated lifestyle privileges for valued GCB clients.
              </p>
            </div>
            <Wallet className="w-6 h-6 text-[#D97706] shrink-0 mt-1" />
          </div>

          <div className="p-6 rounded-xl border border-neutral-200 bg-white flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-neutral-500">
                Investment &amp; Treasury Subsidiary
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-neutral-950">
                GCB Capital
              </h3>
              <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">
                Capital raising, fixed-income securities, institutional portfolio advisory, and structured wealth solutions across West Africa.
              </p>
            </div>
            <Landmark className="w-6 h-6 text-[#D97706] shrink-0 mt-1" />
          </div>
        </div>

        {/* Institutional Footprint Strip */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 p-6 rounded-xl bg-[#F4F4F4] border border-neutral-200">
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-neutral-950 tabular-nums">
              1953
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              Year established in Accra, Ghana
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-neutral-950 tabular-nums">
              185+
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              Branches spanning all 16 regions
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-neutral-950 tabular-nums">
              340+
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              24/7 ATMs &amp; intelligent cash deposits
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-neutral-950 tabular-nums">
              *422#
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              Zero-data USSD &amp; G-Money access
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
