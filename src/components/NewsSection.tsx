import React, { useEffect, useState } from 'react';
import { ArrowRight, X, Calendar } from 'lucide-react';
import { NEWS_ITEMS, NewsArticle } from '../data/gcbData';
import { GcbLogo } from './BrandAssets';

export function NewsSection() {
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const featuredNotice = NEWS_ITEMS.find((n) => n.featured) ?? NEWS_ITEMS[0];
  const secondaryNews = NEWS_ITEMS.filter((n) => n.id !== featuredNotice.id);

  useEffect(() => {
    if (!selectedArticle) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedArticle(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedArticle]);

  return (
    <section
      id="news"
      className="scroll-mt-16 sm:scroll-mt-20 py-10 sm:py-16 bg-neutral-50 border-b border-neutral-200"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Announcements &amp; Public Notices
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 text-balance">
              News, Tariff Notices &amp; Reference Rates
            </h2>
          </div>
          <span className="text-xs font-medium text-neutral-500">
            Official GCB Bank PLC Updates · Ghana
          </span>
        </div>

        {/* Featured Customer Notice matching Screenshot 3 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <article className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between">
            {/* GCB Gold Notice Banner Header matching Screenshot 3 */}
            <div>
              <div className="relative bg-[#F5B316] px-5 py-5 sm:px-8 sm:py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden">
                <div className="relative z-10">
                  <span className="text-xs font-semibold text-neutral-900/80">
                    {featuredNotice.category} · {featuredNotice.date}
                  </span>
                  <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold text-neutral-950 max-w-md text-balance">
                    Revision of Fees for Selected Banking Services
                  </h3>
                </div>
                <div className="relative z-10 shrink-0 self-start sm:self-auto">
                  <GcbLogo variant="light" showSubtitle />
                </div>
              </div>

              <div className="p-5 sm:p-8">
                <p className="text-sm font-semibold text-neutral-900">
                  Dear Cherished Customer,
                </p>
                <p className="mt-2.5 text-sm text-neutral-700 leading-relaxed">
                  We wish to inform you of a revision to the charges for selected banking services, following adjustments to processing fees by the{' '}
                  <strong className="font-semibold text-neutral-950">
                    Ghana Interbank Payment and Settlement Systems (GhIPSS)
                  </strong>
                  .
                </p>

                <p className="mt-4 text-sm font-semibold text-neutral-950">
                  The revised charges are as follows:
                </p>

                {/* Tabular Fee Schedule matching Screenshot 3 */}
                {featuredNotice.feeTable && (
                  <div className="mt-3 overflow-x-auto border border-neutral-200 rounded-lg">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-neutral-100 text-neutral-700 border-b border-neutral-200">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Service</th>
                          <th className="py-2.5 px-3 font-semibold">Previous</th>
                          <th className="py-2.5 px-3 font-semibold">Revised Fee</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 tabular-nums">
                        {featuredNotice.feeTable.map((row) => (
                          <tr key={row.service} className="bg-white">
                            <td className="py-2.5 px-3 font-medium text-neutral-900">
                              {row.service}
                            </td>
                            <td className="py-2.5 px-3 text-neutral-500 font-mono">
                              {row.previousFee}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-neutral-950 font-mono">
                              {row.revisedFee}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <p className="mt-4 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Additionally, withdrawals made with cards issued by other banks at GCB ATMs will attract a charge of GH¢40, revised from GH¢8. A GhIPSS processing charge of GH¢0.30 will also apply to relevant transactions.
                </p>
              </div>
            </div>

            <div className="px-5 py-3 sm:px-8 sm:py-4 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between gap-4">
              <span className="text-xs text-neutral-500">
                October 2026 Tariff Update
              </span>
              <button
                type="button"
                onClick={() => setSelectedArticle(featuredNotice)}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-950 hover:underline underline-offset-4 decoration-[#F5B316] decoration-2"
              >
                <span>Read Full Notice</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          {/* Secondary News Stack */}
          <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
            {secondaryNews.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between hover:border-neutral-300 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" aria-hidden="true" />
                      {item.date}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-neutral-950 leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed line-clamp-2">
                    {item.excerpt}
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t border-neutral-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedArticle(item)}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-900 hover:text-neutral-700"
                  >
                    <span>Read More</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      {/* Article Detail Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedArticle.title}
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setSelectedArticle(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-xl bg-white rounded-xl border border-neutral-200 shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col">
            <div className="px-5 sm:px-6 py-4 bg-[#F5B316] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-neutral-900/80">
                  {selectedArticle.category} · {selectedArticle.date}
                </p>
                <h3 className="font-display text-base sm:text-lg font-bold text-neutral-950 truncate">
                  {selectedArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-black/10 hover:bg-black/20 flex items-center justify-center text-neutral-950 shrink-0"
                aria-label="Close notice"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm text-neutral-700 leading-relaxed">
              {selectedArticle.body.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}

              {selectedArticle.feeTable && (
                <div className="mt-4 overflow-x-auto border border-neutral-200 rounded-lg">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-neutral-100 text-neutral-700 border-b border-neutral-200">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Service</th>
                        <th className="py-2 px-3 font-semibold">Previous</th>
                        <th className="py-2 px-3 font-semibold">Revised</th>
                        <th className="py-2 px-3 font-semibold">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 tabular-nums">
                      {selectedArticle.feeTable.map((row) => (
                        <tr key={row.service}>
                          <td className="py-2 px-3 font-medium text-neutral-900">{row.service}</td>
                          <td className="py-2 px-3 font-mono text-neutral-500">{row.previousFee}</td>
                          <td className="py-2 px-3 font-mono font-semibold text-neutral-950">
                            {row.revisedFee}
                          </td>
                          <td className="py-2 px-3 text-neutral-600">{row.effectiveNote}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
