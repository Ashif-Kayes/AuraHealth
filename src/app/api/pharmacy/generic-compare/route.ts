export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// 0ms In-Memory Cache for Generic Comparisons
const GENERIC_CACHE = new Map<string, any>();

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('query')?.trim();

    if (!query) {
      return NextResponse.json({ error: 'Query parameter is required' }, { status: 400 });
    }

    const cacheKey = query.toLowerCase();
    if (GENERIC_CACHE.has(cacheKey)) {
      return NextResponse.json(GENERIC_CACHE.get(cacheKey));
    }

    // Clean up query: e.g. "Maxpro 20mg" -> look for "Maxpro" or "Esomeprazole"
    // Also remove words like "Tab", "Tablet", "Cap", "Capsule"
    const cleanedQuery = query
      .replace(/\b(tab|tablet|cap|capsule|syrup|suspension)\b/gi, '')
      .trim();

    // 1. Try to find the reference medicine in catalog
    const matchedMedicine = await prisma.medicineCatalog.findFirst({
      where: {
        OR: [
          { brandName: { contains: cleanedQuery, mode: 'insensitive' } },
          { genericName: { contains: cleanedQuery, mode: 'insensitive' } },
        ],
      },
    });

    if (!matchedMedicine) {
      // If no exact match, search broader
      const tokens = cleanedQuery.split(/\s+/);
      const firstToken = tokens[0] || cleanedQuery;

      const fallbackMatch = await prisma.medicineCatalog.findFirst({
        where: {
          OR: [
            { brandName: { contains: firstToken, mode: 'insensitive' } },
            { genericName: { contains: firstToken, mode: 'insensitive' } },
          ],
        },
      });

      if (!fallbackMatch) {
        return NextResponse.json({
          success: false,
          message: `কোনো জেনেরিক তথ্য পাওয়া যায়নি "${query}"-এর জন্য।`,
          alternatives: [],
        });
      }

      return await buildComparisonResponse(fallbackMatch);
    }

    return await buildComparisonResponse(matchedMedicine);
  } catch (err: any) {
    console.error('Error in generic comparator:', err);
    return NextResponse.json({ error: 'Failed to compare generic medicines' }, { status: 500 });
  }
}

async function buildComparisonResponse(referenceMed: any) {
  // Find all brands with identical generic name and strength
  const allBrands = await prisma.medicineCatalog.findMany({
    where: {
      genericName: referenceMed.genericName,
      strength: referenceMed.strength,
    },
    orderBy: {
      unitPrice: 'asc',
    },
  });

  const cheapest = allBrands[0];
  const mostExpensive = allBrands[allBrands.length - 1];

  const maxSavingsPercent =
    mostExpensive.unitPrice > cheapest.unitPrice
      ? Math.round(((mostExpensive.unitPrice - cheapest.unitPrice) / mostExpensive.unitPrice) * 100)
      : 0;

  const alternatives = allBrands.map((med) => {
    const isReference = med.id === referenceMed.id;
    const isCheapest = med.id === cheapest.id;
    const unitDifference = referenceMed.unitPrice - med.unitPrice;
    const savingsPercentVsReference =
      referenceMed.unitPrice > med.unitPrice
        ? Math.round((unitDifference / referenceMed.unitPrice) * 100)
        : 0;
    const stripDifference = referenceMed.stripPrice - med.stripPrice;

    return {
      id: med.id,
      brandName: med.brandName,
      genericName: med.genericName,
      strength: med.strength,
      dosageForm: med.dosageForm,
      manufacturer: med.manufacturer,
      unitPrice: med.unitPrice,
      stripSize: med.stripSize,
      stripPrice: med.stripPrice,
      indicationBn: med.indicationBn,
      dosageGuidelineBn: med.dosageGuidelineBn,
      category: med.category,
      isReference,
      isCheapest,
      isPopular: med.isPopular,
      savingsPercentVsReference,
      stripSavingsVsReference: stripDifference > 0 ? stripDifference : 0,
      unitSavingsVsReference: unitDifference > 0 ? unitDifference : 0,
    };
  });

  const responseData = {
    success: true,
    referenceMedicine: {
      id: referenceMed.id,
      brandName: referenceMed.brandName,
      genericName: referenceMed.genericName,
      strength: referenceMed.strength,
      dosageForm: referenceMed.dosageForm,
      manufacturer: referenceMed.manufacturer,
      unitPrice: referenceMed.unitPrice,
      stripSize: referenceMed.stripSize,
      stripPrice: referenceMed.stripPrice,
    },
    genericName: referenceMed.genericName,
    strength: referenceMed.strength,
    totalBrandsCompared: allBrands.length,
    cheapestBrand: {
      brandName: cheapest.brandName,
      manufacturer: cheapest.manufacturer,
      unitPrice: cheapest.unitPrice,
      stripPrice: cheapest.stripPrice,
    },
    maxSavingsPercent,
    alternatives,
  };

  GENERIC_CACHE.set(referenceMed.brandName.toLowerCase(), responseData);
  GENERIC_CACHE.set(referenceMed.genericName.toLowerCase(), responseData);

  return NextResponse.json(responseData);
}
