'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function MedicalDisclaimer() {
  return (
    <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200/90 flex items-center gap-2.5 mb-4">
      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
      <span>Preliminary guidance only — not a medical diagnosis. In an emergency, seek immediate care.</span>
    </div>
  );
}
