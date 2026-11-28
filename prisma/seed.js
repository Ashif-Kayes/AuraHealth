const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding AuraHealth database...');

  const passwordHash = await bcrypt.hash('password123', 10);
  const adminPasswordHash = await bcrypt.hash('123445678', 10);

  // 1. Admin Account (Strictly restricted to ashifsarkar28@gmail.com)
  const admin = await prisma.user.upsert({
    where: { email: 'ashifsarkar28@gmail.com' },
    update: {
      password: adminPasswordHash,
      role: 'ADMIN',
    },
    create: {
      name: 'Ashif Sarkar',
      email: 'ashifsarkar28@gmail.com',
      password: adminPasswordHash,
      phone: '+8801700000000',
      role: 'ADMIN',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    },
  });

  // 2. Demo Patient
  const patient = await prisma.user.upsert({
    where: { email: 'patient@aurahealth.com' },
    update: {},
    create: {
      name: 'Tanvir Hasan',
      email: 'patient@aurahealth.com',
      password: passwordHash,
      phone: '+8801712345678',
      role: 'PATIENT',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
    },
  });

  // 3. Demo Doctors Data
  const doctorsData = [
    {
      name: 'Prof. Dr. M. A. Rashid',
      email: 'dr.rashid@aurahealth.com',
      phone: '+8801811223344',
      bmdcRegNum: 'BMDC-A-12345',
      specialization: 'Cardiologist',
      department: 'Cardiology',
      degrees: 'MBBS (DMC), FCPS (Cardiology), MD, FRCP (Glasgow)',
      experienceYears: 18,
      hospital: 'National Institute of Cardiovascular Diseases (NICVD)',
      consultationFee: 1200,
      rating: 4.9,
      totalReviews: 84,
      bio: 'Leading Interventional Cardiologist in Bangladesh specializing in coronary angiogram, heart failure management, and hypertension.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200',
    },
    {
      name: 'Dr. Nusrat Jahan',
      email: 'dr.nusrat@aurahealth.com',
      phone: '+8801822334455',
      bmdcRegNum: 'BMDC-A-23456',
      specialization: 'Gynecologist & Obstetrician',
      department: 'Gynecology',
      degrees: 'MBBS (SSMC), FCPS (Obs & Gynae), MS',
      experienceYears: 12,
      hospital: 'Bangabandhu Sheikh Mujib Medical University (BSMMU)',
      consultationFee: 1000,
      rating: 4.9,
      totalReviews: 62,
      bio: 'Specialist in high-risk pregnancy care, infertility treatment, and laparoscopic gynecological procedures.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1594824813511-2092524419cb?w=200',
    },
    {
      name: 'Dr. Tanveer Ahmed',
      email: 'dr.tanveer@aurahealth.com',
      phone: '+8801833445566',
      bmdcRegNum: 'BMDC-A-34567',
      specialization: 'Neurologist & Neuro-Physician',
      department: 'Neurology',
      degrees: 'MBBS (DMC), MD (Neurology), MACP (USA)',
      experienceYears: 14,
      hospital: 'National Institute of Neurosciences & Hospital',
      consultationFee: 1000,
      rating: 4.8,
      totalReviews: 53,
      bio: 'Renowned expert in stroke management, epilepsy, severe migraine, Parkinson’s disease, and neuropathic disorders.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=200',
    },
    {
      name: 'Dr. Fatima Farhana',
      email: 'dr.fatima@aurahealth.com',
      phone: '+8801844556677',
      bmdcRegNum: 'BMDC-A-45678',
      specialization: 'Dermatologist & Cosmetologist',
      department: 'Dermatology',
      degrees: 'MBBS, DDV (DMC), FCPS (Dermatology)',
      experienceYears: 10,
      hospital: 'Evercare Hospital Dhaka',
      consultationFee: 900,
      rating: 4.8,
      totalReviews: 41,
      bio: 'Experienced clinical dermatologist providing laser therapy, acne & eczema treatment, and advanced hair-fall solutions.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=200',
    },
    {
      name: 'Prof. Dr. K. M. Rahman',
      email: 'dr.rahman@aurahealth.com',
      phone: '+8801855667788',
      bmdcRegNum: 'BMDC-A-56789',
      specialization: 'Pediatric Specialist',
      department: 'Pediatrics',
      degrees: 'MBBS, DCH, FCPS (Pediatrics), Fellow (WHO)',
      experienceYears: 22,
      hospital: 'Dhaka Shishu (Children) Hospital',
      consultationFee: 1000,
      rating: 5.0,
      totalReviews: 110,
      bio: 'Pioneer in neonatal critical care, pediatric nutrition, and recurrent childhood respiratory illnesses.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=200',
    },
    {
      name: 'Dr. Shafiqul Islam',
      email: 'dr.shafiq@aurahealth.com',
      phone: '+8801866778899',
      bmdcRegNum: 'BMDC-A-67890',
      specialization: 'Orthopedic & Spine Surgeon',
      department: 'Orthopedics',
      degrees: 'MBBS (DMC), MS (Ortho), AO Spine Fellow',
      experienceYears: 15,
      hospital: 'NITOR (Pongu Hospital)',
      consultationFee: 900,
      rating: 4.7,
      totalReviews: 39,
      bio: 'Specialist in arthroscopic joint reconstruction, sports trauma, disc prolapse, and trauma surgery.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=200',
    },
    {
      name: 'Dr. Sabina Yeasmin',
      email: 'dr.sabina@aurahealth.com',
      phone: '+8801877889900',
      bmdcRegNum: 'BMDC-A-78901',
      specialization: 'Endocrinologist & Diabetologist',
      department: 'Endocrinology',
      degrees: 'MBBS, MD (Endocrinology), MACE (USA)',
      experienceYears: 11,
      hospital: 'BIRDEM General Hospital',
      consultationFee: 850,
      rating: 4.9,
      totalReviews: 76,
      bio: 'Dedicated to personalized diabetes reversal plans, thyroid disorders, and metabolic health restoration.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1594824813639-654c60205d15?w=200',
    },
    {
      name: 'Dr. Ashraful Hoque',
      email: 'dr.ashraf@aurahealth.com',
      phone: '+8801888990011',
      bmdcRegNum: 'BMDC-A-89012',
      specialization: 'Gastroenterologist & Hepatologist',
      department: 'Gastroenterology',
      degrees: 'MBBS, FCPS (Medicine), MD (Gastroenterology)',
      experienceYears: 13,
      hospital: 'Square Hospitals Dhaka',
      consultationFee: 1100,
      rating: 4.8,
      totalReviews: 48,
      bio: 'Expert in liver disease treatment, endoscopy/colonoscopy, acid peptic disorder, and IBS management.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=200',
    },
    {
      name: 'Dr. Mehedi Hasan',
      email: 'dr.mehedi@aurahealth.com',
      phone: '+8801899001122',
      bmdcRegNum: 'BMDC-A-90123',
      specialization: 'ENT & Head Neck Surgeon',
      department: 'ENT',
      degrees: 'MBBS, DLO, MS (ENT), Micro-ear Surgery Fellow',
      experienceYears: 9,
      hospital: 'United Hospital Limited',
      consultationFee: 800,
      rating: 4.7,
      totalReviews: 32,
      bio: 'Trained ENT surgeon focusing on sinus endoscopy, hearing disorders, tonsillectomy, and sleep apnea surgery.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1622902046580-2b47f47f5471?w=200',
    },
    {
      name: 'Dr. Tasnim Ara',
      email: 'dr.tasnim@aurahealth.com',
      phone: '+8801800112233',
      bmdcRegNum: 'BMDC-A-01234',
      specialization: 'Psychiatrist & Psychotherapist',
      department: 'Psychiatry',
      degrees: 'MBBS, MPhil (Psychiatry), Certified CBT Practitioner',
      experienceYears: 8,
      hospital: 'National Institute of Mental Health (NIMH)',
      consultationFee: 800,
      rating: 4.9,
      totalReviews: 58,
      bio: 'Compassionate mental wellness physician addressing generalized anxiety, clinical depression, OCD, and stress management.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=200',
    },
    {
      name: 'Dr. Farzana Kabir',
      email: 'dr.farzana@aurahealth.com',
      phone: '+8801811335577',
      bmdcRegNum: 'BMDC-A-11223',
      specialization: 'Ophthalmologist (Eye Specialist)',
      department: 'Ophthalmology',
      degrees: 'MBBS, FCPS (Ophthalmology), Phaco Specialist',
      experienceYears: 14,
      hospital: 'Ispahani Islamia Eye Institute and Hospital',
      consultationFee: 800,
      rating: 4.8,
      totalReviews: 44,
      bio: 'Cataract, glaucoma, and pediatric refraction specialist with thousands of successful micro-incisional surgeries.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?w=200',
    },
    {
      name: 'Dr. Rezwanul Karim',
      email: 'dr.rezwan@aurahealth.com',
      phone: '+8801822446688',
      bmdcRegNum: 'BMDC-A-33445',
      specialization: 'Pulmonologist & Chest Specialist',
      department: 'Pulmonology',
      degrees: 'MBBS, DTCD, MD (Chest Diseases), FCCP (USA)',
      experienceYears: 16,
      hospital: 'National Institute of Diseases of the Chest and Hospital (NIDCH)',
      consultationFee: 950,
      rating: 4.8,
      totalReviews: 67,
      bio: 'Specialist in bronchial asthma, COPD, chronic cough, pneumonia, and sleep-related breathing disorders.',
      verificationStatus: 'VERIFIED',
      avatar: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=200',
    },
    // Doctor with PENDING status for Admin verification testing
    {
      name: 'Dr. Ariful Haque',
      email: 'dr.ariful@aurahealth.com',
      phone: '+8801833557799',
      bmdcRegNum: 'BMDC-A-99887',
      specialization: 'General & Laparoscopic Surgeon',
      department: 'General Surgery',
      degrees: 'MBBS (DMC), FCPS (Surgery Part-II)',
      experienceYears: 4,
      hospital: 'Sir Salimullah Medical College & Mitford Hospital',
      consultationFee: 700,
      rating: 4.5,
      totalReviews: 8,
      bio: 'Newly registered surgeon with a focus on appendix, hernia, and gallbladder surgeries. Awaiting administrative BMDC credentials verification.',
      verificationStatus: 'PENDING',
      certificateUrl: 'https://aurahealth.internal/certificates/bmdc-99887.pdf',
      avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200',
    },
  ];

  let verifiedFirstDoc = null;

  for (const doc of doctorsData) {
    const user = await prisma.user.upsert({
      where: { email: doc.email },
      update: {},
      create: {
        name: doc.name,
        email: doc.email,
        password: passwordHash,
        phone: doc.phone,
        role: 'DOCTOR',
        avatar: doc.avatar,
      },
    });

    const docProfile = await prisma.doctorProfile.upsert({
      where: { bmdcRegNum: doc.bmdcRegNum },
      update: {
        verificationStatus: doc.verificationStatus,
      },
      create: {
        userId: user.id,
        bmdcRegNum: doc.bmdcRegNum,
        specialization: doc.specialization,
        department: doc.department,
        degrees: doc.degrees,
        experienceYears: doc.experienceYears,
        hospital: doc.hospital,
        consultationFee: doc.consultationFee,
        rating: doc.rating,
        totalReviews: doc.totalReviews,
        bio: doc.bio,
        verificationStatus: doc.verificationStatus,
        certificateUrl: doc.certificateUrl,
      },
    });

    if (doc.verificationStatus === 'VERIFIED' && !verifiedFirstDoc) {
      verifiedFirstDoc = docProfile;
    }
  }

  // 4. Sample Vitals for Patient (Tanvir Hasan)
  const vitalsData = [
    // Blood Pressure records
    { type: 'BP', systolic: 130, diastolic: 85, value: 130, unit: 'mmHg', status: 'Elevated', recordedAt: new Date(Date.now() - 6 * 86400000) },
    { type: 'BP', systolic: 125, diastolic: 82, value: 125, unit: 'mmHg', status: 'Optimal', recordedAt: new Date(Date.now() - 4 * 86400000) },
    { type: 'BP', systolic: 120, diastolic: 80, value: 120, unit: 'mmHg', status: 'Normal', recordedAt: new Date(Date.now() - 1 * 86400000) },
    // Blood Glucose records
    { type: 'GLUCOSE', value: 125, unit: 'mg/dL', status: 'Pre-diabetic', recordedAt: new Date(Date.now() - 6 * 86400000) },
    { type: 'GLUCOSE', value: 110, unit: 'mg/dL', status: 'Normal', recordedAt: new Date(Date.now() - 3 * 86400000) },
    { type: 'GLUCOSE', value: 104, unit: 'mg/dL', status: 'Normal', recordedAt: new Date(Date.now() - 1 * 86400000) },
    // Weight records
    { type: 'WEIGHT', value: 75.2, unit: 'kg', status: 'Normal', recordedAt: new Date(Date.now() - 14 * 86400000) },
    { type: 'WEIGHT', value: 74.8, unit: 'kg', status: 'Normal', recordedAt: new Date(Date.now() - 7 * 86400000) },
    { type: 'WEIGHT', value: 74.1, unit: 'kg', status: 'Optimal', recordedAt: new Date(Date.now() - 1 * 86400000) },
    // Heart Rate records
    { type: 'HEART_RATE', value: 78, unit: 'bpm', status: 'Normal', recordedAt: new Date(Date.now() - 5 * 86400000) },
    { type: 'HEART_RATE', value: 74, unit: 'bpm', status: 'Normal', recordedAt: new Date(Date.now() - 2 * 86400000) },
    { type: 'HEART_RATE', value: 72, unit: 'bpm', status: 'Optimal', recordedAt: new Date(Date.now() - 1 * 86400000) },
  ];

  for (const v of vitalsData) {
    await prisma.vitalRecord.create({
      data: {
        userId: patient.id,
        type: v.type,
        systolic: v.systolic || null,
        diastolic: v.diastolic || null,
        value: v.value,
        unit: v.unit,
        status: v.status,
        recordedAt: v.recordedAt,
      },
    });
  }

  // 5. Sample Routine Medications (Pill-Box)
  const medications = [
    {
      userId: patient.id,
      medicineName: 'Metformin Hydrochloride',
      dosage: '500mg',
      color: 'emerald',
      timing: 'MORNING',
      timeString: '08:00 AM',
      withFood: true,
      daysRemaining: 14,
    },
    {
      userId: patient.id,
      medicineName: 'Losartan Potassium',
      dosage: '50mg',
      color: 'cyan',
      timing: 'NIGHT',
      timeString: '09:00 PM',
      withFood: false,
      daysRemaining: 21,
    },
    {
      userId: patient.id,
      medicineName: 'Cholecalciferol (Vitamin D3)',
      dosage: '40000 IU',
      color: 'amber',
      timing: 'NOON',
      timeString: '01:30 PM',
      withFood: true,
      daysRemaining: 5,
    },
  ];

  for (const med of medications) {
    await prisma.medicationSchedule.create({ data: med });
  }

  // 6. Sample Medical Documents (Vault & Timeline)
  const documents = [
    {
      userId: patient.id,
      title: 'Complete Blood Count & Lipid Profile',
      category: 'LAB_REPORT',
      fileUrl: '/mock-files/lipid_profile.pdf',
      fileType: 'application/pdf',
      fileSize: 1048576, // 1MB
      doctorName: 'Dr. M. A. Rashid',
      hospital: 'Square Hospitals Diagnostic Lab',
      documentDate: new Date(Date.now() - 15 * 86400000),
      notes: 'Total cholesterol slightly elevated; HDL within normal limits.',
    },
    {
      userId: patient.id,
      title: 'Digital Chest X-Ray P/A View',
      category: 'LAB_REPORT',
      fileUrl: '/mock-files/chest_xray.png',
      fileType: 'image/png',
      fileSize: 2097152, // 2MB
      doctorName: 'Dr. Rezwanul Karim',
      hospital: 'Popular Diagnostic Centre, Dhanmondi',
      documentDate: new Date(Date.now() - 30 * 86400000),
      notes: 'Bilateral lung fields clear. Heart size normal.',
    },
    {
      userId: patient.id,
      title: 'Cardiology Consultation Prescription',
      category: 'PRESCRIPTION',
      fileUrl: '/mock-files/rx_cardiology.pdf',
      fileType: 'application/pdf',
      fileSize: 524288,
      doctorName: 'Prof. Dr. M. A. Rashid',
      hospital: 'National Heart Foundation',
      documentDate: new Date(Date.now() - 45 * 86400000),
      notes: 'Initial checkup after mild chest heaviness.',
    },
  ];

  for (const doc of documents) {
    await prisma.medicalDocument.create({ data: doc });
  }

  // 7. Sample Confirmed Appointment & Prescription
  if (verifiedFirstDoc) {
    const todayStr = new Date().toISOString().split('T')[0];
    const appointment = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        doctorId: verifiedFirstDoc.id,
        appointmentDate: todayStr,
        timeSlot: '05:00 PM',
        status: 'CONFIRMED',
        consultationType: 'VIDEO',
        consultationFee: verifiedFirstDoc.consultationFee,
        isPaid: true,
        problemDescription: 'Routine hypertension follow-up and occasional mild dizziness in the morning.',
        meetingRoomId: 'aura-room-consult-101',
      },
    });

    // Sample E-Prescription
    await prisma.prescription.create({
      data: {
        appointmentId: appointment.id,
        patientId: patient.id,
        doctorId: verifiedFirstDoc.id,
        diagnosis: 'Essential Hypertension (Stage-1, Well Controlled)',
        medicines: JSON.stringify([
          {
            name: 'Tab. Losartan Potassium',
            dosage: '50mg',
            frequency: '1+0+0',
            timing: 'Morning after breakfast',
            duration: '30 Days',
            notes: 'Monitor BP weekly',
          },
          {
            name: 'Tab. Rosuvastatin',
            dosage: '10mg',
            frequency: '0+0+1',
            timing: 'Night before bedtime',
            duration: '30 Days',
            notes: 'Continue with low-sodium diet',
          },
        ]),
        investigations: 'Serum Creatinine, Fasting Blood Sugar, Lipid Profile in 1 month',
        advice: 'Reduce dietary salt intake (<5g/day). 30 minutes brisk walking daily. Adequate hydration.',
        nextVisitDays: 30,
      },
    });
  }

  console.log('Seeding completed successfully!');
  console.log('Admin account: admin@aurahealth.com / admin123');
  console.log('Patient account: patient@aurahealth.com / password123');
  console.log('Doctors accounts: dr.rashid@aurahealth.com, etc. / password123');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
