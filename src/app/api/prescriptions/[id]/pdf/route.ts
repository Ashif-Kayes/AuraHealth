import { NextResponse } from 'next/server';
import { jsPDF } from 'jspdf';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

interface MedicineRecord {
  name: string;
  dosage: string;
  frequency: string;
  timing: string;
  duration: string;
  notes: string;
}

function readMedicines(value: string): MedicineRecord[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is MedicineRecord =>
      typeof item === 'object' && item !== null
      && typeof item.name === 'string'
      && typeof item.dosage === 'string'
      && typeof item.duration === 'string'
    );
  } catch {
    return [];
  }
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser({ omitMedia: true });
  if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  try {
    const prescription = await prisma.prescription.findUnique({
      where: { id: params.id },
      include: {
        patient: { select: { id: true, name: true } },
        doctor: { include: { user: { select: { id: true, name: true } } } },
      },
    });
    if (!prescription) return NextResponse.json({ error: 'Prescription not found.' }, { status: 404 });
    const isPatient = user.role === 'PATIENT' && prescription.patientId === user.id;
    const isDoctor = user.role === 'DOCTOR' && prescription.doctor.userId === user.id;
    if (!isPatient && !isDoctor) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });

    const signatureDoc = await prisma.medicalDocument.findFirst({
      where: { userId: prescription.doctor.userId, category: 'DOCTOR_SIGNATURE' },
      orderBy: { createdAt: 'desc' },
      select: { fileUrl: true },
    });

    const pdf = new jsPDF();
    let y = 20;
    const write = (text: string, options: { bold?: boolean; size?: number; color?: [number, number, number] } = {}) => {
      pdf.setFont('helvetica', options.bold ? 'bold' : 'normal');
      pdf.setFontSize(options.size || 10);
      pdf.setTextColor(...(options.color || [30, 41, 59]));
      const lines = pdf.splitTextToSize(text, 180) as string[];
      const height = Math.max(6, lines.length * 5);
      if (y + height > 280) { pdf.addPage(); y = 20; }
      pdf.text(lines, 15, y);
      y += height;
    };

    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, 210, 30, 'F');
    write('AURAHEALTH DIGITAL CLINIC', { bold: true, size: 18, color: [16, 185, 129] });
    y = 38;
    write(`Doctor: ${prescription.doctor.user.name} | ${prescription.doctor.specialization}`, { bold: true });
    write(`Patient: ${prescription.patient.name}`);
    write(`Issued: ${prescription.createdAt.toISOString().slice(0, 10)}`);
    y += 3;
    write('DIAGNOSIS', { bold: true, color: [5, 150, 105] });
    write(prescription.diagnosis, { bold: true });
    y += 3;
    write('PRESCRIBED MEDICINES', { bold: true, color: [5, 150, 105] });
    readMedicines(prescription.medicines).forEach((medicine, index) => {
      write(`${index + 1}. ${medicine.name} — ${medicine.dosage}${medicine.frequency ? ` (${medicine.frequency})` : ''}`, { bold: true });
      if (medicine.timing || medicine.duration) write(`   ${medicine.timing} • ${medicine.duration}`);
      if (medicine.notes) write(`   Instructions: ${medicine.notes}`);
    });
    if (prescription.investigations) {
      y += 3;
      write('INVESTIGATIONS', { bold: true, color: [5, 150, 105] });
      write(prescription.investigations);
    }
    if (prescription.advice) {
      y += 3;
      write('ADVICE', { bold: true, color: [5, 150, 105] });
      write(prescription.advice);
    }
    if (prescription.nextVisitDays) write(`Follow up in ${prescription.nextVisitDays} days.`, { bold: true });

    // Doctor Digital Signature Footer
    if (signatureDoc?.fileUrl) {
      try {
        const lower = signatureDoc.fileUrl.toLowerCase();
        const format = lower.startsWith('data:image/png')
          ? 'PNG'
          : lower.startsWith('data:image/webp')
            ? 'WEBP'
            : 'JPEG';
        pdf.addImage(signatureDoc.fileUrl, format, 142, 241, 46, 16);
      } catch {
        // Skip invalid image bytes without breaking PDF generation
      }
    }
    pdf.setDrawColor(203, 213, 225);
    pdf.line(140, 260, 195, 260);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(15, 23, 42);
    pdf.text(prescription.doctor.user.name, 140, 266);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Digitally Verified BMDC: ${prescription.doctor.bmdcRegNum}`, 140, 271);

    const bytes = new Uint8Array(pdf.output('arraybuffer'));
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="AuraHealth_Prescription_${prescription.id.slice(0, 8)}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('Generate prescription PDF error:', error);
    return NextResponse.json({ error: 'Failed to generate prescription PDF.' }, { status: 500 });
  }
}
