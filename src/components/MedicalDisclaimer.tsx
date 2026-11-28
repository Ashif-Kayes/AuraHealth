'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function MedicalDisclaimer() {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200/90 flex items-start gap-3 backdrop-blur-md mb-6 shadow-sm">
      <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold text-amber-300">Important Medical Disclaimer (NFR-17)</p>
        <p className="mt-0.5 text-amber-200/80 leading-relaxed">
          The interactive body map, symptom guidance, and vitals trend analyses are for educational and preliminary guidance only. They do not constitute a confirmed clinical diagnosis or emergency medical care. If you are experiencing severe symptoms or a medical emergency, please visit the nearest hospital or contact emergency services immediately.
        </p>
      </div>
    </div>
  );
}
