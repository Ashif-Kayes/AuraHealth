import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

interface TriageRule {
  keywords: string[];
  department: string;
  departmentBn: string;
  reasoningBn: string;
  homeRemediesBn: string;
  redFlagsBn: string;
}

const TRIAGE_RULES: TriageRule[] = [
  {
    keywords: ['বুক', 'হার্ট', 'হৃদকম্পন', 'ধড়ফড়', 'বুকের ব্যথা', 'chest', 'palpitation', 'heart', 'শ্বাসকষ্ট'],
    department: 'Cardiology',
    departmentBn: 'কার্ডিওলজি (হৃদরোগ ও রক্তনালী বিশেষজ্ঞ)',
    reasoningBn: 'বুকের ওপর ভারবোধ, চিনচিনে ব্যথা বা ধড়ফড় করা হৃদযন্ত্রের রক্তসংবহন সংক্রান্ত উপসর্গের ইঙ্গিত হতে পারে। একজন অভিজ্ঞ কার্ডিওলজিস্টের কাছে ইসিজি ও ইকো পরীক্ষা করিয়ে সঠিক মূল্যায়ন নেওয়া সবচেয়ে নিরাপদ।',
    homeRemediesBn: 'শান্ত হয়ে বসে পড়ুন, টাইট কাপড় আলগা করুন এবং কোনো শারীরিক পরিশ্রম বা ভারী বস্তু তোলা থেকে বিরত থাকুন। পর্যাপ্ত বিশ্রাম নিন।',
    redFlagsBn: 'যদি বুকের ব্যথা বাম বাহু, গলা বা চোয়ালে ছড়িয়ে পড়ে এবং সাথে অতিরিক্ত ঘাম বা শ্বাসকষ্ট দেখা দেয়, তবে ১ মিনিটও দেরি না করে নিকটস্থ জরুরি বিভাগে যান।',
  },
  {
    keywords: ['পেট', 'গ্যাস', 'এসিডিটি', 'বমি', 'ডায়রিয়া', 'কোষ্ঠকাঠিন্য', 'জ্বালাপোড়া', 'stomach', 'gastric', 'acid', 'liver', 'বুক জ্বালা'],
    department: 'Gastroenterology',
    departmentBn: 'গ্যাস্ট্রোএন্টারোলজি ও পরিপাকতন্ত্র বিশেষজ্ঞ',
    reasoningBn: 'পেটে অস্বস্তি, বুক জ্বালা বা হজমের সমস্যা সাধারণত পাকস্থলী, অন্ত্র বা লিভারের প্রদাহ (যেমন: GERD, পেপটিক আলসার, বা আইবিএস) নির্দেশ করে। পরিপাকতন্ত্র বিশেষজ্ঞ খাদ্যনালী ও অন্ত্রের সঠিক রোগ নির্ণয় করতে পারেন।',
    homeRemediesBn: 'খাবারে তেল, মসলা ও ডুবোতেলে ভাজা খাবার বন্ধ রাখুন। একবারে অতিরিক্ত না খেয়ে অল্প অল্প করে খান। খাবার খাওয়ার পর কমপক্ষে ২ ঘণ্টা সোজা বসে বা হেঁটে সময় কাটান।',
    redFlagsBn: 'কালো পায়খানা, রক্তবমি বা পেটের ডানপাশে অসহ্য তীব্র মোচড় দেওয়া ব্যথা থাকলে দ্রুত জরুরি চিকিৎসা নিন।',
  },
  {
    keywords: ['মাথা', 'মাথাব্যথা', 'অসাড়', 'ঝিমঝিম', 'ঘাড়', 'নার্ভ', 'খিঁচুনি', 'headache', 'neuro', 'tingling', 'dizziness'],
    department: 'Neurology',
    departmentBn: 'নিউরোলজি (স্নায়ুরোগ ও ব্রেন বিশেষজ্ঞ)',
    reasoningBn: 'ঘন ঘন মাথাব্যথা, হাত-পা ঝিনঝিন করা, বা ভারসাম্যহীনতা স্নায়ুতন্ত্রের স্নায়বিক চাপ বা মাইগ্রেনের লক্ষণ হতে পারে। নিউরোলজিস্টের মাধ্যমে স্নায়বিক কার্যক্ষমতা পরীক্ষা করা জরুরি।',
    homeRemediesBn: 'অন্ধকার ও শান্ত ঘরে বিশ্রাম নিন। পর্যাপ্ত পানি পান করুন এবং একটানা মোবাইল বা কম্পিউটারের পর্দার দিকে তাকানো থেকে বিরত থাকুন।',
    redFlagsBn: 'হঠাৎ শরীরের একপাশ অবশ বা দুর্বল হয়ে যাওয়া, কথা জড়িয়ে যাওয়া বা অজ্ঞান হয়ে যাওয়ার মতো লক্ষণ থাকলে তাৎক্ষণিক স্ট্রোক সেন্টারে যোগাযোগ করুন।',
  },
  {
    keywords: ['হাড়', 'কোমর', 'হাঁটু', 'পিঠ', 'বাতব্যথা', 'মচকে', 'অস্থিসন্ধি', 'bone', 'joint', 'knee', 'back pain', 'orthopedic'],
    department: 'Orthopedics',
    departmentBn: 'অর্থোপেডিক্স (হাড়, জোড়া ও বাতব্যথা বিশেষজ্ঞ)',
    reasoningBn: 'হাঁটু, কোমর বা অস্থিসন্ধির ব্যথা সাধারণত কার্টিলেজের ক্ষয়, স্পন্ডিলোসিস বা লিগামেন্টের টানের কারণে হয়ে থাকে। অর্থোপেডিক বিশেষজ্ঞ হাড়ের সঠিক অবস্থান নির্ণয় করে দীর্ঘমেয়াদী নিরাময় নিশ্চিত করেন।',
    homeRemediesBn: 'ব্যথার স্থানে মৃদু বরফের সেক দিন। নিচু হয়ে বসা বা ভারী ওজন তোলা পরিহার করুন। নরম জুতো ব্যবহার করুন।',
    redFlagsBn: 'যদি কোনো অঙ্গ ফুলে তীব্র লাল হয়ে যায় এবং নড়াচড়া করা সম্পূর্ণ অসম্ভব হয়ে পড়ে, তবে হাড়ের ফ্র্যাকচারের জন্য এক্স-রে প্রয়োজন।',
  },
  {
    keywords: ['ত্বক', 'চুলকানি', 'ফুসকুড়ি', 'দাদ', 'ব্রণ', 'এলার্জি', 'skin', 'rash', 'allergy', 'dermatology'],
    department: 'Dermatology',
    departmentBn: 'ডার্মাটোলজি (চর্ম, অ্যালার্জি ও যৌনরোগ বিশেষজ্ঞ)',
    reasoningBn: 'ত্বকের র‍্যাশ, চুলকানি বা লালচে ভাব সাধারণত অ্যালার্জি, একজিমা বা ছত্রাকজনিত (ফাঙ্গাল) ইনফেকশন। সঠিক স্কিন অয়েন্টমেন্ট ও প্রেসক্রিপশন একজন চর্ম বিশেষজ্ঞই নির্ধারণ করতে পারেন।',
    homeRemediesBn: 'ত্বকে ক্ষারযুক্ত সাবান লাগানো পরিহার করুন। সুতির ঢিলেঢালা পোশাক পরুন এবং চুলকানির জায়গায় নখ দিয়ে আঁচড়াবেন না।',
    redFlagsBn: 'যদি র‍্যাশের সাথে উচ্চমাত্রার জ্বর থাকে বা ত্বকের চামড়া অস্বাভাবিকভাবে খসে পড়তে থাকে, তবে দ্রুত হাসপাতালে যাওয়া উচিত।',
  },
  {
    keywords: ['জ্বর', 'ঠান্ডা', 'কাশি', 'দুর্বলতা', 'ক্লান্তি', 'গলা ব্যথা', 'fever', 'cough', 'cold', 'weakness'],
    department: 'General Medicine',
    departmentBn: 'জেনারেল মেডিসিন (মেডিসিন বিশেষজ্ঞ)',
    reasoningBn: 'জ্বর, কাশি ও সার্বিক শারীরিক দুর্বলতা বিভিন্ন ভাইরাল বা ব্যাকটেরিয়াল ইনফেকশনের সাধারণ লক্ষণ। মেডিসিন বিশেষজ্ঞ প্রয়োজনীয় রক্ত পরীক্ষার মাধ্যমে মূল কারণ শনাক্ত করে ওষুধ দিতে পারেন।',
    homeRemediesBn: 'কুসুম গরম পানিতে লবণ দিয়ে গার্গল করুন। প্রচুর লেবুর পানি, তুলসী পাতা ও মধু পান করুন এবং পূর্ণ বিশ্রামে থাকুন।',
    redFlagsBn: 'জ্বর যদি ১০৩ ডিগ্রির বেশি হয়, ৩ দিনের বেশি স্থায়ী হয় বা শ্বাস নিতে কষ্ট হয়, তবে দ্রুত ডাক্তারের শরণাপন্ন হন।',
  },
];

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      chiefComplaint = '',
      symptoms = [],
      duration = '২-৩ দিন ধরে',
      severity = 'MODERATE',
      redFlags = [],
      patientAge = 32,
      patientGender = 'MALE',
    } = body;

    const fullText = `${chiefComplaint} ${symptoms.join(' ')}`.toLowerCase();

    // Check Red Flag Emergency criteria
    const hasEmergencyRedFlags = redFlags.length > 0 ||
      fullText.includes('অজ্ঞান') ||
      fullText.includes('রক্তবমি') ||
      fullText.includes('শ্বাসকষ্ট') && fullText.includes('বুক');

    let triageLevel: 'ROUTINE' | 'URGENT' | 'EMERGENCY' = 'ROUTINE';
    if (hasEmergencyRedFlags) {
      triageLevel = 'EMERGENCY';
    } else if (severity === 'SEVERE' || duration.includes('১ সপ্তাহের বেশি')) {
      triageLevel = 'URGENT';
    }

    // Match best medical department
    let matchedRule = TRIAGE_RULES[0];
    let highestScore = -1;

    for (const rule of TRIAGE_RULES) {
      let score = 0;
      for (const kw of rule.keywords) {
        if (fullText.includes(kw)) score += 2;
      }
      if (score > highestScore) {
        highestScore = score;
        matchedRule = rule;
      }
    }

    // If no specific match, default to General Medicine
    if (highestScore <= 0) {
      matchedRule = TRIAGE_RULES.find((r) => r.department === 'General Medicine') || TRIAGE_RULES[0];
    }

    // Fetch verified BMDC doctors from that department in AuraHealth
    const matchedDoctors = await prisma.doctorProfile.findMany({
      where: {
        OR: [
          { department: { contains: matchedRule.department, mode: 'insensitive' } },
          { specialization: { contains: matchedRule.department, mode: 'insensitive' } },
        ],
      },
      include: {
        user: { select: { name: true, email: true, avatar: true } },
      },
      take: 3,
    });

    // Fallback: If no doctor in that specific department, take top verified doctors
    let recommendedDoctors = matchedDoctors;
    if (recommendedDoctors.length === 0) {
      recommendedDoctors = await prisma.doctorProfile.findMany({
        include: {
          user: { select: { name: true, email: true, avatar: true } },
        },
        take: 3,
      });
    }

    // Save Triage Record in DB
    const triageRecord = await prisma.symptomTriageRecord.create({
      data: {
        userId: user.id,
        chiefComplaint,
        symptomsJson: JSON.stringify(symptoms),
        duration,
        severity,
        hasRedFlags: hasEmergencyRedFlags,
        triageLevel,
        recommendedDepartment: matchedRule.department,
        recommendedDepartmentBn: matchedRule.departmentBn,
        triageReasoningBn: matchedRule.reasoningBn,
        homeRemediesBn: matchedRule.homeRemediesBn,
        redFlagWarningsBn: matchedRule.redFlagsBn,
      },
    });

    return NextResponse.json({
      success: true,
      triage: {
        ...triageRecord,
        recommendedDepartment: matchedRule.department,
        recommendedDepartmentBn: matchedRule.departmentBn,
        reasoningBn: matchedRule.reasoningBn,
        homeRemediesBn: matchedRule.homeRemediesBn,
        redFlagsBn: matchedRule.redFlagsBn,
        triageLevel,
        matchedDoctors: recommendedDoctors.map((doc) => ({
          id: doc.id,
          name: doc.user?.name,
          specialization: doc.specialization,
          department: doc.department,
          degrees: doc.degrees,
          hospital: doc.hospital,
          consultationFee: doc.consultationFee,
          rating: doc.rating,
          bmdcRegNum: doc.bmdcRegNum,
          avatar: doc.user?.avatar,
        })),
      },
    });
  } catch (err: any) {
    console.error('Error running symptom triage:', err);
    return NextResponse.json({ error: 'Failed to complete triage' }, { status: 500 });
  }
}
