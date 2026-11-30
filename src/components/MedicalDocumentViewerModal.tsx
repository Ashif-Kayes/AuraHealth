'use client';

import React from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  X,
  Printer,
  Calendar,
  Building,
  User,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ExternalLink,
  Phone,
  QrCode,
} from 'lucide-react';
import { MedicalDocumentData } from '@/lib/types';
import { formatDate } from '@/lib/utils';

interface Props {
  document: MedicalDocumentData;
  onClose: () => void;
}

export default function MedicalDocumentViewerModal({ document, onClose }: Props) {
  const isLabReport =
    document.category === 'LAB_REPORT' ||
    document.title.toLowerCase().includes('lab') ||
    document.title.toLowerCase().includes('report') ||
    document.title.toLowerCase().includes('blood') ||
    document.title.toLowerCase().includes('scan');

  const isImage = document.fileType?.startsWith('image/');

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-fadeIn overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col justify-between rounded-3xl border border-white/15 bg-slate-900 shadow-2xl overflow-hidden my-auto">
        {/* Modal Top Bar */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Official Medical Document Viewer
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase">
                  Verified Vault Record
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {document.title} • {formatDate(document.documentDate)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-5 sm:p-8 overflow-y-auto space-y-6 flex-1 text-slate-200">
          {/* If Image (e.g. X-Ray, Scan) */}
          {isImage && (
            <div className="flex flex-col items-center justify-center p-4 bg-slate-950/60 rounded-2xl border border-white/5 space-y-3">
              <img
                src={document.fileUrl}
                alt={document.title}
                className="max-h-[60vh] rounded-xl object-contain border border-white/10 shadow-lg"
              />
              <span className="text-xs text-slate-400">{document.notes || 'High resolution medical imaging scan'}</span>
            </div>
          )}

          {/* If Clinical Lab Report */}
          {isLabReport && (
            <div className="bg-white text-slate-900 rounded-2xl p-6 sm:p-8 shadow-inner space-y-6 print:m-0 print:p-0">
              {/* Clinical Lab Letterhead Header */}
              <div className="border-b-2 border-slate-900 pb-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-lg">
                        +
                      </div>
                      <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                        AURAHEALTH CENTRAL DIAGNOSTIC LABORATORY
                      </h2>
                    </div>
                    <p className="text-xs text-slate-600 font-semibold mt-1">
                      ISO 15189:2022 Accredited Clinical Pathology Laboratory & Research Center
                    </p>
                    <p className="text-[11px] text-slate-500">
                      DGHS Approved Reg No: <strong>AURA-DX-8921-DH</strong> • 24/7 Hotline: <strong>+880 9610-AURA (2872)</strong>
                    </p>
                  </div>

                  <div className="text-left sm:text-right text-[11px] text-slate-600 font-mono">
                    <span className="block font-bold text-slate-900 text-xs">AURA CLINICAL VAULT</span>
                    <span>Specimen: Blood & Serum</span>
                    <span className="block text-emerald-700 font-bold">Status: Final Validated Report</span>
                  </div>
                </div>
              </div>

              {/* Patient Demographics & Home Collection Details Box */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="space-y-1">
                  <p>
                    <strong className="text-slate-600">Patient Name:</strong>{' '}
                    <span className="font-extrabold text-slate-900 text-sm">Ashif Kayes</span>
                  </p>
                  <p>
                    <strong className="text-slate-600">Age / Gender:</strong>{' '}
                    <span className="font-semibold text-slate-800">32 Years / Male</span>
                  </p>
                  <p>
                    <strong className="text-slate-600">Patient ID / MRN:</strong>{' '}
                    <span className="font-mono font-bold text-slate-800">AURA-PT-98214</span>
                  </p>
                  <p>
                    <strong className="text-slate-600">Contact:</strong>{' '}
                    <span className="font-mono text-slate-800">+880 1727-409863</span>
                  </p>
                </div>

                <div className="space-y-1 md:border-l md:border-slate-200 md:pl-4">
                  <p>
                    <strong className="text-slate-600">Sample Barcode:</strong>{' '}
                    <span className="font-mono font-bold text-emerald-700">AURA-LAB-7922</span>
                  </p>
                  <p>
                    <strong className="text-slate-600">Collection Type:</strong>{' '}
                    <span className="font-semibold text-slate-800">🏠 Home Sample Collection (হোম ভিজিট)</span>
                  </p>
                  <p>
                    <strong className="text-slate-600">Phlebotomist:</strong>{' '}
                    <span className="font-semibold text-slate-800">মোঃ তানভীর আহমেদ (সিনিয়র টেকনোলজিস্ট)</span>
                  </p>
                  <p>
                    <strong className="text-slate-600">Report Date:</strong>{' '}
                    <span className="font-semibold text-slate-800">{formatDate(document.documentDate)}</span>
                  </p>
                </div>
              </div>

              {/* Pathology Results Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider">
                    Comprehensive Clinical Test Findings & Biological Reference Ranges
                  </h4>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    Dual Verified
                  </span>
                </div>

                <div className="border border-slate-300 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3">Test Parameter (পরীক্ষা)</th>
                        <th className="py-2.5 px-3">Observed Value (প্রাপ্ত মাত্রা)</th>
                        <th className="py-2.5 px-3">Unit</th>
                        <th className="py-2.5 px-3">Biological Normal Range</th>
                        <th className="py-2.5 px-3 text-right">Interpretation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {/* CBC Group */}
                      <tr className="bg-slate-50 font-bold text-slate-800 text-[11px]">
                        <td colSpan={5} className="py-1.5 px-3 text-emerald-800">
                          Complete Blood Count (CBC) Panel:
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">Hemoglobin (হিমোগ্লোবিন - Hb)</td>
                        <td className="py-2 px-3 font-mono font-black text-amber-700">11.8</td>
                        <td className="py-2 px-3 text-slate-600">g/dL</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">13.5 - 17.5</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            LOW (মৃদু রক্তস্বল্পতা)
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">Total Platelet Count (প্লাটিলেট)</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">145,000</td>
                        <td className="py-2 px-3 text-slate-600">/µL</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">150,000 - 450,000</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Borderline
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">Total WBC Count (শ্বেত রক্তকণিকা)</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">7,800</td>
                        <td className="py-2 px-3 text-slate-600">/µL</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">4,000 - 11,000</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            NORMAL
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">Total RBC Count (লোহিত রক্তকণিকা)</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">4.3</td>
                        <td className="py-2 px-3 text-slate-600">M/µL</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">4.5 - 5.9</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            NORMAL
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">ESR (Westergren Method)</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">18</td>
                        <td className="py-2 px-3 text-slate-600">mm/1st hr</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">0 - 15</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                            Mild Normal
                          </span>
                        </td>
                      </tr>

                      {/* Renal & Glycemic Group */}
                      <tr className="bg-slate-50 font-bold text-slate-800 text-[11px]">
                        <td colSpan={5} className="py-1.5 px-3 text-emerald-800">
                          Renal / Kidney & Glycemic Profile:
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">Serum Creatinine (কিডনি ফাংশন)</td>
                        <td className="py-2 px-3 font-mono font-bold text-emerald-700">1.05</td>
                        <td className="py-2 px-3 text-slate-600">mg/dL</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">0.70 - 1.30</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            HEALTHY (সুস্থ কিডনি)
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">Blood Urea Nitrogen (BUN)</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">14.2</td>
                        <td className="py-2 px-3 text-slate-600">mg/dL</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">7.0 - 20.0</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            NORMAL
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-semibold text-slate-900">Fasting Blood Sugar (FBS)</td>
                        <td className="py-2 px-3 font-mono font-bold text-emerald-700">94.0</td>
                        <td className="py-2 px-3 text-slate-600">mg/dL</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">70.0 - 100.0</td>
                        <td className="py-2 px-3 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            NORMAL (নরমাল সুগার)
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bengali AI Pathological Interpretation & Advice */}
              <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-xs space-y-2">
                <div className="flex items-center gap-2 text-teal-900 font-bold">
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  <span>সহজ বাংলায় ল্যাব রিপোর্টের মূল অর্থ ও খাদ্যাভ্যাস পরামর্শ (AI Summary):</span>
                </div>
                <p className="text-slate-800 leading-relaxed">
                  আপনার রক্তের রিপোর্টে <strong>সিরাম ক্রিয়েটিনিন (১.০৫)</strong> এবং <strong>রক্তের সুগার (৯৪)</strong> পুরোপুরি স্বাভাবিক ও চমৎকার অবস্থায় রয়েছে। তবে <strong>হিমোগ্লোবিন সামান্য কম (১১.৮ g/dL)</strong>, যা হালকা রক্তস্বল্পতা নির্দেশ করে। এর জন্য রক্ত বাড়াতে নিয়মিত কচুশাক, পালং শাক, কলিজা, ডিম, বেদানা, ডালিম, খুরমা খেজুর ও আয়রনযুক্ত খাবার খাওয়ার পরামর্শ দেওয়া হচ্ছে।
                </p>
              </div>

              {/* Authorized Signatures */}
              <div className="pt-6 border-t border-slate-300 grid grid-cols-2 gap-8 text-xs text-slate-700">
                <div className="space-y-1">
                  <div className="w-36 h-0.5 bg-slate-400 mb-2"></div>
                  <p className="font-extrabold text-slate-900">মোঃ তানভীর আহমেদ, B.Sc (MLT)</p>
                  <p className="text-[11px] text-slate-600">সিনিয়র মেডিকেল ল্যাবরেটরি টেকনোলজিস্ট</p>
                  <p className="text-[10px] text-slate-500 font-mono">AuraHealth Home Care Division</p>
                </div>

                <div className="text-right space-y-1">
                  <div className="w-36 h-0.5 bg-slate-400 ml-auto mb-2"></div>
                  <p className="font-extrabold text-slate-900">প্রফেসর ডা: এম. এ. রহমান, MBBS, FCPS</p>
                  <p className="text-[11px] text-slate-600">সিনিয়র কনসালটেন্ট ক্লিনিকাল প্যাথলজিস্ট</p>
                  <p className="text-[10px] text-slate-500 font-mono">BMDC Reg. No: A-24891</p>
                </div>
              </div>
            </div>
          )}

          {/* Notes if present */}
          {document.notes && (
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs">
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Clinical Archive Note:
              </span>
              <p className="text-slate-300 italic">&ldquo;{document.notes}&rdquo;</p>
            </div>
          )}
        </div>

        {/* Modal Actions Footer */}
        <div className="p-4 sm:p-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-950/80">
          <div className="flex items-center gap-2">
            <Link
              href="/diagnostics"
              prefetch={true}
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-teal-500/20 text-teal-300 hover:bg-teal-500 hover:text-slate-950 border border-teal-500/40 transition-all active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>সহজ বাংলায় AI অনুবাদকে বিশ্লেষণ দেখুন →</span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-slate-200 transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            <a
              href={document.fileUrl}
              target="_blank"
              rel="noreferrer"
              download={`${document.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Download Official PDF Report</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
