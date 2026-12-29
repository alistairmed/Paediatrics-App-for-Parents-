import React from 'react';
import { Icon } from './Icon';
import type { TrustedSource } from '../clinical/trustedSources';

interface Props {
  /** Trusted sources the answer names (from clinical/trustedSources.ts). */
  cited: TrustedSource[];
  /** Pages from Google Search grounding, shown as Google asks. */
  web?: { web?: { uri?: string; title?: string } }[];
}

const linkClass =
  'inline-flex items-center gap-2 min-h-[44px] text-xs font-bold text-ink-700 hover:text-terracotta-700 bg-ink-50 px-4 py-2 rounded-xl border border-ink-100 transition-colors';

/**
 * Shows where an AI answer comes from: the trusted sources it names, then any
 * web search results. If it names none, says so, so parents know to check.
 */
export const AnswerSources: React.FC<Props> = ({ cited, web = [] }) => {
  const webLinks = web.filter(s => typeof s.web?.uri === 'string' && s.web.uri.startsWith('https://'));
  return (
    <section aria-label="Where this answer comes from" className="pt-6 mt-8 border-t border-ink-100 space-y-4 relative z-10">
      <h4 className="text-xs font-black text-terracotta-700 uppercase tracking-widest flex items-center gap-2">
        <Icon name="book" className="w-4 h-4" /> Where this comes from
      </h4>
      {cited.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {cited.map(s => (
            <li key={s.id}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {s.name} <Icon name="external" className="w-4 h-4" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-600">
          This answer didn't name a trusted source. Check it with your GP or child health nurse.
        </p>
      )}
      {webLinks.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-ink-600">Also found in a web search</p>
          <ul className="flex flex-wrap gap-2">
            {webLinks.map((s, i) => (
              <li key={i}>
                <a href={s.web!.uri} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  {s.web!.title || 'Web page'} <Icon name="external" className="w-4 h-4" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-ink-600">General information only, written by AI. It is not medical advice.</p>
    </section>
  );
};
