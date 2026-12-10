'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShoppingBag,
  Pill,
  Sparkles,
  Truck,
  CheckCircle2,
  Clock,
  ArrowRight,
  Search,
  Plus,
  Minus,
  Trash2,
  RefreshCw,
  TrendingDown,
  ShieldCheck,
  Phone,
  MapPin,
  FileText,
  DollarSign,
  AlertCircle,
  Building2,
  Info,
  BadgePercent,
  Check,
} from 'lucide-react';
import BackButton from '@/components/BackButton';
import {
  MedicineItem,
  GenericComparisonResult,
  GenericAlternativeItem,
  PharmacyOrderItem,
  PharmacyOrderData,
  PrescriptionData,
  UserSession,
} from '@/lib/types';
import { writeCachedUser } from '@/lib/client-auth-cache';

// 0ms In-Memory Client Cache for Instant UI Switches
const CLIENT_COMPARE_CACHE = new Map<string, any>();

function PharmacyContent() {
  const searchParams = useSearchParams();
  const initialRxId = searchParams.get('rxId');
  const initialCompare = searchParams.get('compare');

  // Main UI Tabs
  const [activeTab, setActiveTab] = useState<'rx-order' | 'generic-comparator' | 'tracking'>('rx-order');

  // User & Data state
  const [user, setUser] = useState<UserSession | null>(null);
  const [prescriptions, setPrescriptions] = useState<PrescriptionData[]>([]);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [orders, setOrders] = useState<PharmacyOrderData[]>([]);
  const [selectedRx, setSelectedRx] = useState<PrescriptionData | null>(null);

  // Cart state
  const [cart, setCart] = useState<PharmacyOrderItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Generic Comparator state
  const [compareQuery, setCompareQuery] = useState(initialCompare || 'Maxpro 20');
  const [comparisonResult, setComparisonResult] = useState<GenericComparisonResult | null>(null);
  const [comparingLoading, setComparingLoading] = useState(false);

  // Store browsing & filter state
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // Checkout modal & form state
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [area, setArea] = useState('Dhanmondi, Dhaka');
  const [pharmacyPartner, setPharmacyPartner] = useState('Lazz Pharma (মডেল ফার্মেসি - ধানমন্ডি শাখা)');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH_ON_DELIVERY' | 'BKASH'>('CASH_ON_DELIVERY');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderSuccessBanner, setOrderSuccessBanner] = useState<string | null>(null);

  // bKash PGW (Payment Gateway) Real Simulation State
  const [bkashModalOpen, setBkashModalOpen] = useState(false);
  const [bkashStep, setBkashStep] = useState<'number' | 'otp' | 'pin' | 'processing' | 'success'>('number');
  const [bkashPhone, setBkashPhone] = useState('');
  const [bkashOtp, setBkashOtp] = useState('');
  const [bkashPin, setBkashPin] = useState('');
  const [bkashTrxId, setBkashTrxId] = useState('');
  const [bkashTimer, setBkashTimer] = useState(59);
  const [bkashAgreed, setBkashAgreed] = useState(true);
  const [bkashError, setBkashError] = useState('');

  // bKash OTP timer countdown
  useEffect(() => {
    let interval: any;
    if (bkashModalOpen && bkashStep === 'otp' && bkashTimer > 0) {
      interval = setInterval(() => {
        setBkashTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [bkashModalOpen, bkashStep, bkashTimer]);

  // Instant SWR Hydration
  useEffect(() => {
    const cachedUser = sessionStorage.getItem('aura_cached_user');
    const cachedMeds = sessionStorage.getItem('aura_cached_medicines');
    const cachedRx = sessionStorage.getItem('aura_cached_prescriptions');
    const cachedOrders = sessionStorage.getItem('aura_cached_pharmacy_orders');

    if (cachedUser) {
      try {
        const u = JSON.parse(cachedUser);
        setUser(u);
        setPatientName(u.name || '');
        setPatientPhone(u.phone || '01712-345678');
      } catch (e) {}
    }
    if (cachedMeds) {
      try { setMedicines(JSON.parse(cachedMeds)); } catch (e) {}
    }
    if (cachedRx) {
      try { setPrescriptions(JSON.parse(cachedRx)); } catch (e) {}
    }
    if (cachedOrders) {
      try { setOrders(JSON.parse(cachedOrders)); } catch (e) {}
    }

    // Parallel background fetch
    Promise.all([
      fetch('/api/auth/me'),
      fetch('/api/pharmacy/medicines'),
      fetch('/api/prescriptions'),
      fetch('/api/pharmacy/orders'),
    ])
      .then(async ([userRes, medRes, rxRes, ordRes]) => {
        const [userData, medData, rxData, ordData] = await Promise.all([
          userRes.json(),
          medRes.json(),
          rxRes.json(),
          ordRes.json(),
        ]);

        if (userData.user) {
          setUser(userData.user);
          setPatientName(userData.user.name || '');
          if (userData.user.phone) setPatientPhone(userData.user.phone);
          writeCachedUser(userData.user);
        }

        if (medData.medicines) {
          setMedicines(medData.medicines);
          sessionStorage.setItem('aura_cached_medicines', JSON.stringify(medData.medicines));
        }

        if (rxData.prescriptions) {
          setPrescriptions(rxData.prescriptions);
          sessionStorage.setItem('aura_cached_prescriptions', JSON.stringify(rxData.prescriptions));

          // If rxId was in query param, auto-select it
          if (initialRxId) {
            const matched = rxData.prescriptions.find((p: PrescriptionData) => p.id === initialRxId);
            if (matched) {
              setSelectedRx(matched);
              handleLoadRxToCart(matched, medData.medicines || medicines);
            }
          }
        }

        if (ordData.orders) {
          setOrders(ordData.orders);
          sessionStorage.setItem('aura_cached_pharmacy_orders', JSON.stringify(ordData.orders));
        }
      })
      .catch((err) => console.error('Pharmacy data loading error:', err));
  }, [initialRxId]);

  // Preload popular comparison queries into memory for 0ms instant click response
  useEffect(() => {
    const popularPills = [
      'Maxpro 20',
      'Napa Extra',
      'Zimax 500',
      'Monas 10',
      'Kilbac 500',
      'Fexo 120',
      'Comet 500',
    ];

    popularPills.forEach((pill) => {
      fetch(`/api/pharmacy/generic-compare?query=${encodeURIComponent(pill)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data && data.success) {
            CLIENT_COMPARE_CACHE.set(pill.toLowerCase(), data);
            if (data.referenceMedicine?.brandName) {
              CLIENT_COMPARE_CACHE.set(data.referenceMedicine.brandName.toLowerCase(), data);
            }
          }
        })
        .catch(() => {});
    });
  }, []);

  // Run comparator if initialCompare is provided
  useEffect(() => {
    if (initialCompare) {
      setActiveTab('generic-comparator');
      handleRunComparison(initialCompare);
    } else {
      handleRunComparison('Maxpro 20');
    }
  }, [initialCompare]);

  // Comparator fetcher with 0ms Instant Response
  const handleRunComparison = async (queryToSearch: string) => {
    const q = queryToSearch.trim();
    if (!q) return;

    const cacheKey = q.toLowerCase();

    // 0ms Instant Response from Client Cache!
    if (CLIENT_COMPARE_CACHE.has(cacheKey)) {
      setComparisonResult(CLIENT_COMPARE_CACHE.get(cacheKey));
      setComparingLoading(false);
      return;
    }

    try {
      setComparingLoading(true);
      const res = await fetch(`/api/pharmacy/generic-compare?query=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (data.success) {
        CLIENT_COMPARE_CACHE.set(cacheKey, data);
        if (data.referenceMedicine?.brandName) {
          CLIENT_COMPARE_CACHE.set(data.referenceMedicine.brandName.toLowerCase(), data);
        }
        setComparisonResult(data);
      } else {
        setComparisonResult(null);
      }
    } catch (e) {
      console.error('Comparison error:', e);
    } finally {
      setComparingLoading(false);
    }
  };

  // Add prescription medicines directly to cart (1-Click Order)
  const handleLoadRxToCart = (rx: PrescriptionData, catalogMeds: MedicineItem[]) => {
    let parsedMeds: any[] = [];
    try {
      parsedMeds = typeof rx.medicines === 'string' ? JSON.parse(rx.medicines) : rx.medicines;
    } catch (e) {
      parsedMeds = [];
    }

    if (!parsedMeds || parsedMeds.length === 0) {
      alert('এই প্রেসক্রিপশনে কোনো ঔষধের তালিকা পাওয়া যায়নি।');
      return;
    }

    const newCartItems: PharmacyOrderItem[] = [];

    parsedMeds.forEach((m) => {
      const medName = m.name || '';
      // Find matching item in catalog
      const matchedCatalog = catalogMeds.find(
        (c) =>
          c.brandName.toLowerCase().includes(medName.toLowerCase().replace(/tab|tablet|cap|capsule/gi, '').trim()) ||
          medName.toLowerCase().includes(c.brandName.toLowerCase())
      );

      const unitPrice = matchedCatalog ? matchedCatalog.stripPrice : 100.0;
      const strength = matchedCatalog ? matchedCatalog.strength : (m.dosage || 'Standard');
      const genericName = matchedCatalog ? matchedCatalog.genericName : 'Prescribed Generic';

      newCartItems.push({
        medicineId: matchedCatalog ? matchedCatalog.id : `rx-item-${Math.random()}`,
        brandName: matchedCatalog ? matchedCatalog.brandName : medName,
        genericName,
        strength,
        quantity: 1, // 1 strip
        unitPrice,
        totalPrice: unitPrice,
        isGenericSwapped: false,
        originalBrand: matchedCatalog ? matchedCatalog.brandName : medName,
        savings: 0,
      });
    });

    setCart(newCartItems);
    setSelectedRx(rx);
    setCartDrawerOpen(true);
    setOrderSuccessBanner(`প্রেসক্রিপশনের ${newCartItems.length} টি ঔষধ কার্টে যোগ করা হয়েছে!`);
    setTimeout(() => setOrderSuccessBanner(null), 5000);
  };

  // Add regular medicine item from store to cart
  const handleAddToCart = (med: MedicineItem) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.medicineId === med.id);
      if (existing) {
        return prev.map((item) =>
          item.medicineId === med.id
            ? { ...item, quantity: item.quantity + 1, totalPrice: (item.quantity + 1) * item.unitPrice }
            : item
        );
      } else {
        return [
          ...prev,
          {
            medicineId: med.id,
            brandName: med.brandName,
            genericName: med.genericName,
            strength: med.strength,
            quantity: 1,
            unitPrice: med.stripPrice,
            totalPrice: med.stripPrice,
            isGenericSwapped: false,
            originalBrand: med.brandName,
            savings: 0,
          },
        ];
      }
    });
    setCartDrawerOpen(true);
  };

  // Swap item in cart to a cost-effective generic alternative
  const handleSwapToGeneric = (alt: GenericAlternativeItem, targetCartIndex?: number) => {
    if (cart.length === 0) {
      // If cart is empty, simply add the generic item
      setCart([
        {
          medicineId: alt.id,
          brandName: alt.brandName,
          genericName: alt.genericName,
          strength: alt.strength,
          quantity: 1,
          unitPrice: alt.stripPrice,
          totalPrice: alt.stripPrice,
          isGenericSwapped: true,
          originalBrand: comparisonResult?.referenceMedicine?.brandName || alt.brandName,
          savings: alt.stripSavingsVsReference || 0,
        },
      ]);
      setCartDrawerOpen(true);
      return;
    }

    // Try to find if the reference brand is in the cart
    const refBrand = comparisonResult?.referenceMedicine?.brandName;
    const itemIndex =
      targetCartIndex !== undefined
        ? targetCartIndex
        : cart.findIndex((i) => i.genericName === alt.genericName || (refBrand && i.brandName === refBrand));

    if (itemIndex >= 0) {
      const oldItem = cart[itemIndex];
      const savingsPerStrip = Math.max(0, oldItem.unitPrice - alt.stripPrice);
      const newItems = [...cart];
      newItems[itemIndex] = {
        medicineId: alt.id,
        brandName: alt.brandName,
        genericName: alt.genericName,
        strength: alt.strength,
        quantity: oldItem.quantity,
        unitPrice: alt.stripPrice,
        totalPrice: alt.stripPrice * oldItem.quantity,
        isGenericSwapped: true,
        originalBrand: oldItem.originalBrand || oldItem.brandName,
        savings: savingsPerStrip * oldItem.quantity,
      };
      setCart(newItems);
      setOrderSuccessBanner(
        `সফলভাবে ${oldItem.brandName} পরিবর্তন করে সাশ্রয়ী ${alt.brandName}-এ রূপান্তর করা হয়েছে! প্রতি পাতায় ৳${savingsPerStrip} সাশ্রয়।`
      );
      setTimeout(() => setOrderSuccessBanner(null), 6000);
      setCartDrawerOpen(true);
    } else {
      // Just add to cart
      setCart((prev) => [
        ...prev,
        {
          medicineId: alt.id,
          brandName: alt.brandName,
          genericName: alt.genericName,
          strength: alt.strength,
          quantity: 1,
          unitPrice: alt.stripPrice,
          totalPrice: alt.stripPrice,
          isGenericSwapped: true,
          originalBrand: refBrand || alt.brandName,
          savings: alt.stripSavingsVsReference || 0,
        },
      ]);
      setCartDrawerOpen(true);
    }
  };

  // Adjust Cart Quantity
  const handleUpdateQuantity = (index: number, delta: number) => {
    setCart((prev) => {
      const updated = [...prev];
      const newQty = updated[index].quantity + delta;
      if (newQty <= 0) {
        return updated.filter((_, i) => i !== index);
      }
      updated[index] = {
        ...updated[index],
        quantity: newQty,
        totalPrice: newQty * updated[index].unitPrice,
        savings: updated[index].savings ? (updated[index].savings! / updated[index].quantity) * newQty : 0,
      };
      return updated;
    });
  };

  const handleRemoveFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  // Calculations
  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.totalPrice, 0);
  }, [cart]);

  const cartTotalSavings = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.savings || 0), 0);
  }, [cart]);

  // Execute final order in database
  const executeFinalOrder = async (customTrxId?: string) => {
    try {
      setPlacingOrder(true);
      const finalNote = customTrxId
        ? (deliveryNote ? `${deliveryNote} | bKash TrxID: ${customTrxId}` : `bKash TrxID: ${customTrxId}`)
        : deliveryNote;

      const res = await fetch('/api/pharmacy/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName,
          patientPhone,
          deliveryAddress,
          area,
          pharmacyPartner,
          items: cart,
          paymentMethod,
          prescriptionId: selectedRx ? selectedRx.id : null,
          deliveryNote: finalNote,
        }),
      });

      const data = await res.json();
      if (res.ok && data.order) {
        setOrders((prev) => [data.order, ...prev]);
        sessionStorage.setItem('aura_cached_pharmacy_orders', JSON.stringify([data.order, ...orders]));
        setCart([]);
        setCheckoutModalOpen(false);
        setCartDrawerOpen(false);
        setActiveTab('tracking');
        setOrderSuccessBanner(
          `অভিনন্দন! আপনার ঔষধ ডেলিভারি অর্ডার (${data.order.orderNumber}) সফলভাবে গৃহীত হয়েছে। ২৪ ঘণ্টার মধ্যে পৌঁছে যাবে।`
        );
        setTimeout(() => setOrderSuccessBanner(null), 8000);
      } else {
        alert(data.error || 'অর্ডার করতে সমস্যা হয়েছে।');
      }
    } catch (err) {
      console.error('Order error:', err);
      alert('নেটওয়ার্ক ত্রুটি। আবার চেষ্টা করুন।');
    } finally {
      setPlacingOrder(false);
    }
  };

  // Place Order / Launch bKash
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName || !patientPhone || !deliveryAddress) {
      alert('অনুগ্রহ করে নাম, ফোন নম্বর ও পূর্ণ ডেলিভারি ঠিকানা পূরণ করুন।');
      return;
    }
    if (cart.length === 0) {
      alert('আপনার কার্ট খালি। অন্তত একটি ঔষধ যোগ করুন।');
      return;
    }

    if (paymentMethod === 'BKASH') {
      // Launch Official bKash PGW Simulator
      setCheckoutModalOpen(false);
      setBkashPhone(patientPhone || '01712-345678');
      setBkashStep('number');
      setBkashOtp('');
      setBkashPin('');
      setBkashError('');
      setBkashTimer(59);
      setBkashModalOpen(true);
      return;
    }

    // Cash on delivery
    await executeFinalOrder();
  };

  // bKash PGW Step Handlers
  const handleBkashNumberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDigits = bkashPhone.replace(/\D/g, '');
    if (cleanDigits.length < 11) {
      setBkashError('অনুগ্রহ করে সঠিক ১১ ডিজিটের বিকাশ একাউন্ট নম্বর দিন');
      return;
    }
    if (!bkashAgreed) {
      setBkashError('অনুগ্রহ করে টার্মস অ্যান্ড কন্ডিশনসে সম্মতি দিন');
      return;
    }
    setBkashError('');
    setBkashStep('otp');
    setBkashTimer(59);
  };

  const handleBkashOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkashOtp || bkashOtp.trim().length < 4) {
      setBkashError('অনুগ্রহ করে ভেরিফিকেশন কোড (OTP) লিখুন (যেমন: 123456)');
      return;
    }
    setBkashError('');
    setBkashStep('pin');
  };

  const handleBkashPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkashPin || bkashPin.length < 5) {
      setBkashError('অনুগ্রহ করে আপনার ৫-সংখ্যার বিকাশ পিন দিন');
      return;
    }
    setBkashError('');
    setBkashStep('processing');

    setTimeout(() => {
      const generatedTrxId = 'BK' + Math.random().toString(36).substring(2, 10).toUpperCase();
      setBkashTrxId(generatedTrxId);
      setBkashStep('success');

      // Finalize database record
      executeFinalOrder(generatedTrxId);

      // Close modal after showing success
      setTimeout(() => {
        setBkashModalOpen(false);
      }, 2500);
    }, 1800);
  };

  // Filtered store catalog
  const filteredMedicines = useMemo(() => {
    return medicines.filter((m) => {
      const matchesCategory = selectedCategory === 'ALL' || m.category === selectedCategory;
      const matchesSearch =
        !searchFilter ||
        m.brandName.toLowerCase().includes(searchFilter.toLowerCase()) ||
        m.genericName.toLowerCase().includes(searchFilter.toLowerCase()) ||
        m.manufacturer.toLowerCase().includes(searchFilter.toLowerCase()) ||
        m.indicationBn.toLowerCase().includes(searchFilter.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [medicines, selectedCategory, searchFilter]);

  // Delivery status step helper
  const getStepProgress = (status: string) => {
    switch (status) {
      case 'ORDERED':
        return 1;
      case 'PACKING':
        return 2;
      case 'OUT_FOR_DELIVERY':
        return 3;
      case 'DELIVERED':
        return 4;
      default:
        return 1;
    }
  };

  // Simulate advancing delivery status
  const [autoSimulatingOrderId, setAutoSimulatingOrderId] = useState<string | null>(null);

  const startAutoSimulation = (orderId: string, currentStatus?: string) => {
    if (autoSimulatingOrderId === orderId) {
      setAutoSimulatingOrderId(null);
    } else {
      setAutoSimulatingOrderId(orderId);
    }
  };

  const handleUpdateDeliveryStatus = async (orderId: string, targetStatus: string) => {
    try {
      const res = await fetch('/api/pharmacy/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, newStatus: targetStatus }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
      }
    } catch (e) {
      console.error('Status advance error:', e);
    }
  };

  const handleAdvanceStatus = async (orderId: string, currentStatus: string) => {
    const nextMap: Record<string, string> = {
      ORDERED: 'PACKING',
      PACKING: 'OUT_FOR_DELIVERY',
      OUT_FOR_DELIVERY: 'DELIVERED',
    };
    const nextStatus = nextMap[currentStatus];
    if (nextStatus) {
      await handleUpdateDeliveryStatus(orderId, nextStatus);
    }
  };

  // Auto-simulation interval for supervisor demonstration
  useEffect(() => {
    let timeout: any;
    if (autoSimulatingOrderId) {
      const currentOrder = orders.find((o) => o.id === autoSimulatingOrderId);
      if (currentOrder) {
        if (currentOrder.deliveryStatus === 'DELIVERED') {
          setAutoSimulatingOrderId(null);
        } else {
          timeout = setTimeout(() => {
            const nextMap: Record<string, string> = {
              ORDERED: 'PACKING',
              PACKING: 'OUT_FOR_DELIVERY',
              OUT_FOR_DELIVERY: 'DELIVERED',
            };
            const next = nextMap[currentOrder.deliveryStatus];
            if (next) {
              handleUpdateDeliveryStatus(autoSimulatingOrderId, next);
            }
          }, 3500);
        }
      }
    }
    return () => clearTimeout(timeout);
  }, [autoSimulatingOrderId, orders]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>

      {/* Hero Banner */}
      <div className="p-6 sm:p-8 rounded-3xl glass-card border border-white/10 bg-slate-900/60 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-emerald-500/10 via-cyan-500/10 to-transparent blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <Truck className="w-3 h-3" />
                ২৪ ঘণ্টা এক্সপ্রেস হোম ডেলিভারি
              </span>
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center gap-1">
                <BadgePercent className="w-3 h-3" />
                সাশ্রয়ী জেনেরিক বিকল্প (Save up to 25%)
              </span>
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                মডেল ফার্মেসি ও ক্যাশ অন ডেলিভারি
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              ফার্মেসি ও ঔষধ হোম ডেলিভারি <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">(E-Pharmacy & Generic Meds)</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-2xl leading-relaxed">
              ডাক্তারের ই-প্রেসক্রিপশন থেকে সরাসরি ১-ক্লিকে ঔষধ কার্টে যোগ করে অর্ডার করুন অথবা একই জেনেরিক ফর্মুলেশনের কমদামী বিশ্বস্ত বিকল্প ব্র্যান্ড খুঁজে নিয়ে চিকিৎসা খরচ সাশ্রয় করুন।
            </p>
          </div>

          {/* Floating Cart Button */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCartDrawerOpen(true)}
              className="relative flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all"
            >
              <ShoppingBag className="w-5 h-5" />
              <span>কার্ট ({cart.length})</span>
              {cartSubtotal > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-slate-950 text-emerald-400 text-xs font-mono">
                  ৳{cartSubtotal.toFixed(0)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 pt-6 border-t border-white/10 overflow-x-auto">
          <button
            onClick={() => setActiveTab('rx-order')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'rx-order'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>১. প্রেসক্রিপশন থেকে সরাসরি অর্ডার (1-Click Rx Order)</span>
          </button>

          <button
            onClick={() => setActiveTab('generic-comparator')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'generic-comparator'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>২. জেনেরিক বিকল্প ও দাম যাচাই (Generic Comparator)</span>
          </button>

          <button
            onClick={() => setActiveTab('tracking')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'tracking'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>৩. লাইভ ডেলিভারি ট্র্যাকার ({orders.length})</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {orderSuccessBanner && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            <span>{orderSuccessBanner}</span>
          </div>
          <button
            onClick={() => setOrderSuccessBanner(null)}
            className="text-slate-400 hover:text-white text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 1: 1-Click Prescription Order & Pharmacy Catalog */}
      {/* ============================================================ */}
      {activeTab === 'rx-order' && (
        <div className="space-y-6">
          {/* Section: 1-Click From Doctor Prescriptions */}
          <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/50">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                    <FileText className="w-4 h-4" />
                  </span>
                  <h2 className="text-base font-bold text-white">
                    আপনার ডিজিটাল প্রেসক্রিপশন সমূহ (ই-প্রেসক্রিপশন থেকে ১-ক্লিক অর্ডার)
                  </h2>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  ডাক্তার কর্তৃক লিখিত প্রেসক্রিপশন বেছে নিন এবং ১-ক্লিকে সব ঔষধ ডেলিভারি কার্টে যোগ করুন।
                </p>
              </div>
              <Link
                href="/prescriptions"
                prefetch={true}
                className="text-xs text-cyan-400 hover:underline flex items-center gap-1 font-semibold active:opacity-75 cursor-pointer"
              >
                <span>সব প্রেসক্রিপশন দেখুন</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {prescriptions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prescriptions.map((rx) => {
                  let medsList: any[] = [];
                  try {
                    medsList = typeof rx.medicines === 'string' ? JSON.parse(rx.medicines) : rx.medicines;
                  } catch (e) {
                    medsList = [];
                  }

                  const doctorName = rx.doctor?.user?.name || rx.doctor?.specialization || 'Consultant Physician';
                  const isSelected = selectedRx?.id === rx.id;

                  return (
                    <div
                      key={rx.id}
                      className={`p-5 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-emerald-950/30 border-emerald-500/40 shadow-lg shadow-emerald-500/10'
                          : 'bg-white/5 border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <span className="text-[10px] text-emerald-400 font-mono font-bold uppercase">
                            E-PRESCRIPTION #{rx.id.slice(0, 8)}
                          </span>
                          <h3 className="text-sm font-bold text-white mt-0.5">{doctorName}</h3>
                          <span className="text-[11px] text-slate-400">
                            {rx.doctor?.degrees || 'MBBS, FCPS'} • BMDC: {rx.doctor?.bmdcRegNum || 'VERIFIED'}
                          </span>
                        </div>
                        <span className="text-[10px] px-2 py-1 rounded-full bg-slate-800 text-slate-300 font-medium">
                          {new Date(rx.createdAt).toLocaleDateString('bn-BD')}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5 my-3">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                          প্রেসক্রিপশনের ডায়াগনোসিস: <strong className="text-white">{rx.diagnosis}</strong>
                        </span>
                        <div className="space-y-1 mt-2">
                          {medsList.map((m, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs text-slate-300 py-0.5 border-b border-white/5 last:border-0">
                              <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                                <Pill className="w-3 h-3 text-emerald-400 shrink-0" />
                                {m.name} {m.dosage ? `(${m.dosage})` : ''}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono">
                                {m.frequency || '1+0+1'} • {m.duration || '7 days'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={() => handleLoadRxToCart(rx, medicines)}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-bold hover:brightness-110 shadow-md shadow-emerald-500/20 transition-all"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>সব ঔষধ কার্টে যোগ করুন (1-Click Order)</span>
                        </button>
                        <button
                          onClick={() => {
                            if (medsList[0]?.name) {
                              setCompareQuery(medsList[0].name);
                              setActiveTab('generic-comparator');
                              handleRunComparison(medsList[0].name);
                            }
                          }}
                          className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold transition-all flex items-center gap-1"
                          title="এই প্রেসক্রিপশনের ঔষধের কমদামী বিকল্প যাচাই করুন"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>বিকল্প যাচাই</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/5">
                কোনো ই-প্রেসক্রিপশন পাওয়া যায়নি। নিচের স্টোর থেকে সরাসরি প্রয়োজনীয় ঔষধ সার্চ করে অর্ডার করতে পারেন।
              </div>
            )}
          </div>

          {/* Section: Direct Pharmacy Store & Catalog */}
          <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/50 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Pill className="w-4 h-4 text-emerald-400" />
                  মডেল ফার্মেসি ক্যাটালগ (Browse Genuine Medicines)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  বাংলাদেশ ড্রাগ অ্যাডমিনিস্ট্রেশন (DGDA) অনুমোদিত অরিজিনাল ঔষধ সংগ্রহ।
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="ঔষধ বা জেনেরিক নাম খুঁজুন..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-950/60 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { key: 'ALL', label: 'সব ঔষধ (All)' },
                { key: 'Fever & Pain', label: 'জ্বর ও ব্যথা (Fever & Pain)' },
                { key: 'Gastric & Acidity', label: 'গ্যাস্ট্রিক ও এসিডিটি (Gastric)' },
                { key: 'Antibiotics', label: 'অ্যান্টিবায়োটিক (Antibiotics)' },
                { key: 'Asthma & Allergy', label: 'শ্বাসকষ্ট ও অ্যালার্জি (Asthma)' },
                { key: 'Cardiovascular', label: 'হার্ট ও কোলেস্টেরল' },
                { key: 'Diabetes', label: 'ডায়াবেটিস নিয়ন্ত্রণ' },
              ].map((c) => (
                <button
                  key={c.key}
                  onClick={() => setSelectedCategory(c.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    selectedCategory === c.key
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Medicine Items Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMedicines.map((med) => (
                <div
                  key={med.id}
                  className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-emerald-500/30 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-white">{med.brandName}</h4>
                          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-slate-800 text-cyan-300">
                            {med.strength}
                          </span>
                        </div>
                        <span className="text-[11px] text-emerald-400/90 font-medium block">
                          {med.genericName}
                        </span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                        {med.dosageForm}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-1 mb-2">
                      <Building2 className="w-3 h-3 text-slate-500" />
                      <span>{med.manufacturer}</span>
                    </div>

                    <p className="text-[11px] text-slate-300 line-clamp-2 mb-3 bg-slate-950/40 p-2 rounded-lg border border-white/5">
                      {med.indicationBn}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between mb-3 pt-2 border-t border-white/5">
                      <div>
                        <span className="text-base font-extrabold text-emerald-400 font-mono">
                          ৳{med.stripPrice.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-1">/ পাতা ({med.stripSize} টি)</span>
                      </div>
                      <span className="text-[10px] text-slate-500">
                        প্রতি পিস ৳{med.unitPrice.toFixed(2)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleAddToCart(med)}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-all shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>কার্টে যোগ করুন</span>
                      </button>

                      <button
                        onClick={() => {
                          setCompareQuery(med.brandName);
                          setActiveTab('generic-comparator');
                          handleRunComparison(med.brandName);
                        }}
                        className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 text-xs font-semibold transition-all"
                        title="একই জেনেরিকের কমদামী ব্র্যান্ডের দাম তুলনা করুন"
                      >
                        <Sparkles className="w-3 h-3 text-amber-300" />
                        <span>বিকল্প যাচাই</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredMedicines.length === 0 && (
              <div className="p-8 text-center rounded-2xl bg-white/[0.03] border border-dashed border-white/10 space-y-2.5">
                <p className="text-sm font-semibold text-slate-300">
                  দুঃখিত, &ldquo;{searchFilter || selectedCategory}&rdquo; অনুযায়ী কোনো ঔষধ পাওয়া যায়নি।
                </p>
                <button
                  onClick={() => {
                    setSearchFilter('');
                    setSelectedCategory('ALL');
                  }}
                  className="px-4 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold hover:bg-emerald-500/30 transition-colors"
                >
                  সব ঔষধ দেখুন (Reset Filter)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: Generic Comparator & Medicine Price Checker */}
      {/* ============================================================ */}
      {activeTab === 'generic-comparator' && (
        <div className="space-y-6">
          <div className="p-6 sm:p-8 rounded-3xl glass-card border border-white/10 bg-slate-900/60 space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                  <Sparkles className="w-5 h-5" />
                </span>
                <h2 className="text-xl font-extrabold text-white">
                  স্মার্ট জেনেরিক বিকল্প ও দাম যাচাইকারী (Generic Medicine Comparator)
                </h2>
              </div>
              <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                প্রেসক্রাইব করা ঔষধের দাম বেশি হলে একই রাসায়নিক উপাদানের বিশ্বস্ত ও সাশ্রয়ী বিকল্প ব্র্যান্ড বেছে নিয়ে প্রতি কোর্সে ১৫% থেকে ২৫% পর্যন্ত ওষুধ খরচ বাঁচান।
              </p>
            </div>

            {/* Search and Quick Compare Pills */}
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleRunComparison(compareQuery);
                }}
                className="flex items-center gap-3"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="ঔষধের নাম লিখুন (যেমন: Napa Extra, Maxpro 20, Zimax 500, Monas 10, Kilbac 500)..."
                    value={compareQuery}
                    onChange={(e) => setCompareQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/80 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={comparingLoading}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-emerald-500 text-slate-950 font-bold text-xs sm:text-sm hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all shrink-0 flex items-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${comparingLoading ? 'animate-spin' : ''}`} />
                  <span>বিকল্প তুলনা করুন</span>
                </button>
              </form>

              {/* Quick Preset Pills */}
              <div className="flex items-center gap-2 overflow-x-auto text-xs text-slate-400">
                <span className="shrink-0 font-medium">জনপ্রিয় উদাহরণ:</span>
                {[
                  'Maxpro 20 (গ্যাস্ট্রিক)',
                  'Napa Extra (জ্বর-ব্যথা)',
                  'Zimax 500 (অ্যান্টিবায়োটিক)',
                  'Monas 10 (শ্বাসকষ্ট)',
                  'Kilbac 500 (ইনফেকশন)',
                  'Fexo 120 (অ্যালার্জি)',
                  'Comet 500 (ডায়াবেটিস)',
                ].map((item) => {
                  const queryText = item.split(' ')[0] + ' ' + (item.split(' ')[1] || '');
                  return (
                    <button
                      key={item}
                      onClick={() => {
                        setCompareQuery(queryText);
                        handleRunComparison(queryText);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 font-mono text-[11px] whitespace-nowrap transition-colors border border-white/5"
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comparison Results Card */}
            {comparisonResult && comparisonResult.success && comparisonResult.alternatives?.length > 0 ? (
              <div className="space-y-6 pt-4 border-t border-white/10">
                {/* Highlight Summary Card */}
                <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900/60 to-cyan-950/40 border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                        মূল সক্রিয় রাসায়নিক ফর্মুলেশন:
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold">
                        {comparisonResult.genericName} ({comparisonResult.strength})
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      মোট <strong>{comparisonResult.totalBrandsCompared} টি নামকরা ফার্মাসিউটিক্যাল ব্র্যান্ড</strong> একই উপাদান ও পাওয়ারে তৈরি করে।
                    </p>
                  </div>

                  {comparisonResult.maxSavingsPercent && comparisonResult.maxSavingsPercent > 0 ? (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                      <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
                        <TrendingDown className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-xs text-emerald-300 font-bold block">
                          সর্বোচ্চ সাশ্রয় সম্ভব:
                        </span>
                        <span className="text-lg font-extrabold text-emerald-400 font-mono">
                          {comparisonResult.maxSavingsPercent}% কম খরচে!
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Side-by-Side Brand Comparison Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-4">ব্র্যান্ড ও প্রস্তুতকারক</th>
                        <th className="py-3 px-4">ফর্মুলেশন ও পাওয়ার</th>
                        <th className="py-3 px-4">প্রতি পিসের দাম</th>
                        <th className="py-3 px-4">প্রতি পাতার দাম</th>
                        <th className="py-3 px-4">খরচের তুলনা / সাশ্রয়</th>
                        <th className="py-3 px-4 text-right">পদক্ষেপ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs">
                      {comparisonResult.alternatives.map((alt) => {
                        return (
                          <tr
                            key={alt.id}
                            className={`transition-colors ${
                              alt.isCheapest
                                ? 'bg-emerald-950/20 hover:bg-emerald-950/30'
                                : alt.isReference
                                ? 'bg-cyan-950/20 hover:bg-cyan-950/30'
                                : 'hover:bg-white/5'
                            }`}
                          >
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-extrabold text-white text-sm">{alt.brandName}</span>
                                    {alt.isCheapest && (
                                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-500 text-slate-950 shadow-sm">
                                        সেরা সাশ্রয়ী (Lowest Price)
                                      </span>
                                    )}
                                    {alt.isReference && (
                                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                        সার্চকৃত ব্র্যান্ড
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-400 block mt-0.5">
                                    {alt.manufacturer}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 px-4 text-slate-300">
                              <span className="font-mono text-emerald-400 font-semibold">{alt.strength}</span>
                              <span className="text-[10px] text-slate-400 block">{alt.dosageForm}</span>
                            </td>

                            <td className="py-4 px-4 font-mono font-bold text-slate-200">
                              ৳{alt.unitPrice.toFixed(2)}
                            </td>

                            <td className="py-4 px-4 font-mono font-extrabold text-white">
                              ৳{alt.stripPrice.toFixed(2)}
                              <span className="text-[10px] text-slate-400 font-normal ml-1">
                                ({alt.stripSize} টি)
                              </span>
                            </td>

                            <td className="py-4 px-4">
                              {alt.savingsPercentVsReference > 0 ? (
                                <span className="inline-flex items-center gap-1 text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                                  <TrendingDown className="w-3.5 h-3.5" />
                                  <span>{alt.savingsPercentVsReference}% সাশ্রয় (৳{alt.stripSavingsVsReference} কম)</span>
                                </span>
                              ) : alt.isCheapest ? (
                                <span className="text-emerald-400 font-semibold text-[11px]">
                                  মার্কেটের সর্বনিম্ন রেট
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">স্ট্যান্ডার্ড মূল্য</span>
                              )}
                            </td>

                            <td className="py-4 px-4 text-right">
                              <button
                                onClick={() => handleSwapToGeneric(alt)}
                                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 shadow-sm ${
                                  alt.isCheapest
                                    ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-emerald-500/20'
                                    : 'bg-white/10 hover:bg-emerald-500 hover:text-slate-950 text-white'
                                }`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>কার্টে যোগ / রূপান্তর</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Educational Banner for Patients */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/5 flex items-start gap-3">
                  <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-300 space-y-1">
                    <p className="font-bold text-white">
                      💡 রোগীরা কেন জেনেরিক বিকল্পে নিশ্চিন্ত থাকতে পারেন?
                    </p>
                    <p className="text-slate-400 leading-relaxed">
                      বাংলাদেশ ঔষধ প্রশাসন (DGDA) কর্তৃক অনুমোদিত প্রতিটি ব্র্যান্ডের সক্রিয় রাসায়নিক উপাদান (Active Pharmaceutical Ingredient - API) সম্পূর্ণ একই স্ট্যান্ডার্ডে পরীক্ষিত হয়। যেমন: <em>Napa, Ace, Fast</em> সবার মধ্যেই ৫০০ মিলিগ্রাম খাঁটি প্যারাসিটামল থাকে। তাই জেনেরিক বিকল্প বেছে নিলে চিকিৎসার গুণগত মান ১০০% অটুট রেখেই খরচ উল্লেখযোগ্যভাবে কমানো সম্ভব।
                    </p>
                  </div>
                </div>
              </div>
            ) : comparisonResult && !comparingLoading ? (
              <div className="p-8 text-center bg-white/5 rounded-2xl border border-white/5 text-xs text-slate-400">
                &ldquo;{compareQuery}&rdquo;-এর জন্য কোনো বিকল্প ব্র্যান্ড পাওয়া যায়নি। অনুগ্রহ করে সঠিক ব্র্যান্ডের নাম বা জেনেরিক নাম লিখুন।
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: Live Delivery Tracking & Past Orders */}
      {/* ============================================================ */}
      {activeTab === 'tracking' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Truck className="w-5 h-5 text-emerald-400" />
                  ঔষধ হোম ডেলিভারি ট্র্যাকিং ও অর্ডার হিস্ট্রি (Live Delivery Status)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  আপনার ঠিকানায় প্রেরিত ঔষধের বর্তমান অবস্থান ও ফার্মেসি প্যাকেজিং স্ট্যাটাস পর্যবেক্ষণ করুন।
                </p>
              </div>

              <button
                onClick={() => {
                  fetch('/api/pharmacy/orders')
                    .then((r) => r.json())
                    .then((d) => {
                      if (d.orders) {
                        setOrders(d.orders);
                        sessionStorage.setItem('aura_cached_pharmacy_orders', JSON.stringify(d.orders));
                      }
                    });
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white font-semibold transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>রিফ্রেশ</span>
              </button>
            </div>

            {orders.length > 0 ? (
              <div className="space-y-6">
                {orders.map((order) => {
                  const currentStep = getStepProgress(order.deliveryStatus);
                  let items: PharmacyOrderItem[] = [];
                  try {
                    items = typeof order.itemsJson === 'string' ? JSON.parse(order.itemsJson) : order.itemsJson;
                  } catch (e) {
                    items = [];
                  }

                  return (
                    <div
                      key={order.id}
                      className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-6"
                    >
                      {/* Order Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-white font-mono">
                              #{order.orderNumber}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                order.deliveryStatus === 'DELIVERED'
                                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 animate-pulse'
                              }`}
                            >
                              {order.deliveryStatus === 'ORDERED' && 'অর্ডার গৃহীত হয়েছে'}
                              {order.deliveryStatus === 'PACKING' && 'ফার্মেসিতে প্যাক করা হচ্ছে'}
                              {order.deliveryStatus === 'OUT_FOR_DELIVERY' && 'রাইডার ডেলিভারির উদ্দেশ্যে রওনা হয়েছে'}
                              {order.deliveryStatus === 'DELIVERED' && 'হোম ডেলিভারি সম্পন্ন'}
                            </span>
                          </div>
                          <span className="text-xs text-slate-400 mt-1 block">
                            অর্ডারের তারিখ: {new Date(order.createdAt).toLocaleString('bn-BD')} • পার্টনার: {order.pharmacyPartner}
                          </span>
                        </div>

                        <div className="text-right sm:text-right">
                          <span className="text-xs text-slate-400 block">মোট প্রদেয় মূল্য:</span>
                          <span className="text-lg font-extrabold text-emerald-400 font-mono">
                            ৳{order.totalAmount.toFixed(2)}
                          </span>
                          <div className="text-[11px] mt-1 flex flex-col items-end">
                            {order.paymentMethod === 'BKASH' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-bold border border-pink-500/30 text-[10px]">
                                <span>💳 বিকাশ অনলাইন (পরিশোধিত)</span>
                                {order.deliveryNote && order.deliveryNote.includes('bKash TrxID:') && (
                                  <span className="font-mono text-white font-bold ml-1">
                                    [{order.deliveryNote.split('bKash TrxID:')[1]?.trim()}]
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold text-[10px]">
                                💵 ক্যাশ অন ডেলিভারি
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 4-Step Visual Stepper */}
                      <div className="py-2">
                        <div className="grid grid-cols-4 gap-2 relative">
                          {/* Step 1 */}
                          <div className="flex flex-col items-center text-center">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs mb-2 transition-all ${
                                currentStep >= 1
                                  ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-500/20'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {currentStep > 1 ? <Check className="w-5 h-5" /> : '১'}
                            </div>
                            <span className="text-xs font-bold text-white">অর্ডার কনফার্ম</span>
                            <span className="text-[10px] text-slate-400">প্রেসক্রিপশন ভেরিফাইড</span>
                          </div>

                          {/* Step 2 */}
                          <div className="flex flex-col items-center text-center">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs mb-2 transition-all ${
                                currentStep >= 2
                                  ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-500/20'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {currentStep > 2 ? <Check className="w-5 h-5" /> : '২'}
                            </div>
                            <span className="text-xs font-bold text-white">ফার্মেসি প্যাকিং</span>
                            <span className="text-[10px] text-slate-400">সিল্ড তাপমাত্রা বক্স</span>
                          </div>

                          {/* Step 3 */}
                          <div className="flex flex-col items-center text-center">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs mb-2 transition-all ${
                                currentStep >= 3
                                  ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-500/20'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {currentStep > 3 ? <Check className="w-5 h-5" /> : '৩'}
                            </div>
                            <span className="text-xs font-bold text-white">রাইডার অন দ্য ওয়ে</span>
                            <span className="text-[10px] text-slate-400">ঠিকানার পথে রওনা</span>
                          </div>

                          {/* Step 4 */}
                          <div className="flex flex-col items-center text-center">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs mb-2 transition-all ${
                                currentStep >= 4
                                  ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-500/20'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              <Check className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-bold text-white">ডেলিভারি সম্পন্ন</span>
                            <span className="text-[10px] text-slate-400">রিসিপ্ট ও অরিজিনাল ভাউচার</span>
                          </div>
                        </div>
                      </div>

                      {/* Delivery Details & Rider Card */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        <div className="p-4 rounded-xl bg-slate-950/60 border border-white/5 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                            <MapPin className="w-4 h-4" />
                            <span>ডেলিভারি ঠিকানা ও সময়:</span>
                          </div>
                          <p className="text-xs text-white font-medium">{order.deliveryAddress}</p>
                          <p className="text-[11px] text-slate-400">
                            গ্রহীতা: <strong>{order.patientName}</strong> ({order.patientPhone})
                          </p>
                          <span className="text-[10px] text-cyan-300 font-semibold block">
                            প্রত্যাশিত সময়: {order.estimatedDelivery}
                          </span>
                        </div>

                        <div className="p-4 rounded-xl bg-slate-950/60 border border-white/5 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400">
                            <Truck className="w-4 h-4" />
                            <span>নির্ধারিত এক্সপ্রেস ডেলিভারি রাইডার:</span>
                          </div>
                          <p className="text-xs text-white font-medium">{order.riderName || 'মো: রফিকুল ইসলাম'}</p>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Phone className="w-3.5 h-3.5 text-emerald-400" />
                            <a
                              href={`tel:${order.riderPhone || '01712889922'}`}
                              className="text-emerald-400 hover:underline font-mono font-bold"
                            >
                              {order.riderPhone || '01712-889922'} (সরাসরি কল করুন)
                            </a>
                          </div>
                          {order.savingsAmount > 0 && (
                            <span className="text-[10px] text-emerald-400 font-bold block">
                              💰 এই অর্ডারে জেনেরিক বিকল্প বেছে নেওয়ায় মোট ৳{order.savingsAmount.toFixed(0)} সাশ্রয় হয়েছে!
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Itemized Order Breakdown */}
                      <div className="p-4 rounded-xl bg-slate-950/40 border border-white/5 space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                          অর্ডারকৃত ঔষধের তালিকা ({items.length} টি আইটেম):
                        </span>
                        <div className="space-y-1.5">
                          {items.map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-0"
                            >
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold flex items-center justify-center">
                                  {idx + 1}
                                </span>
                                <div>
                                  <span className="font-bold text-white">{item.brandName}</span>{' '}
                                  <span className="text-[11px] text-slate-400">({item.strength})</span>
                                  {item.isGenericSwapped && (
                                    <span className="ml-2 text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                                      জেনেরিক সাশ্রয়ী
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="text-right font-mono">
                                <span className="text-slate-400 text-[11px] mr-2">
                                  {item.quantity} পাতা × ৳{item.unitPrice.toFixed(2)}
                                </span>
                                <span className="font-bold text-emerald-400">
                                  ৳{item.totalPrice.toFixed(2)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Clean Single Button: Automatic Live Tracking Demo */}
                      <div className="flex items-center justify-end pt-3 border-t border-white/5">
                        <button
                          type="button"
                          onClick={() => {
                            if (order.deliveryStatus === 'DELIVERED') {
                              handleUpdateDeliveryStatus(order.id, 'ORDERED').then(() => {
                                startAutoSimulation(order.id, 'ORDERED');
                              });
                            } else {
                              startAutoSimulation(order.id, order.deliveryStatus);
                            }
                          }}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-md ${
                            autoSimulatingOrderId === order.id
                              ? 'bg-rose-500 text-white animate-pulse shadow-rose-500/30'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20 active:scale-95'
                          }`}
                        >
                          <span>{autoSimulatingOrderId === order.id ? '⏸️ অটো ডেমো থামান' : '▶️ অটোমেটিক লাইভ ট্র্যাকিং ডেমো চালান'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 bg-white/5 rounded-2xl border border-white/5 space-y-3">
                <Truck className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-400">
                  আপনার কোনো সক্রিয় ঔষধ ডেলিভারি অর্ডার নেই।
                </p>
                <button
                  onClick={() => setActiveTab('rx-order')}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors"
                >
                  প্রেসক্রিপশন থেকে অর্ডার করুন
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* CART DRAWER / SIDEBAR */}
      {/* ============================================================ */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex justify-end animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 border-l border-white/10 h-full p-6 flex flex-col justify-between shadow-2xl overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-base font-bold text-white">ফার্মেসি ডেলিভারি কার্ট</h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-mono font-bold">
                    {cart.length}
                  </span>
                </div>
                <button
                  onClick={() => setCartDrawerOpen(false)}
                  className="p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>

              {cart.length > 0 ? (
                <div className="divide-y divide-white/5 my-4">
                  {cart.map((item, index) => (
                    <div key={index} className="py-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-white">{item.brandName}</h4>
                          <span className="text-[10px] text-emerald-400 font-mono block">
                            {item.genericName} • {item.strength}
                          </span>
                          {item.isGenericSwapped && (
                            <span className="text-[9px] text-emerald-300 font-bold bg-emerald-500/20 px-1.5 py-0.5 rounded inline-block mt-1">
                              সাশ্রয়ী জেনেরিক (৳{item.savings} সাশ্রয়)
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => handleRemoveFromCart(index)}
                          className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2 bg-slate-950/80 rounded-lg p-1 border border-white/10">
                          <button
                            onClick={() => handleUpdateQuantity(index, -1)}
                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/10"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-mono font-bold text-white px-2">
                            {item.quantity} পাতা
                          </span>
                          <button
                            onClick={() => handleUpdateQuantity(index, 1)}
                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/10"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="text-xs font-extrabold text-emerald-400 font-mono">
                            ৳{item.totalPrice.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 text-slate-400 text-xs">
                  <ShoppingBag className="w-12 h-12 text-slate-600 mx-auto mb-2 opacity-50" />
                  আপনার কার্ট বর্তমানে খালি আছে।
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>ঔষধের মোট মূল্য:</span>
                    <span className="font-mono font-bold text-white">৳{cartSubtotal.toFixed(2)}</span>
                  </div>
                  {cartTotalSavings > 0 && (
                    <div className="flex justify-between text-emerald-400 font-semibold">
                      <span>জেনেরিক বিকল্পে মোট সাশ্রয়:</span>
                      <span className="font-mono font-bold">-৳{cartTotalSavings.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-400">
                    <span>২৪ ঘণ্টা হোম ডেলিভারি:</span>
                    <span className="text-emerald-400 font-bold">ফ্রি (Promo)</span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-white pt-2 border-t border-white/5">
                    <span>সর্বমোট প্রদেয়:</span>
                    <span className="text-emerald-400 font-mono">৳{cartSubtotal.toFixed(2)}</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setCartDrawerOpen(false);
                    setCheckoutModalOpen(true);
                  }}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <span>অর্ডার সম্পন্ন করুন (Proceed to Delivery)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* CHECKOUT MODAL */}
      {/* ============================================================ */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-lg bg-slate-900 border border-white/15 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">২৪ ঘণ্টা হোম ডেলিভারি বুকিং</h3>
                  <p className="text-[11px] text-slate-400">মডেল ফার্মেসি থেকে সরাসরি আপনার বাসায়</p>
                </div>
              </div>
              <button
                onClick={() => setCheckoutModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  রোগীর পুরো নাম (Patient Name) *
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    মোবাইল নম্বর (Contact Phone) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="01712-345678"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    এলাকা / শহর (Area / Zone) *
                  </label>
                  <select
                    value={area}
                    onChange={(e) => {
                      const newArea = e.target.value;
                      setArea(newArea);
                      const mapping: Record<string, string> = {
                        'Dhanmondi, Dhaka': 'Lazz Pharma (মডেল ফার্মেসি - ধানমন্ডি শাখা)',
                        'Mirpur, Dhaka': 'Lazz Pharma (মিরপুর-১০ সার্কেল মডেল ফার্মেসি)',
                        'Gulshan & Banani, Dhaka': 'Tamanna Pharmacy (গুলশান-২ মডেল আউটলেট)',
                        'Uttara, Dhaka': 'Arogga Express Hub (উত্তরা সেক্টর ৭ শাখা)',
                        'Mohammadpur, Dhaka': 'Khidmah Model Pharmacy (মোহাম্মদপুর আউটলেট)',
                        'Old Dhaka, Dhaka': 'Mitford Central Medicine Hub (পুরান ঢাকা শাখা)',
                        'Chittagong Central': 'Lazz Pharma (জিইসি সার্কেল, চট্টগ্রাম)',
                        'Sylhet Sadar': 'Shahjalal Model Pharmacy (সিলেট সদর)',
                      };
                      if (mapping[newArea]) {
                        setPharmacyPartner(mapping[newArea]);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Dhanmondi, Dhaka">Dhanmondi, Dhaka</option>
                    <option value="Mirpur, Dhaka">Mirpur, Dhaka</option>
                    <option value="Gulshan & Banani, Dhaka">Gulshan & Banani, Dhaka</option>
                    <option value="Uttara, Dhaka">Uttara, Dhaka</option>
                    <option value="Mohammadpur, Dhaka">Mohammadpur, Dhaka</option>
                    <option value="Old Dhaka, Dhaka">Old Dhaka, Dhaka</option>
                    <option value="Chittagong Central">Chittagong Central</option>
                    <option value="Sylhet Sadar">Sylhet Sadar</option>
                  </select>
                </div>
              </div>

              {/* Pharmacy Partner Selection */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-300 font-semibold flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>ফার্মেসি পার্টনার নির্বাচন (Fulfillment Pharmacy) *</span>
                  </label>
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    ডিজিডিএ মডেল ফার্মেসি
                  </span>
                </div>
                <select
                  value={pharmacyPartner}
                  onChange={(e) => setPharmacyPartner(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-white focus:outline-none focus:border-emerald-500 text-xs"
                >
                  <option value="Lazz Pharma (মডেল ফার্মেসি - ধানমন্ডি শাখা)">Lazz Pharma (মডেল ফার্মেসি - ধানমন্ডি শাখা)</option>
                  <option value="Lazz Pharma (মিরপুর-১০ সার্কেল মডেল ফার্মেসি)">Lazz Pharma (মিরপুর-১০ সার্কেল শাখা)</option>
                  <option value="Tamanna Pharmacy (গুলশান-২ মডেল আউটলেট)">Tamanna Pharmacy (গুলশান-২ আউটলেট)</option>
                  <option value="Arogga Express Hub (উত্তরা সেক্টর ৭ শাখা)">Arogga Express Hub (উত্তরা সেক্টর ৭ শাখা)</option>
                  <option value="Khidmah Model Pharmacy (মোহাম্মদপুর আউটলেট)">Khidmah Model Pharmacy (মোহাম্মদপুর)</option>
                  <option value="Mitford Central Medicine Hub (পুরান ঢাকা শাখা)">Mitford Central Medicine Hub (পুরান ঢাকা)</option>
                  <option value="Lazz Pharma (জিইসি সার্কেল, চট্টগ্রাম)">Lazz Pharma (জিইসি সার্কেল, চট্টগ্রাম)</option>
                  <option value="Shahjalal Model Pharmacy (সিলেট সদর)">Shahjalal Model Pharmacy (সিলেট সদর)</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  💡 আপনার এলাকার নির্বাচিত মডেল ফার্মেসি প্রেসক্রিপশন যাচাই করে সিল্ড কোল্ড-চেইন প্যাকেটে ঔষধ পাঠাবে।
                </p>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  বাসার সম্পূর্ণ ঠিকানা (Full Delivery Address) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="বাড়ি নং, রোড নং, ফ্ল্যাট বা ল্যান্ডমার্ক..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  রাইডারের জন্য বিশেষ নির্দেশনা (Delivery Note - Optional)
                </label>
                <input
                  type="text"
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="যেমন: গেটে এসে কল দিন, কলবেল বাজাবেন না..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-2">
                  পেমেন্ট পদ্ধতি বেছে নিন (Payment Method) *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH_ON_DELIVERY')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      paymentMethod === 'CASH_ON_DELIVERY'
                        ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-sm'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="font-bold block text-xs">ক্যাশ অন ডেলিভারি (COD)</span>
                    <span className="text-[10px] text-slate-400">ঔষধ পেয়ে মূল্য পরিশোধ করুন</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('BKASH')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      paymentMethod === 'BKASH'
                        ? 'bg-pink-500/20 border-pink-500 text-white shadow-sm'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="font-bold block text-xs text-pink-400">বিকাশ / ইনস্ট্যান্ট পে</span>
                    <span className="text-[10px] text-slate-400">০ চার্জে নিরাপদ বিকাশ পেমেন্ট</span>
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-slate-400 block text-[11px]">সর্বমোট প্রদেয় (ফ্রি ডেলিভারি):</span>
                  <span className="text-base font-extrabold text-emerald-400 font-mono">
                    ৳{cartSubtotal.toFixed(2)}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={placingOrder}
                  className={`px-6 py-3 rounded-xl font-bold text-xs hover:brightness-110 shadow-lg transition-all flex items-center gap-2 cursor-pointer ${
                    paymentMethod === 'BKASH'
                      ? 'bg-gradient-to-r from-pink-600 via-rose-600 to-pink-700 text-white shadow-pink-600/30'
                      : 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-emerald-500/20'
                  }`}
                >
                  {placingOrder ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>প্রসেসিং...</span>
                    </>
                  ) : paymentMethod === 'BKASH' ? (
                    <>
                      <span>💳 বিকাশে পেমেন্ট ও অর্ডার করুন →</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>অর্ডার কনফার্ম করুন (ক্যাশ অন ডেলিভারি)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* AUTHENTIC BKASH PAYMENT GATEWAY MODAL (REAL-LIFE SIMULATOR) */}
      {/* ============================================================ */}
      {bkashModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-sm sm:max-w-md bg-white text-slate-900 rounded-3xl overflow-hidden shadow-2xl border-4 border-[#E2136E]/20 relative animate-scaleUp">
            {/* Official bKash PGW Header */}
            <div className="bg-[#E2136E] text-white p-5 sm:p-6 text-center relative shadow-md">
              {/* Close Button */}
              <button
                onClick={() => setBkashModalOpen(false)}
                className="absolute top-4 right-4 text-white/80 hover:text-white text-xl font-bold p-1 leading-none"
                title="Cancel Payment"
              >
                ✕
              </button>

              {/* bKash Stylized Logo */}
              <div className="flex items-center justify-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#E2136E] font-black text-xs shadow-md">
                  ৳
                </div>
                <span className="font-extrabold text-2xl tracking-tight">bKash</span>
              </div>

              <p className="text-xs text-pink-100 font-semibold tracking-wide">
                AuraHealth Digital Pharmacy Grid
              </p>

              <div className="mt-3 pt-3 border-t border-pink-400/40 flex items-center justify-between text-xs px-2">
                <span className="text-pink-200">মার্চেন্ট ইনভয়েস: #{Math.floor(100000 + Math.random() * 900000)}</span>
                <span className="text-base font-extrabold text-white font-mono">
                  ৳ {cartSubtotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Error Banner */}
            {bkashError && (
              <div className="bg-rose-50 border-b border-rose-200 text-rose-600 text-xs py-2 px-4 text-center font-medium">
                ⚠️ {bkashError}
              </div>
            )}

            {/* Body Steps */}
            <div className="p-6 bg-slate-50 min-h-[260px] flex flex-col justify-between">
              {/* STEP 1: Enter Account Number */}
              {bkashStep === 'number' && (
                <form onSubmit={handleBkashNumberSubmit} className="space-y-4">
                  <div className="text-center space-y-1">
                    <h4 className="text-sm font-bold text-slate-800">
                      আপনার বিকাশ একাউন্ট নম্বর দিন
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      (Your bKash Account Number)
                    </p>
                  </div>

                  <div>
                    <input
                      type="tel"
                      required
                      autoFocus
                      value={bkashPhone}
                      onChange={(e) => setBkashPhone(e.target.value)}
                      placeholder="e.g. 01XXXXXXXXX"
                      className="w-full text-center text-lg font-mono font-bold tracking-wider py-3 px-4 rounded-xl border-2 border-slate-300 focus:border-[#E2136E] focus:outline-none bg-white shadow-inner text-slate-900"
                    />
                  </div>

                  <div className="flex items-start gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="bkashTerms"
                      checked={bkashAgreed}
                      onChange={(e) => setBkashAgreed(e.target.checked)}
                      className="mt-0.5 accent-[#E2136E] rounded"
                    />
                    <label htmlFor="bkashTerms" className="text-[11px] text-slate-600 leading-tight cursor-pointer">
                      বিকাশ পেমেন্টের সকল শর্তাবলী ও নিয়মনীতি মেনে নিচ্ছি (I agree to the terms & conditions)
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setBkashModalOpen(false)}
                      className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors uppercase tracking-wider"
                    >
                      CLOSE
                    </button>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#E2136E] hover:bg-[#d01063] text-white shadow-md shadow-[#E2136E]/30 transition-all uppercase tracking-wider"
                    >
                      CONFIRM
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2: Enter Verification Code (OTP) */}
              {bkashStep === 'otp' && (
                <form onSubmit={handleBkashOtpSubmit} className="space-y-4">
                  <div className="text-center space-y-1">
                    <h4 className="text-sm font-bold text-slate-800">
                      ভেরিফিকেশন কোড দিন
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      <strong className="text-slate-700 font-mono">{bkashPhone}</strong> নম্বরে ৬-সংখ্যার কোড পাঠানো হয়েছে
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-pink-50 border border-pink-200 text-center">
                    <span className="text-[11px] font-bold text-[#E2136E] block">
                      💡 ডেমো ওটিপি কোড: 123456
                    </span>
                    <span className="text-[10px] text-slate-500">
                      (পরীক্ষার জন্য ওপরের কোডটি লিখুন)
                    </span>
                  </div>

                  <div>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      autoFocus
                      value={bkashOtp}
                      onChange={(e) => setBkashOtp(e.target.value)}
                      placeholder="• • • • • •"
                      className="w-full text-center text-xl font-mono font-black tracking-[0.4em] py-3 px-4 rounded-xl border-2 border-slate-300 focus:border-[#E2136E] focus:outline-none bg-white shadow-inner text-slate-900"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                    <span>কোড পাননি?</span>
                    <span className="font-mono text-[#E2136E] font-bold">
                      {bkashTimer > 0 ? `পুনরায় পাঠান (0:${bkashTimer < 10 ? '0' : ''}${bkashTimer})` : (
                        <button
                          type="button"
                          onClick={() => { setBkashTimer(59); setBkashOtp('123456'); }}
                          className="underline hover:text-pink-700"
                        >
                          কোড আবার পাঠান
                        </button>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setBkashStep('number')}
                      className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors uppercase tracking-wider"
                    >
                      BACK
                    </button>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#E2136E] hover:bg-[#d01063] text-white shadow-md shadow-[#E2136E]/30 transition-all uppercase tracking-wider"
                    >
                      CONFIRM
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3: Enter bKash PIN */}
              {bkashStep === 'pin' && (
                <form onSubmit={handleBkashPinSubmit} className="space-y-4">
                  <div className="text-center space-y-1">
                    <h4 className="text-sm font-bold text-slate-800">
                      আপনার বিকাশ পিন (PIN) দিন
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      (Enter 5-digit bKash PIN)
                    </p>
                  </div>

                  <div>
                    <input
                      type="password"
                      maxLength={5}
                      required
                      autoFocus
                      value={bkashPin}
                      onChange={(e) => setBkashPin(e.target.value)}
                      placeholder="•••••"
                      className="w-full text-center text-2xl font-mono font-black tracking-[0.5em] py-3 px-4 rounded-xl border-2 border-slate-300 focus:border-[#E2136E] focus:outline-none bg-white shadow-inner text-slate-900"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center gap-2 text-slate-600 text-[10px]">
                    <span className="text-amber-500 text-sm">🔒</span>
                    <span>বিকাশ কখনো কারো কাছে পিন নম্বর জানতে চায় না। সবসময় আপনার পিন গোপন রাখুন।</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setBkashStep('otp')}
                      className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors uppercase tracking-wider"
                    >
                      BACK
                    </button>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#E2136E] hover:bg-[#d01063] text-white shadow-md shadow-[#E2136E]/30 transition-all uppercase tracking-wider"
                    >
                      CONFIRM
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 4: Processing Animation */}
              {bkashStep === 'processing' && (
                <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-14 h-14 rounded-full border-4 border-[#E2136E]/30 border-t-[#E2136E] animate-spin flex items-center justify-center">
                    <div className="w-6 h-6 rounded-full bg-[#E2136E]"></div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">
                      পেমেন্ট প্রসেসিং হচ্ছে...
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      বিকাশ ব্যাংকিং নেটওয়ার্কের সাথে নিরাপদ সংযোগ স্থাপন করা হচ্ছে
                    </p>
                  </div>
                </div>
              )}

              {/* STEP 5: Success Screen with TrxID */}
              {bkashStep === 'success' && (
                <div className="py-6 flex flex-col items-center justify-center text-center space-y-3 animate-scaleUp">
                  <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center text-3xl shadow-xl shadow-emerald-500/30">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-base font-extrabold text-slate-900">
                      পেমেন্ট সফল হয়েছে! (Payment Successful)
                    </h4>
                    <span className="text-xs font-mono font-bold text-[#E2136E] bg-pink-50 border border-pink-200 px-3 py-1 rounded-full inline-block mt-2">
                      TrxID: {bkashTrxId}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    ৳{cartSubtotal.toFixed(2)} টাকা সফলভাবে পরিশোধ করা হয়েছে। আপনার ঔষধ ডেলিভারি অর্ডার প্রস্তুত হচ্ছে...
                  </p>
                </div>
              )}

              {/* Footer Hotline */}
              <div className="pt-3 border-t border-slate-200 text-center text-[10px] text-slate-400">
                ২৪/৭ বিকাশ হেল্পলাইন: ১৬২৪৭ | সিকিউর পেমেন্ট গেটওয়ে
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PharmacyPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-400 text-xs">
          ফার্মেসি ও ঔষধ ডেলিভারি লোড হচ্ছে...
        </div>
      }
    >
      <PharmacyContent />
    </Suspense>
  );
}
