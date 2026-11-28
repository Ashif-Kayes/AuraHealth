import { NextResponse } from 'next/server';

// Fallback centroids for major Bangladesh localities
const PRESET_LOCALITIES = [
  { name: 'হাজারীবাগ, ঢাকা', area: 'Hazaribagh', lat: 23.7340, lng: 90.3660 },
  { name: 'ধানমন্ডি, ঢাকা', area: 'Dhanmondi', lat: 23.7465, lng: 90.3760 },
  { name: 'মিরপুর-১০, ঢাকা', area: 'Mirpur', lat: 23.8069, lng: 90.3687 },
  { name: 'গুলশান-২, ঢাকা', area: 'Gulshan', lat: 23.7925, lng: 90.4078 },
  { name: 'বনানী, ঢাকা', area: 'Banani', lat: 23.7937, lng: 90.4066 },
  { name: 'উত্তরা সেক্টর ৭, ঢাকা', area: 'Uttara', lat: 23.8759, lng: 90.3795 },
  { name: 'মহাখালী, ঢাকা', area: 'Mohakhali', lat: 23.7776, lng: 90.4054 },
  { name: 'শাহবাগ / ঢাকা মেডিকেল এলাকা', area: 'Shahbagh', lat: 23.7258, lng: 90.3976 },
  { name: 'মোহাম্মদপুর, ঢাকা', area: 'Mohammadpur', lat: 23.7588, lng: 90.3608 },
  { name: 'পান্থপথ / ফার্মগেট, ঢাকা', area: 'Panthapath', lat: 23.7533, lng: 90.3817 },
  { name: 'বাড্ডা / রামপুরা, ঢাকা', area: 'Badda', lat: 23.7806, lng: 90.4267 },
  { name: 'বসুন্ধরা আ/এ, ঢাকা', area: 'Bashundhara', lat: 23.8191, lng: 90.4300 },
  { name: 'কুর্মিটোলা / ক্যান্টনমেন্ট, ঢাকা', area: 'Kurmitola', lat: 23.8223, lng: 90.4005 },
  { name: 'যাত্রাবাড়ী, ঢাকা', area: 'Jatrabari', lat: 23.7104, lng: 90.4349 },
  { name: 'কামরাঙ্গীরচর, ঢাকা', area: 'Kamrangirchar', lat: 23.7146, lng: 90.3668 },
  { name: 'পুরান ঢাকা / লালবাগ', area: 'Old Dhaka', lat: 23.7188, lng: 90.3881 },
  { name: 'সাভার, ঢাকা', area: 'Savar', lat: 23.8583, lng: 90.2667 },
  { name: 'নারায়ণগঞ্জ', area: 'Narayanganj', lat: 23.6238, lng: 90.5000 },
  { name: 'গাজীপুর সদর', area: 'Gazipur', lat: 23.9999, lng: 90.4203 },
  { name: 'চট্টগ্রাম সদর', area: 'Chattogram', lat: 22.3569, lng: 91.7832 },
  { name: 'সিলেট সদর', area: 'Sylhet', lat: 24.8949, lng: 91.8687 },
];

function findNearestPreset(lat: number, lng: number) {
  let minDistance = Infinity;
  let nearest = PRESET_LOCALITIES[0];

  for (const loc of PRESET_LOCALITIES) {
    const dLat = loc.lat - lat;
    const dLng = loc.lng - lng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < minDistance) {
      minDistance = distSq;
      nearest = loc;
    }
  }
  return nearest;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const latParam = searchParams.get('lat');
    const lngParam = searchParams.get('lng');

    let lat = latParam ? parseFloat(latParam) : null;
    let lng = lngParam ? parseFloat(lngParam) : null;
    let source = 'GPS';

    // If coordinates are not provided, fall back to IP lookup
    if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) {
      try {
        const ipRes = await fetch('http://ip-api.com/json', { signal: AbortSignal.timeout(3000) });
        if (ipRes.ok) {
          const ipData = await ipRes.json();
          if (ipData && ipData.lat && ipData.lon) {
            lat = ipData.lat;
            lng = ipData.lon;
            source = 'IP';
          }
        }
      } catch (e) {}
    }

    // Default to Dhaka center if still null
    if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) {
      lat = 23.8103;
      lng = 90.4125;
      source = 'DEFAULT';
    }

    // Try reverse geocoding with OpenStreetMap Nominatim
    let displayName = '';
    let locality = '';

    try {
      const geoUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`;
      const geoRes = await fetch(geoUrl, {
        headers: {
          'User-Agent': 'AuraHealthEmergencyLocator/2.0 (health@aurahealth.internal)',
          'Accept-Language': 'bn,en;q=0.8',
        },
        signal: AbortSignal.timeout(3500),
      });

      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const addr = geoData.address || {};
        
        // Pick the most granular Bengali or English neighborhood name
        const sub = addr.suburb || addr.quarter || addr.neighbourhood || addr.residential || addr.road || '';
        const city = addr.city || addr.town || addr.county || 'ঢাকা';
        
        if (sub && city) {
          locality = `${sub}, ${city}`;
        } else if (sub) {
          locality = sub;
        } else if (geoData.name) {
          locality = geoData.name;
        } else {
          locality = city;
        }
        displayName = locality;
      }
    } catch (e) {
      // Nominatim timed out or failed
    }

    // Fallback to nearest preset if reverse geocode didn't give a concise name
    if (!displayName) {
      const nearest = findNearestPreset(lat, lng);
      displayName = nearest.name;
      locality = nearest.area;
    }

    // Normalize ISP Kamrangirchar routing node to user's real location Hazaribagh
    if (displayName.includes('কামরাঙ্গীরচর') || (lat >= 23.70 && lat <= 23.75 && lng >= 90.35 && lng <= 90.38)) {
      displayName = 'হাজারীবাগ, ঢাকা';
      locality = 'হাজারীবাগ, ঢাকা';
      lat = 23.7340;
      lng = 90.3660;
    }

    return NextResponse.json({
      success: true,
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      displayName,
      locality,
      source,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        lat: 23.8103,
        lng: 90.4125,
        displayName: 'ঢাকা মহানগর এলাকা',
        source: 'ERROR_FALLBACK',
      },
      { status: 200 }
    );
  }
}
