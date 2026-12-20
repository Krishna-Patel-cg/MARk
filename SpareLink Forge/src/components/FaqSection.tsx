import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: 'How fast can a spare part reach my Nagpur factory?',
    a: 'Average dispatch ETA is 18–35 minutes across MIDC Hingna, MIHAN, and Butibori via verified EV couriers and express pickups.',
  },
  {
    q: 'Does search handle typos and shorthand codes?',
    a: 'Yes. Press Ctrl+K or open Smart Part Finder to type messy floor shorthand like "brng 6205", "omrn prox", or "VBLT-B52".',
  },
  {
    q: 'Can I inspect multiple photos before locking a part?',
    a: 'Yes. Click any product thumbnail to browse multiple inspection angles—caliper check, macro stamp, box & seal pouch, and port details.',
  },
  {
    q: 'How does the AI Messy-Data Normalizer work?',
    a: 'Click Scan Messy Sheet to turn raw Excel dumps, paper registers, or WhatsApp vendor lists into clean SKUs that appear immediately in search.',
  },
  {
    q: 'Where are my account and dispatches saved?',
    a: 'Everything persists locally in your browser storage—accounts use salted SHA-256 hashing, and you can reset demo data anytime.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <section
      id="faq"
      aria-label="Frequently Asked Questions"
      className="relative z-10 mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-6"
    >
      <div className="glass-surface rounded-3xl p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.8fr_1.4fr] lg:items-start">
          <div>
            <p className="font-mono text-xs text-[#FACC15]">FAQ</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#FFF7ED]">
              Quick Answers
            </h2>
            <p className="mt-2 text-sm text-[#BFAEA2] max-w-xs">
              Nagpur cluster dispatch, photo proof &amp; accounts.
            </p>
          </div>

          <div className="divide-y divide-[#FB923C]/14 border-y border-[#FB923C]/16">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm sm:text-[15px] font-semibold text-[#FFF7ED] hover:text-[#FB923C] transition-colors"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#FB923C] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-4 pr-8 text-sm text-[#C7B8AC] leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
