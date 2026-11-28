'use client';

import React from 'react';
import PillBox from '@/components/PillBox';
import BackButton from '@/components/BackButton';

export default function RoutinePage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>
      <PillBox />
    </div>
  );
}
