import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

interface ParameterInput {
  name: string;
  value: number;
  unit?: string;
}

// Comprehensive Reference Knowledge Base
interface ReferenceRule {
  name: string;
  nameBn: string;
  unit: string;
  min: number;
  max: number;
  lowExplanationBn: string;
  highExplanationBn: string;
  normalExplanationBn: string;
  lowDietBn: string;
  highDietBn: string;
  category: string;
}

const CLINICAL_KNOWLEDGE_BASE: Record<string, ReferenceRule> = {
  hemoglobin: {
    name: 'Hemoglobin (হিমোগ্লোবিন)',
    nameBn: 'রক্তের হিমোগ্লোবিন ও লোহিতকণিকা',
    unit: 'g/dL',
    min: 12.0,
    max: 16.0,
    lowExplanationBn: 'আপনার রক্তে হিমোগ্লোবিনের মাত্রা কম, যা রক্তশূন্যতা (Anemia) নির্দেশ করে। এর কারণে শরীরে অক্সিজেন সরবরাহ ব্যাহত হয় এবং অলসতা, শ্বাসকষ্ট, মাথা ঘোরা বা দ্রুত ক্লান্তি অনুভূত হতে পারে।',
    highExplanationBn: 'রক্তে হিমোগ্লোবিনের মাত্রা স্বাভাবিকের চেয়ে বেশি, যা পানিশূন্যতা বা রক্তের ঘনত্ব বৃদ্ধির ইঙ্গিত হতে পারে।',
    normalExplanationBn: 'আপনার হিমোগ্লোবিন মাত্রা চমৎকার ও স্বাভাবিক সীমার মধ্যে রয়েছে। শরীর পর্যাপ্ত অক্সিজেন পাচ্ছে।',
    lowDietBn: 'আয়রন ও ফলিক এসিড সমৃদ্ধ দেশি খাবার গ্রহণ করুন—যেমন গরুর কলিজা, কচুশাক, ডালিম, পালং শাক, খেজুর, লাল মাংস ও ডিম। খাবারের সাথে লেবুর রস খেলে আয়রন দ্রুত শোষিত হয়।',
    highDietBn: 'পর্যাপ্ত পরিমাণে বিশুদ্ধ পানি পান করুন (প্রতিদিন অন্তত ২.৫-৩ লিটার) এবং ধূমপান পরিহার করুন।',
    category: 'Hematology',
  },
  platelet: {
    name: 'Platelet Count (প্লাটিলেট)',
    nameBn: 'রক্ত জমাট বাঁধার অণুচক্রিকা',
    unit: '/µL',
    min: 150000,
    max: 450000,
    lowExplanationBn: 'রক্তে প্লাটিলেটের সংখ্যা স্বাভাবিকের চেয়ে কম (Thrombocytopenia)। ডেঙ্গু বা ভাইরাল ইনফেকশনে এমনটি দেখা যায়। আঘাত পেলে অতিরিক্ত রক্তপাতের ঝুঁকি থাকে।',
    highExplanationBn: 'প্লাটিলেট মাত্রা স্বাভাবিকের চেয়ে বেশি, যা শরীরে কোনো প্রদাহ বা ইনফেকশনের ইঙ্গিত হতে পারে।',
    normalExplanationBn: 'প্লাটিলেট মাত্রা সম্পূর্ণ স্বাভাবিক। রক্ত জমাট বাঁধার ক্ষমতা যথাযথ রয়েছে।',
    lowDietBn: 'ডাবের পানি, পেঁপে পাতা বা পাকা পেঁপে, বেদানা/ডালিম, কিউই এবং পর্যাপ্ত ওরাল স্যালাইন পান করুন। পূর্ণ বিশ্রামে থাকুন।',
    highDietBn: 'প্রচুর শাকসবজি খান এবং তৈলাক্ত খাবার নিয়ন্ত্রণে রাখুন। ডাক্তারের পরামর্শ ছাড়া রক্ত পাতলা করার ওষুধ খাবেন না।',
    category: 'Hematology',
  },
  creatinine: {
    name: 'Serum Creatinine (ক্রিয়েটিনিন)',
    nameBn: 'কিডনি বর্জ্য নিষ্কাশন সূচক',
    unit: 'mg/dL',
    min: 0.6,
    max: 1.2,
    lowExplanationBn: 'ক্রিয়েটিনিনের মাত্রা সামান্য কম, যা সাধারণত মাংসপেশির ঘনত্ব কম থাকা বা অপুষ্টি নির্দেশ করতে পারে।',
    highExplanationBn: 'রক্তে ক্রিয়েটিনিন স্বাভাবিকের চেয়ে বেশি। এর অর্থ হলো কিডনি রক্ত থেকে বর্জ্য পদার্থ স্বাভাবিক গতিতে ফিল্টার করতে হিমশিম খাচ্ছে। এটি দীর্ঘমেয়াদী কিডনির কার্যক্ষমতায় চাপের লক্ষণ।',
    normalExplanationBn: 'কিডনি চমৎকারভাবে রক্ত পরিশোধন করছে। ক্রিয়েটিনিনের মাত্রা পুরোপুরি স্বাভাবিক রেঞ্জে আছে।',
    lowDietBn: 'পরিমিত প্রোটিনযুক্ত পুষ্টিকর খাবার যেমন ডিমের সাদা অংশ, ডাল ও মাছ খাদ্যতালিকায় রাখুন।',
    highDietBn: 'খাবারে কাঁচা লবণ ও অতিরিক্ত সোডিয়াম সম্পূর্ণ বর্জন করুন। রেড মিট (গরু/খাসি) ও মাত্রাতিরিক্ত প্রোটিন কম খান। ব্যথানাশক ওষুধ (NSAID) সেবন থেকে বিরত থাকুন।',
    category: 'Kidney',
  },
  sgpt: {
    name: 'Serum SGPT / ALT (লিভার এনজাইম)',
    nameBn: 'লিভারের কার্যকারিতা ও প্রদাহ সূচক',
    unit: 'U/L',
    min: 7,
    max: 45,
    lowExplanationBn: 'লিভার এনজাইমের মাত্রা স্বাভাবিক সীমার মধ্যে নিরাপদ রয়েছে।',
    highExplanationBn: 'লিভার এনজাইম SGPT স্বাভাবিকের চেয়ে বেশি। এটি লিভারে প্রদাহ, ফ্যাটি লিভার (Fatty Liver), অতিরিক্ত ভাজাপোড়া খাওয়া বা ওষুধের পার্শ্বপ্রতিক্রিয়ার প্রাথমিক ইঙ্গিত।',
    normalExplanationBn: 'লিভারের কোষগুলো সুস্থ রয়েছে এবং কোনো সক্রিয় প্রদাহ বা ক্ষত নেই।',
    lowDietBn: 'স্বাভাবিক সুষম খাবার গ্রহণ চালিয়ে যান।',
    highDietBn: 'তৈলাক্ত, মসলাযুক্ত ও ফাস্টফুড সম্পূর্ণ এড়িয়ে চলুন। চিনিযুক্ত কোমল পানীয় বর্জন করুন। দিনে অন্তত ৩০ মিনিট দ্রুত হাঁটা অভ্যাস করুন।',
    category: 'Liver',
  },
  hba1c: {
    name: 'HbA1c (৩ মাসের গড় সুগার)',
    nameBn: 'ডায়াবেটিসের দীর্ঘমেয়াদী নিয়ন্ত্রণ মাত্রা',
    unit: '%',
    min: 4.0,
    max: 5.7,
    lowExplanationBn: 'গড় রক্তের শর্করার মাত্রা নিম্নমুখী। অতিরিক্ত ডায়াবেটিসের ওষুধ সেবনে হাইপোগ্লাইসেমিয়ার ঝুঁকি থাকতে পারে।',
    highExplanationBn: 'আপনার রক্তে ৩ মাসের গড় গ্লুকোজ উচ্চ (৫.৭-৬.৪ প্রি-ডায়াবেটিস, ৬.৫ বা বেশি ডায়াবেটিস)। এটি নিয়ন্ত্রণ না করলে রক্তনালী, চোখ ও স্নায়ুর ক্ষতি হতে পারে।',
    normalExplanationBn: 'রক্তে শর্করার মাত্রা আদর্শ সীমার মধ্যে রয়েছে। ডায়াবেটিস নিয়ন্ত্রণ চমৎকার।',
    lowDietBn: 'ওষুধের ডোজ ঠিক রাখুন। হঠাৎ মাথা ঘোরা বা বুক ধড়ফড় করলে দ্রুত এক চামচ চিনি বা মিষ্টি ফল খান।',
    highDietBn: 'ভাত ও রুটির পরিমাণ কমিয়ে খাদ্যতালিকায় সালাদ ও আঁশযুক্ত সবজি বাড়ান। মিষ্টি, কোমল পানীয় ও আলু এড়িয়ে চলুন।',
    category: 'Diabetes',
  },
  cholesterol: {
    name: 'Total Cholesterol (মোট কোলেস্টেরল)',
    nameBn: 'রক্তে চর্বির সামগ্রিক ঘনত্ব',
    unit: 'mg/dL',
    min: 125,
    max: 200,
    lowExplanationBn: 'কোলেস্টেরলের মাত্রা স্বাভাবিকের চেয়ে কম, সাধারণত কোনো ক্ষতিকর প্রভাব নেই।',
    highExplanationBn: 'রক্তে কোলেস্টেরলের মাত্রা ২০০ এর বেশি। রক্তনালীর দেওয়ালে প্লাক জমে হার্ট অ্যাটাক ও উচ্চ রক্তচাপের ঝুঁকি বাড়িয়ে দেয়।',
    normalExplanationBn: 'আপনার রক্তের কোলেস্টেরল নিরাপদ সীমায় আছে। হৃদযন্ত্র সুরক্ষিত রয়েছে।',
    lowDietBn: 'স্বাস্থ্যকর ফ্যাট যেমন বাদাম, অলিভ অয়েল ও সামুদ্রিক মাছ পরিমিত পরিমাণে খান।',
    highDietBn: 'ডিপ-ফ্রাইড খাবার, ঘি, ডালডা, চর্বিযুক্ত মাংস বর্জন করুন। ওটস, ইসবগুলের ভুসি ও রসুন কোলেস্টেরল কমাতে সহায়ক।',
    category: 'Biochemistry',
  },
  uric_acid: {
    name: 'Serum Uric Acid (ইউরিক এসিড)',
    nameBn: 'অস্থিসন্ধি ও বাতব্যথার সূচক',
    unit: 'mg/dL',
    min: 3.5,
    max: 7.2,
    lowExplanationBn: 'ইউরিক এসিডের মাত্রা স্বাভাবিক বা কম।',
    highExplanationBn: 'ইউরিক এসিড অতিরিক্ত বৃদ্ধি পেয়েছে (Hyperuricemia)। এর কারণে পায়ের বুড়ো আঙুল বা জয়েন্টে তীব্র বাতব্যথা (Gout) ও কিডনিতে পাথর হতে পারে।',
    normalExplanationBn: 'ইউরিক এসিডের মাত্রা স্বাভাবিক রয়েছে। বাতব্যথার ঝুঁকি নেই।',
    lowDietBn: 'নিয়মিত পুষ্টিকর সুষম আহার করুন।',
    highDietBn: 'ডাল, মটরশুঁটি, ফুলকপি, পালং শাক, মাশরুম ও রেড মিট এড়িয়ে চলুন। লেবু পানি ও পর্যাপ্ত তরল গ্রহণ করুন।',
    category: 'Biochemistry',
  },
  fbs: {
    name: 'Fasting Blood Sugar (খালি পেটে গ্লুকোজ)',
    nameBn: 'খালি পেটে রক্তে চিনির পরিমাণ',
    unit: 'mmol/L',
    min: 4.0,
    max: 5.6,
    lowExplanationBn: 'খালি পেটে সুগার কম (Hypoglycemia)। দুর্বলতা বা মাথা ঝিমঝিম করতে পারে।',
    highExplanationBn: 'খালি পেটে সুগারের মাত্রা স্বাভাবিকের চেয়ে বেশি। এটি ইনসুলিন প্রতিরোধ্যতা বা ডায়াবেটিসের প্রত্যক্ষ লক্ষণ।',
    normalExplanationBn: 'খালি পেটে সুগারের মাত্রা একদম স্বাভাবিক রেঞ্জে রয়েছে।',
    lowDietBn: 'দীর্ঘক্ষণ না খেয়ে থাকবেন না। নিয়মিত বিরতিতে অল্প অল্প পুষ্টিকর খাবার খান।',
    highDietBn: 'সকালের নাস্তায় মিষ্টি জাতীয় খাবার বাদ দিন। লাল আটার রুটি ও পর্যাপ্ত সবজি গ্রহণ করুন।',
    category: 'Diabetes',
  },
};

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const analyses = await prisma.aiLabReportAnalysis.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ success: true, analyses });
  } catch (err: any) {
    console.error('Error fetching AI lab analyses:', err);
    return NextResponse.json({ error: 'Failed to fetch analyses' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      reportTitle = 'Diagnostic Lab Panel Analysis',
      testCategory = 'General Health',
      reportDate = new Date().toISOString().split('T')[0],
      parameters = {},
      patientAge = 32,
      patientGender = 'MALE',
      autoSaveToVault = true,
    } = body;

    // Evaluate each parameter against clinical rules
    const analyzedParams: any[] = [];
    let abnormalCount = 0;
    let criticalCount = 0;

    for (const [key, rawVal] of Object.entries(parameters)) {
      const val = parseFloat(String(rawVal));
      if (isNaN(val)) continue;

      const normKey = key.toLowerCase().replace(/[^a-z]/g, '_');
      const rule = CLINICAL_KNOWLEDGE_BASE[normKey] || CLINICAL_KNOWLEDGE_BASE[Object.keys(CLINICAL_KNOWLEDGE_BASE).find(k => normKey.includes(k)) || ''];

      if (rule) {
        let status: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL' = 'NORMAL';
        let plainExplanationBn = rule.normalExplanationBn;
        let dietAdviceBn = 'সুস্থ জীবনযাপন ও পর্যাপ্ত পানি পানের অভ্যাস বজায় রাখুন।';

        if (val < rule.min) {
          status = val < rule.min * 0.75 ? 'CRITICAL' : 'LOW';
          plainExplanationBn = rule.lowExplanationBn;
          dietAdviceBn = rule.lowDietBn;
          abnormalCount++;
          if (status === 'CRITICAL') criticalCount++;
        } else if (val > rule.max) {
          status = val > rule.max * 1.5 ? 'CRITICAL' : 'HIGH';
          plainExplanationBn = rule.highExplanationBn;
          dietAdviceBn = rule.highDietBn;
          abnormalCount++;
          if (status === 'CRITICAL') criticalCount++;
        }

        analyzedParams.push({
          parameter: rule.name,
          value: val,
          unit: rule.unit,
          normalRange: `${rule.min} - ${rule.max} ${rule.unit}`,
          status,
          bengaliMeaning: rule.nameBn,
          plainExplanationBn,
          dietAdviceBn,
          category: rule.category,
        });
      } else {
        // Fallback for unmapped parameters
        analyzedParams.push({
          parameter: key,
          value: val,
          unit: '',
          normalRange: 'N/A',
          status: 'NORMAL',
          bengaliMeaning: key,
          plainExplanationBn: `${key} এর ফলাফল পরীক্ষাগারের নির্দেশিকা অনুযায়ী ডাক্তারের সাথে যাচাই করুন।`,
          dietAdviceBn: 'সুষম পুষ্টিকর খাবার গ্রহণ করুন।',
          category: 'General',
        });
      }
    }

    // Determine Overall Risk Level
    let riskLevel = 'OPTIMAL';
    if (criticalCount > 0) {
      riskLevel = 'CRITICAL_URGENT';
    } else if (abnormalCount >= 2) {
      riskLevel = 'MODERATE_ALERT';
    } else if (abnormalCount === 1) {
      riskLevel = 'MILD_ATTENTION';
    }

    // Generate Natural Bengali Layman Summary
    let overallSummaryBn = '';
    if (abnormalCount === 0) {
      overallSummaryBn = `অভিনন্দন! আপনার ল্যাব টেস্টের সবকটি গুরুত্বপূর্ণ প্যারামিটার সম্পূর্ণ স্বাভাবিক রেঞ্জে রয়েছে। শরীরের প্রধান অঙ্গগুলো যেমন রক্ত সংবহন, কিডনি ও লিভারের কার্যক্রম সুষ্ঠুভাবে পরিচালিত হচ্ছে। এই সুস্থতা বজায় রাখতে নিয়মিত হাঁটুন ও পরিমিত পানি পান করুন।`;
    } else {
      const abnormalNames = analyzedParams
        .filter(p => p.status !== 'NORMAL')
        .map(p => `${p.parameter} (${p.status === 'LOW' ? 'কম' : 'উচ্চ'})`)
        .join(', ');

      overallSummaryBn = `আপনার ল্যাব রিপোর্টে মোট ${analyzedParams.length} টি প্যারামিটারের মধ্যে ${abnormalCount} টি প্যারামিটারে স্বাভাবিকের চেয়ে তারতম্য পাওয়া গেছে—উল্লেখযোগ্য: ${abnormalNames}। ` +
        `বিশেষভাবে খেয়াল রাখা প্রয়োজন যে এই ধরনের তারতম্য প্রাথমিক পর্যায়ে সঠিক খাদ্যাভ্যাস, বিশ্রাম ও নিয়মিত চেকআপের মাধ্যমে সহজেই নিয়ন্ত্রণে আনা সম্ভব। নিচের বিস্তারিত বিশ্লেষণ ও খাদ্যতালিকা অনুসরণ করুন এবং আপনার চিকিৎসকের সাথে ফলো-আপ পরামর্শ করুন।`;
    }

    // Lifestyle guidance
    const lifestyleAdviceBn = abnormalCount > 0
      ? 'প্রতিদিন অন্তত ৭-৮ ঘণ্টা গভীর ঘুম নিশ্চিত করুন, দৈনিক ২.৫ থেকে ৩ লিটার বিশুদ্ধ পানি পান করুন এবং চিকিৎসকের পরামর্শ ছাড়া ব্যথানাশক বা যেকোনো অ্যান্টিবায়োটিক গ্রহণ থেকে বিরত থাকুন।'
      : 'নিয়মিত ৩০ মিনিট শারীরিক ব্যায়াম ও পুষ্টিকর সুষম খাদ্যাভ্যাস অব্যাহত রাখুন।';

    // Doctor questions
    const questionsForDoctorBn = JSON.stringify([
      `আমার রিপোর্টে যে প্যারামিটারগুলোতে তারতম্য এসেছে, সেগুলোর জন্য কি কোনো নির্দিষ্ট ওষুধের প্রয়োজন আছে?`,
      `এই পরীক্ষার ফলাফল স্বাভাবিক করতে আমার খাদ্যাভ্যাসে কী কী সুনির্দিষ্ট পরিবর্তন আনা উচিত?`,
      `কতদিন পর আমার পুনরায় এই টেস্টটি করে উন্নতি যাচাই করা প্রয়োজন?`,
    ]);

    // Dietary recommendations
    const dietaryRecommendationsBn = analyzedParams
      .filter(p => p.status !== 'NORMAL')
      .map(p => `${p.parameter}: ${p.dietAdviceBn}`)
      .join('\n');

    let vaultDocId: string | undefined = undefined;

    // Auto-save to Medical Vault
    if (autoSaveToVault) {
      const vaultDoc = await prisma.medicalDocument.create({
        data: {
          userId: user.id,
          title: `AI Explained Lab Scan - ${reportTitle}`,
          category: 'LAB_REPORT',
          fileUrl: '/mock-files/ai_explained_report.pdf',
          fileType: 'application/pdf',
          fileSize: 312000,
          doctorName: 'AuraHealth Clinical AI Lab Explainer',
          hospital: 'AuraHealth Digital Diagnostic Grid',
          documentDate: new Date(),
          notes: `AI Analysis completed. Findings: ${abnormalCount} abnormal markers (${riskLevel}). Summary: ${overallSummaryBn.slice(0, 150)}...`,
        },
      });
      vaultDocId = vaultDoc.id;
    }

    // Save in AiLabReportAnalysis table
    const analysisRecord = await prisma.aiLabReportAnalysis.create({
      data: {
        userId: user.id,
        reportTitle,
        testCategory,
        reportDate,
        patientAge: parseInt(String(patientAge)),
        patientGender,
        findingsCount: abnormalCount,
        analyzedParametersJson: JSON.stringify(analyzedParams),
        overallBengaliSummary: overallSummaryBn,
        riskLevel,
        lifestyleAdviceBn,
        dietaryRecommendationsBn,
        questionsForDoctorBn,
        vaultDocumentId: vaultDocId,
        isSavedToVault: true,
      },
    });

    return NextResponse.json({
      success: true,
      analysis: {
        ...analysisRecord,
        analyzedParameters: analyzedParams,
        questionsForDoctor: JSON.parse(questionsForDoctorBn),
      },
      message: 'ল্যাব রিপোর্ট সফলভাবে বাংলায় অনুবাদ ও বিশ্লেষণ করা হয়েছে এবং রোগীর মেডিকেল ভল্টে সংরক্ষিত হয়েছে!',
    });
  } catch (err: any) {
    console.error('Error generating AI lab report explanation:', err);
    return NextResponse.json({ error: 'Failed to analyze report' }, { status: 500 });
  }
}
