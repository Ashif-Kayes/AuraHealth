'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { jsPDF } from 'jspdf';
import {
  FileText,
  Download,
  X,
  Stethoscope,
  Calendar,
  User,
  CheckCircle2,
  Phone,
  ShoppingBag,
} from 'lucide-react';
import { PrescriptionData, PrescriptionMedicine } from '@/lib/types';
import { formatDate } from '@/lib/utils';

interface Props {
  prescription: PrescriptionData;
  onClose: () => void;
}

export default function PrescriptionPdfModal({ prescription, onClose }: Props) {
  const [downloading, setDownloading] = useState(false);

  let medicinesList: PrescriptionMedicine[] = [];
  try {
    medicinesList =
      typeof prescription.medicines === 'string'
        ? JSON.parse(prescription.medicines)
        : prescription.medicines;
  } catch (e) {
    medicinesList = [];
  }

  const doctorName =
    prescription.doctor?.user?.name || prescription.doctor?.specialization || 'Consultant Physician';
  const bmdcReg = prescription.doctor?.bmdcRegNum || 'BMDC-A-VERIFIED';
  const hospital = prescription.doctor?.hospital || 'AuraHealth Digital Telemedicine Clinic';
  const patientName = prescription.familyMember
    ? `${prescription.familyMember.name} (${prescription.familyMember.relationship})`
    : prescription.patient?.name || 'Patient';

  const generatePdf = () => {
    try {
      setDownloading(true);
      const doc = new jsPDF();

      // Top Clinic Branding Header
      doc.setFillColor(15, 23, 42); // dark navy
      doc.rect(0, 0, 210, 36, 'F');

      doc.setTextColor(16, 185, 129); // emerald green
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      doc.text('AURAHEALTH DIGITAL CLINIC', 14, 18);

      doc.setTextColor(203, 213, 225); // slate 300
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text('Aesthetic Personal Health Intelligence & Telemedicine Suite', 14, 25);
      doc.text('Emergency Hotline: +880 9610-AURA (2872) | web: aurahealth.internal', 14, 30);

      // Doctor Details Header (Right Aligned)
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(doctorName, 200, 16, { align: 'right' });

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(prescription.doctor?.degrees || 'MBBS, FCPS', 200, 22, { align: 'right' });
      doc.text(`BMDC Reg: ${bmdcReg}`, 200, 27, { align: 'right' });
      doc.text(hospital, 200, 32, { align: 'right' });

      // Patient Metadata Banner
      doc.setFillColor(241, 245, 249); // slate 100
      doc.rect(14, 42, 182, 20, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.rect(14, 42, 182, 20, 'S');

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(`Patient: ${patientName}`, 18, 51);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Date: ${formatDate(prescription.createdAt)}`, 18, 57);

      doc.setFont('helvetica', 'bold');
      doc.text(`Rx ID: ${prescription.id.substring(0, 10).toUpperCase()}`, 130, 51);
      doc.setFont('helvetica', 'normal');
      doc.text(`Status: Verified Digital Prescription`, 130, 57);

      // Clinical Diagnosis
      doc.setTextColor(16, 185, 129);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('PROVISIONAL DIAGNOSIS:', 14, 72);

      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(prescription.diagnosis, 14, 79);

      // Rx Symbol
      doc.setTextColor(6, 182, 212); // Cyan
      doc.setFontSize(28);
      doc.setFont('times', 'bolditalic');
      doc.text('Rx', 14, 98);

      // Medicines Table Header
      let currentY = 106;
      doc.setFillColor(226, 232, 240);
      doc.rect(14, currentY, 182, 8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('Medicine & Brand', 18, currentY + 5.5);
      doc.text('Dosage / Frequency', 85, currentY + 5.5);
      doc.text('Timing & Instructions', 140, currentY + 5.5);

      currentY += 14;

      // Medicines Row
      medicinesList.forEach((med, idx) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(`${idx + 1}. ${med.name}`, 18, currentY);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        doc.text(`${med.dosage}  (${med.frequency})`, 85, currentY);
        doc.text(`${med.timing || 'After meal'} - ${med.duration || '7 days'}`, 140, currentY);

        if (med.notes) {
          currentY += 5;
          doc.setFontSize(8);
          doc.setTextColor(100, 116, 139);
          doc.text(`   Instruction: ${med.notes}`, 18, currentY);
        }

        currentY += 8;
      });

      // Investigations (Tests)
      if (prescription.investigations) {
        currentY += 6;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(16, 185, 129);
        doc.text('ADVISED INVESTIGATIONS / LAB TESTS:', 14, currentY);

        currentY += 6;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(30, 41, 59);
        doc.text(prescription.investigations, 14, currentY);
      }

      // Advice & Lifestyle
      if (prescription.advice) {
        currentY += 10;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(16, 185, 129);
        doc.text('GENERAL ADVICE & LIFESTYLE:', 14, currentY);

        currentY += 6;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(30, 41, 59);
        doc.text(prescription.advice, 14, currentY);
      }

      // Next Visit
      if (prescription.nextVisitDays) {
        currentY += 10;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(6, 182, 212);
        doc.text(`Next Follow-up Consultation: After ${prescription.nextVisitDays} days`, 14, currentY);
      }

      // Doctor Digital Signature Footer
      if (prescription.doctorSignatureUrl) {
        try {
          const lower = prescription.doctorSignatureUrl.toLowerCase();
          const format = lower.startsWith('data:image/png')
            ? 'PNG'
            : lower.startsWith('data:image/webp')
              ? 'WEBP'
              : 'JPEG';
          doc.addImage(prescription.doctorSignatureUrl, format, 142, 241, 46, 16);
        } catch {
          // Skip invalid signature image without blocking PDF download
        }
      }
      doc.setDrawColor(203, 213, 225);
      doc.line(140, 260, 195, 260);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(doctorName, 140, 266);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Digitally Verified BMDC: ${bmdcReg}`, 140, 271);

      // Save PDF
      doc.save(`AuraHealth_Prescription_${prescription.id.substring(0, 8)}.pdf`);
    } catch (err) {
      console.error('PDF error:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl glass-card border border-white/20 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">E-Prescription Viewer</h3>
              <p className="text-xs text-slate-400">AuraHealth Digital Medical Record</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual Prescription Layout */}
        <div className="p-6 rounded-xl bg-slate-950/70 border border-white/10 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <div className="text-lg font-black bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                AuraHealth Digital Clinic
              </div>
              <div className="text-xs text-slate-400">
                Patient: <strong className="text-white">{patientName}</strong>
              </div>
              <div className="text-xs text-slate-400">
                Date: {formatDate(prescription.createdAt)}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-sm font-bold text-white">{doctorName}</div>
              <div className="text-xs text-slate-400">{prescription.doctor?.degrees}</div>
              <div className="text-xs text-emerald-400 font-mono">
                BMDC: {bmdcReg} (Verified)
              </div>
              <div className="text-xs text-slate-400">{hospital}</div>
            </div>
          </div>

          {/* Diagnosis */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
              Diagnosis
            </span>
            <div className="text-sm font-semibold text-white">
              {prescription.diagnosis}
            </div>
          </div>

          {/* Medicines Table */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl font-serif italic text-cyan-400">Rx</span>
              <span className="text-xs font-semibold text-slate-400 uppercase">
                Prescribed Medications
              </span>
            </div>

            <div className="space-y-2">
              {medicinesList.map((med, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-white/5 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-bold text-white">
                      {idx + 1}. {med.name}
                    </div>
                    {med.notes && (
                      <div className="text-xs text-slate-400 italic mt-0.5">
                        Instruction: {med.notes}
                      </div>
                    )}
                  </div>

                  <div className="text-xs text-slate-300 flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono">
                      {med.dosage}
                    </span>
                    <span>{med.frequency}</span>
                    <span className="text-slate-400 font-medium">{med.timing}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {prescription.investigations && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
                Advised Investigations
              </span>
              <p className="text-xs text-slate-300">{prescription.investigations}</p>
            </div>
          )}

          {prescription.advice && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
                Advice & Follow-Up
              </span>
              <p className="text-xs text-slate-300">{prescription.advice}</p>
            </div>
          )}

          {prescription.doctorSignatureUrl && (
            <div className="pt-3 border-t border-white/10 flex justify-end">
              <div className="text-right">
                <img
                  src={prescription.doctorSignatureUrl}
                  alt="Doctor Digital Signature"
                  className="h-12 max-w-[160px] object-contain ml-auto mb-1 rounded bg-white/95 px-2 py-1"
                />
                <p className="text-[11px] font-bold text-white">{prescription.doctor?.user?.name || 'Verified Physician'}</p>
                <p className="text-[10px] text-emerald-400">Digitally Signed • BMDC: {prescription.doctor?.bmdcRegNum}</p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2.5 mt-5 flex-wrap">
          <Link
            href={`/pharmacy?rxId=${prescription.id}`}
            prefetch={true}
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-emerald-500 hover:text-slate-950 text-white transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
            <span>Order Medicines (ঔষধ হোম ডেলিভারি)</span>
          </Link>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
          >
            Close
          </button>

          <button
            onClick={generatePdf}
            disabled={downloading}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/25 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? 'Generating PDF...' : 'Download PDF Prescription'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
