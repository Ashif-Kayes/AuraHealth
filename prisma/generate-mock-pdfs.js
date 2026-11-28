const fs = require('fs');
const path = require('path');
const { jsPDF } = require('jspdf');

const outputDir = path.join(__dirname, '..', 'public', 'mock-files');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// 1. Generate diagnostic_report.pdf
function generateDiagnosticReport() {
  const doc = new jsPDF();

  // Top header banner
  doc.setFillColor(15, 23, 42); // slate 900
  doc.rect(0, 0, 210, 40, 'F');

  doc.setTextColor(16, 185, 129); // emerald green
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('AURAHEALTH CENTRAL DIAGNOSTIC LABORATORY', 14, 16);

  doc.setTextColor(203, 213, 225); // slate 300
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('ISO 15189:2022 Accredited Clinical Pathology Laboratory | DGHS Reg: DX-8921-DH', 14, 23);
  doc.text('Address: House 42, Road 7/A, Dhanmondi, Dhaka-1209 | Phone: +880 9610-AURA (2872)', 14, 28);
  doc.text('Web: https://aurahealth.internal | Email: lab.diagnostics@aurahealth.internal', 14, 33);

  // Patient Info Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 45, 182, 36, 2, 2, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('PATIENT DEMOGRAPHICS & SAMPLE INFORMATION', 18, 52);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Patient Name: Ashif Kayes', 18, 59);
  doc.text('Age / Gender: 32 Years / Male', 18, 65);
  doc.text('Patient ID / MRN: AURA-PT-98214', 18, 71);
  doc.text('Contact: +880 1727-409863', 18, 76);

  doc.text('Sample ID: AURA-LAB-7922', 110, 59);
  doc.text('Sample Type: EDTA Whole Blood & Serum', 110, 65);
  doc.text('Collection Mode: Home Sample Collection', 110, 71);
  doc.text('Technician: Md. Tanvir Ahmed (Sr. Med. Technologist)', 110, 76);

  // Test Results Table Title
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('CLINICAL PATHOLOGY & BIOCHEMISTRY REPORT', 14, 90);

  // Table Header
  doc.setFillColor(241, 245, 249);
  doc.rect(14, 94, 182, 8, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text('TEST PARAMETER', 18, 99);
  doc.text('OBSERVED VALUE', 85, 99);
  doc.text('UNIT', 125, 99);
  doc.text('BIOLOGICAL REFERENCE', 150, 99);

  // Table Rows
  const testResults = [
    { name: 'Complete Blood Count (CBC):', value: '', unit: '', ref: '', isHeader: true },
    { name: '  Hemoglobin (Hb)', value: '11.8', unit: 'g/dL', ref: '13.5 - 17.5 (LOW)' },
    { name: '  Total RBC Count', value: '4.2', unit: 'M/uL', ref: '4.5 - 5.9' },
    { name: '  Total WBC Count', value: '7,800', unit: '/uL', ref: '4,000 - 11,000' },
    { name: '  Platelet Count', value: '145,000', unit: '/uL', ref: '150,000 - 450,000 (MILD LOW)' },
    { name: '  Neutrophils', value: '62', unit: '%', ref: '40 - 75' },
    { name: '  Lymphocytes', value: '28', unit: '%', ref: '20 - 45' },
    { name: '  Eosinophils', value: '4', unit: '%', ref: '1 - 6' },
    { name: '  ESR (Westergren 1st hour)', value: '18', unit: 'mm', ref: '0 - 15' },
    { name: 'Renal / Kidney Function Panel:', value: '', unit: '', ref: '', isHeader: true },
    { name: '  Serum Creatinine', value: '1.05', unit: 'mg/dL', ref: '0.70 - 1.30 (NORMAL)' },
    { name: '  Blood Urea Nitrogen (BUN)', value: '14.2', unit: 'mg/dL', ref: '7.0 - 20.0 (NORMAL)' },
    { name: '  Uric Acid', value: '5.8', unit: 'mg/dL', ref: '3.5 - 7.2 (NORMAL)' },
    { name: 'Metabolic & Glycemic Profile:', value: '', unit: '', ref: '', isHeader: true },
    { name: '  Fasting Blood Sugar (FBS)', value: '94.0', unit: 'mg/dL', ref: '70 - 100 (NORMAL)' },
    { name: '  HbA1c (Glycated Hemoglobin)', value: '5.4', unit: '%', ref: '< 5.7 (NON-DIABETIC)' },
  ];

  let y = 107;
  testResults.forEach((row) => {
    if (row.isHeader) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y - 4, 182, 6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(16, 185, 129);
      doc.text(row.name, 18, y);
      y += 6;
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(row.name, 18, y);
      doc.setFont('helvetica', 'bold');
      doc.text(row.value, 85, y);
      doc.setFont('helvetica', 'normal');
      doc.text(row.unit, 125, y);
      doc.text(row.ref, 150, y);
      y += 5.5;
    }
  });

  // Clinical Advisory / Remarks
  y += 4;
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(204, 251, 241);
  doc.roundedRect(14, y, 182, 28, 2, 2, 'FD');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(13, 148, 136);
  doc.text('PATHOLOGIST CLINICAL COMMENTS & BENGALI SUMMARY (AI INTEGRATED)', 18, y + 6);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text('Findings: Mild hypochromic microcytic anemia noted with borderline platelet count.', 18, y + 12);
  doc.text('Bengali Summary: রক্তে হিমোগ্লোবিন সামান্য কম (১১.৮), যা মৃদু রক্তস্বল্পতা নির্দেশ করে। কিডনি ফাংশন ও গ্লুকোজ সম্পূর্ণ স্বাভাবিক।', 18, y + 17);
  doc.text('Recommendation: Iron and folate rich dietary intake advised. Correlate clinically with primary physician.', 18, y + 22);

  // Signatures
  y += 36;
  doc.setDrawColor(203, 213, 225);
  doc.line(18, y, 75, y);
  doc.line(125, y, 185, y);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('Md. Tanvir Ahmed, B.Sc (MLT)', 18, y + 4);
  doc.setFont('helvetica', 'normal');
  doc.text('Senior Medical Laboratory Technologist', 18, y + 8);
  doc.text('AuraHealth Home Diagnostic Division', 18, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.text('Prof. Dr. M. A. Rahman, MBBS, FCPS', 125, y + 4);
  doc.setFont('helvetica', 'normal');
  doc.text('Consultant Clinical Pathologist', 125, y + 8);
  doc.text('BMDC Reg. No: A-24891', 125, y + 12);

  // Footer bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 285, 210, 12, 'F');
  doc.setFontSize(7);
  doc.setTextColor(203, 213, 225);
  doc.text('This is an electronically validated diagnostic report signed digitally via AuraHealth Vault Security Grid.', 14, 292);

  const filePath = path.join(outputDir, 'diagnostic_report.pdf');
  fs.writeFileSync(filePath, Buffer.from(doc.output('arraybuffer')));
  console.log('Generated:', filePath);
}

// 2. Generate ai_explained_report.pdf
function generateAiExplainedReport() {
  const doc = new jsPDF();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(16, 185, 129);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('AURAHEALTH AI LAB REPORT EXPLAINER', 14, 16);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Clinical Artificial Intelligence Medical Triage & Bengali Lab Interpretation', 14, 24);
  doc.text('Patient: Ashif Kayes | Vault Document ID: AURA-AI-EXP-2026', 14, 30);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 44, 182, 40, 2, 2, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('সহজ বাংলায় ল্যাব রিপোর্টের মূল সারসংক্ষেপ (Summary in Bengali)', 18, 52);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('১. হিমোগ্লোবিন (Hemoglobin): আপনার রক্তে হিমোগ্লোবিন ১১.৮ g/dL যা স্বাভাবিকের (১৩.৫-১৭.৫) চেয়ে কম। এটি রক্তস্বল্পতা নির্দেশ করে।', 18, 60);
  doc.text('২. প্লাটিলেট কাউন্ট: ১,৪৫,০০০ যা বর্ডারলাইন কম। ডেঙ্গু বা সাম্প্রতিক ভাইরাল সংক্রমণের ইতিহাস না থাকলে সাধারণ বিশ্রামে বাড়ে।', 18, 68);
  doc.text('৩. কিডনি ও সুগার: সিরাম ক্রিয়েটিনিন ১.০৫ ও সুগার ৯৪ mg/dL যা পুরোপুরি স্বাভাবিক এবং সুস্থ নির্দেশ করে।', 18, 76);

  const filePath = path.join(outputDir, 'ai_explained_report.pdf');
  fs.writeFileSync(filePath, Buffer.from(doc.output('arraybuffer')));
  console.log('Generated:', filePath);
}

// 3. Generate lipid_profile.pdf
function generateLipidReport() {
  const doc = new jsPDF();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(16, 185, 129);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('SQUARE HOSPITALS DIAGNOSTIC LAB - LIPID PROFILE', 14, 16);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Patient: Ashif Kayes | Ref Doctor: Dr. M. A. Rashid (Cardiologist)', 14, 24);

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.text('Total Cholesterol: 210 mg/dL (Desirable: < 200) - Slightly Elevated', 18, 50);
  doc.text('HDL (Good Cholesterol): 45 mg/dL (Normal: > 40)', 18, 58);
  doc.text('LDL (Bad Cholesterol): 132 mg/dL (Normal: < 100)', 18, 66);
  doc.text('Triglycerides: 165 mg/dL (Normal: < 150)', 18, 74);

  const filePath = path.join(outputDir, 'lipid_profile.pdf');
  fs.writeFileSync(filePath, Buffer.from(doc.output('arraybuffer')));
  console.log('Generated:', filePath);
}

// 4. Generate rx_cardiology.pdf
function generateRxCardiology() {
  const doc = new jsPDF();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(16, 185, 129);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('NATIONAL HEART FOUNDATION - PRESCRIPTION', 14, 16);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Prof. Dr. M. A. Rashid, MBBS, FCPS, MD (Cardiology) | BMDC: A-19842', 14, 24);

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.text('Rx:', 18, 50);
  doc.text('1. Tab. Rostar 10mg (Rosuvastatin) - 0+0+1 after dinner (3 months)', 18, 58);
  doc.text('2. Tab. Monas 10mg - 0+0+1 before sleep (14 days)', 18, 66);

  const filePath = path.join(outputDir, 'rx_cardiology.pdf');
  fs.writeFileSync(filePath, Buffer.from(doc.output('arraybuffer')));
  console.log('Generated:', filePath);
}

// 5. Create a mock chest_xray.png if not present
function generateMockXray() {
  const filePath = path.join(outputDir, 'chest_xray.png');
  // Copy one of existing medical images or create a small valid image
  const existingImg = path.join(__dirname, '..', 'public', 'images', 'medical-bg-digital-anatomy.jpg');
  if (fs.existsSync(existingImg)) {
    fs.copyFileSync(existingImg, filePath);
    console.log('Generated mock image:', filePath);
  }
}

generateDiagnosticReport();
generateAiExplainedReport();
generateLipidReport();
generateRxCardiology();
generateMockXray();

console.log('All mock files created successfully!');
