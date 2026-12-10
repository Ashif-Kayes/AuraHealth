const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const OFFICIAL_BLOOD_BANKS = [
  {
    name: 'Quantum Foundation Blood Lab (কোয়ান্টাম ব্লাড ব্যাংক)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Dhaka',
    area: 'Shantinagar, 119/1 Shantinagar Road',
    phone: '01714010869',
    isAvailable: true,
    totalDonations: 150000,
  },
  {
    name: 'Bangladesh Red Crescent National Blood Centre (রেড ক্রিসেন্ট)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Dhaka',
    area: 'Mohammadpur, 7/5 Aurangzeb Road',
    phone: '01811458524',
    isAvailable: true,
    totalDonations: 95000,
  },
  {
    name: 'Sandhani Central Blood Bank (সন্ধানী - ঢাকা মেডিকেল কলেজ)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Dhaka',
    area: 'Bakshibazar, DMCH Campus',
    phone: '01819284851',
    isAvailable: true,
    totalDonations: 80000,
  },
  {
    name: 'Badhan Central Blood Donation Center (বাঁধন - টিএসসি)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Dhaka',
    area: 'TSC, Dhaka University Campus',
    phone: '01534982674',
    isAvailable: true,
    totalDonations: 120000,
  },
  {
    name: 'Police Blood Bank (পুলিশ ব্লাড ব্যাংক - রাজারবাগ)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Dhaka',
    area: 'Rajarbagh Central Police Hospital',
    phone: '01713398386',
    isAvailable: true,
    totalDonations: 45000,
  },
  {
    name: 'Chittagong Red Crescent Blood Bank (রেড ক্রিসেন্ট চট্টগ্রাম)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Chittagong',
    area: 'Anderkilla, Red Crescent Building',
    phone: '01819386000',
    isAvailable: true,
    totalDonations: 35000,
  },
  {
    name: 'Sylhet Red Crescent Blood Bank (রেড ক্রিসেন্ট সিলেট)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Sylhet',
    area: 'Chouhatta, Sylhet',
    phone: '01715068305',
    isAvailable: true,
    totalDonations: 25000,
  },
  {
    name: 'Sandhani Rajshahi Medical Unit (সন্ধানী রাজশাহী)',
    bloodGroup: 'ALL (সকল গ্রুপ)',
    district: 'Rajshahi',
    area: 'Rajshahi Medical College Hospital',
    phone: '01712270908',
    isAvailable: true,
    totalDonations: 30000,
  },
];

async function main() {
  console.log('--- Seeding Official 24/7 Blood Banks ---');
  let added = 0;

  for (const bank of OFFICIAL_BLOOD_BANKS) {
    const exists = await prisma.bloodDonor.findFirst({
      where: { phone: bank.phone },
    });
    if (!exists) {
      await prisma.bloodDonor.create({ data: bank });
      added++;
    }
  }

  const total = await prisma.bloodDonor.count();
  console.log(`Official blood banks ready (${added} newly added, ${total} total donors/banks).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
