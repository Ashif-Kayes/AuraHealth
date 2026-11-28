async function runTests() {
  console.log('=== TESTING E-PHARMACY & GENERIC ALTERNATIVES ===');

  // 1. Fetch pharmacy route
  const t0 = Date.now();
  const pageRes = await fetch('http://localhost:3000/pharmacy');
  console.log('GET /pharmacy Status:', pageRes.status, 'Time:', (Date.now() - t0) + 'ms');

  // 2. Fetch medicines
  const medRes = await fetch('http://localhost:3000/api/pharmacy/medicines');
  const medData = await medRes.json();
  console.log('GET /api/pharmacy/medicines Count:', medData.medicines?.length);

  // 3. Test Generic Comparator for various medicines
  const queries = ['Maxpro 20', 'Napa Extra', 'Zimax 500', 'Monas 10', 'Kilbac 500'];
  for (const q of queries) {
    const compRes = await fetch('http://localhost:3000/api/pharmacy/generic-compare?query=' + encodeURIComponent(q));
    const compData = await compRes.json();
    console.log('Comparator [' + q + ']:', {
      generic: compData.genericName,
      brandsCount: compData.totalBrandsCompared,
      cheapest: compData.cheapestBrand?.brandName + ' (৳' + compData.cheapestBrand?.unitPrice + ')',
      maxSavings: compData.maxSavingsPercent + '%'
    });
  }

  // 4. Test Orders API
  const ordRes = await fetch('http://localhost:3000/api/pharmacy/orders');
  console.log('GET /api/pharmacy/orders Status:', ordRes.status);
  const ordData = await ordRes.json();
  console.log('Orders response:', ordData.error || ('Count: ' + ordData.orders?.length));

  console.log('=== ALL TESTS COMPLETED ===');
}

runTests().catch(console.error);

async function testSpeed() {
  const t0 = Date.now();
  await fetch('http://localhost:3000/pharmacy');
  console.log('⚡ Warmed /pharmacy Response Time:', (Date.now() - t0) + 'ms');
}
testSpeed();
