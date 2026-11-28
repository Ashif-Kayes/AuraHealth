import type { Metadata, Viewport } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';
import BottomNav from '@/components/BottomNav';

export const metadata: Metadata = {
  title: 'AuraHealth — Aesthetic Personal Health Intelligence & Telemedicine Suite',
  description:
    'Modern digital health platform bringing together vitals tracking, interactive body map, doctor discovery, WebRTC video consultation, e-prescriptions, routine reminders, and BMDC doctor verification.',
  keywords: ['telemedicine', 'health tracking', 'e-prescription', 'doctor appointment', 'AuraHealth', 'BMDC'],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#070b14',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#f8fafc] text-slate-900 dark:bg-slate-950 dark:text-slate-100 min-h-screen flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950 antialiased pb-16 md:pb-0 transition-colors duration-300">
        <Navbar />
        <main className="flex-1">{children}</main>
        <BottomNav />
      </body>
    </html>
  );
}
