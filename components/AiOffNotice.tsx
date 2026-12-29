import React from 'react';
import { Icon } from './Icon';

/** Shown in place of an AI feature's button while AI features are switched off. */
export const AiOffNotice: React.FC<{ feature: string; children?: React.ReactNode }> = ({ feature, children }) => (
  <div role="note" className="w-full bg-ink-50 border-2 border-dashed border-ink-200 rounded-2xl px-5 py-4 space-y-3">
    <p className="text-sm font-bold text-ink-600 leading-relaxed">
      <span aria-hidden="true"><Icon name="lock" className="w-5 h-5" /></span>
      {feature} uses AI, which is switched off in this version. Your information stays on this device.
    </p>
    {children}
  </div>
);
