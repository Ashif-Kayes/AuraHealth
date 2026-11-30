'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Stethoscope,
  AlertCircle,
  RotateCw,
  Layers,
  Sparkles,
  Heart,
  Brain,
  ShieldCheck,
  Eye,
  Info,
} from 'lucide-react';
import MedicalDisclaimer from './MedicalDisclaimer';

interface BodyPartGuidance {
  id: string;
  emoji: string;
  name: string;
  banglaName: string;
  simpleSubtitle: string;
  specialty: string;
  department: string;
  commonSymptoms: string[];
  guidance: string;
  recommendedAction: string;
  severity: 'Low' | 'Moderate' | 'High';
  targetPos: { x: number; y: number; z: number };
  camPos: { x: number; y: number; z: number };
  hotspotPos: [number, number, number];
  color: number;
}

const BODY_REGIONS: Record<string, BodyPartGuidance> = {
  head: {
    id: 'head',
    emoji: '🧠',
    name: 'Head & Brain',
    banglaName: 'মাথা, মস্তিষ্ক ও স্নায়ু',
    simpleSubtitle: 'মাথাব্যথা, মাথা ঘোরা, মাইগ্রেন',
    specialty: 'Neurologist & Neuro-Physician',
    department: 'Neurology',
    commonSymptoms: [
      'তীব্র মাথাব্যথা বা মাইগ্রেন (Severe Headache)',
      'মাথা ঘোরা ও চোখে অন্ধকার দেখা (Dizziness)',
      'টেনশন বা মানসিক চাপের কারণে চাপ লাগা',
      'ঘুমের সমস্যা বা স্মৃতিশক্তি হ্রাস',
    ],
    guidance:
      'অতিরিক্ত মানসিক চাপ, রাত জাগা, চোখের পাওয়ারের সমস্যা বা উচ্চ রক্তচাপের কারণে মাথাব্যথা হতে পারে। পর্যাপ্ত বিশ্রাম নিন এবং ব্লাড প্রেসার নিয়মিত মাপুন।',
    recommendedAction:
      'মাথাব্যথার সাথে যদি বমি ভাব, দৃষ্টি ঝাপসা হওয়া বা খিঁচুনি থাকে, তবে অবিলম্বে নিউরোলজিস্ট ডাক্তারের পরামর্শ নিন।',
    severity: 'Moderate',
    targetPos: { x: 0, y: 3.3, z: 0 },
    camPos: { x: 0, y: 3.4, z: 3.2 },
    hotspotPos: [0, 3.4, 0.42],
    color: 0x06b6d4,
  },
  chest: {
    id: 'chest',
    emoji: '❤️',
    name: 'Chest, Heart & Lungs',
    banglaName: 'বুক, হার্ট ও ফুসফুস',
    simpleSubtitle: 'বুকে ব্যথা, বুক ধড়ফড়, শ্বাসকষ্ট',
    specialty: 'Cardiologist (হৃদরোগ বিশেষজ্ঞ)',
    department: 'Cardiology',
    commonSymptoms: [
      'বুকে ভারি চাপ বা চিনচিন ব্যথা (Chest Pain)',
      'বুক ধড়ফড় করা বা অনিয়মিত হৃদস্পন্দন (Palpitations)',
      'হাঁটলে বা সিঁড়ি ভাঙলে শ্বাসকষ্ট হওয়া (Shortness of Breath)',
      'বাম হাত বা চোয়ালে ব্যথা ছড়িয়ে পড়া',
    ],
    guidance:
      'বুকের অস্বস্তি বা ব্যথাকে অবহেলা করবেন না। এটি হার্টের চাপ, গ্যাস্ট্রিকের অতিরিক্ত এসিড রিফ্লাক্স বা ফুসফুসের সমস্যার সংকেত হতে পারে।',
    recommendedAction:
      'বুকে ব্যথার সাথে ঠান্ডা ঘাম বা বাম হাতে টান লাগলে এক মুহূর্ত দেরি না করে জরুরি হৃদরোগ বিশেষজ্ঞ ডাক্তারের শরণাপন্ন হোন।',
    severity: 'High',
    targetPos: { x: 0, y: 2.1, z: 0 },
    camPos: { x: 0, y: 2.2, z: 3.8 },
    hotspotPos: [-0.18, 2.15, 0.48],
    color: 0xff1744,
  },
  abdomen: {
    id: 'abdomen',
    emoji: '🍽️',
    name: 'Abdomen, Stomach & Liver',
    banglaName: 'পেট, পরিপাকতন্ত্র ও লিভার',
    simpleSubtitle: 'গ্যাস্ট্রিক, পেটে ব্যথা, বদহজম',
    specialty: 'Gastroenterologist (পরিপাক ও পেটরোগ বিশেষজ্ঞ)',
    department: 'Gastroenterology',
    commonSymptoms: [
      'বুকজ্বালা ও তীব্র গ্যাস্ট্রিক এসিডিটি (Acid Reflux)',
      'পেটে কামড়ানো বা দীর্ঘস্থায়ী পেটে ব্যথা (Stomach Cramps)',
      'পেট ফাঁপা ও গ্যাস জমা (Bloating)',
      'খাবার হজমে সমস্যা বা অনিয়মিত পায়খানা (IBS)',
    ],
    guidance:
      'অতিরিক্ত তেল-ঝাল ও ভাজাপোড়া খাবার পরিহার করুন। সময়মতো খাবার গ্রহণ ও পর্যাপ্ত পানি পান গ্যাস্ট্রিক নিয়ন্ত্রণে সবচেয়ে কার্যকর।',
    recommendedAction:
      'পেটের ব্যথা একটানা কয়েকদিন থাকলে বা মলত্যাগে অস্বাভাবিকতা দেখলে গ্যাস্ট্রোএন্টারোলজিস্ট ডাক্তারের পরামর্শ নিন।',
    severity: 'Moderate',
    targetPos: { x: 0, y: 1.35, z: 0 },
    camPos: { x: 0, y: 1.45, z: 3.8 },
    hotspotPos: [0, 1.4, 0.46],
    color: 0xf59e0b,
  },
  spine: {
    id: 'spine',
    emoji: '🦴',
    name: 'Spine, Back & Backbone',
    banglaName: 'মেরুদণ্ড, কোমর ও পিঠ',
    simpleSubtitle: 'কোমর ব্যথা, পিঠে ব্যথা, হাড়ের ক্ষয়',
    specialty: 'Orthopedic & Spine Surgeon (হাড় ও স্পাইন বিশেষজ্ঞ)',
    department: 'Orthopedics',
    commonSymptoms: [
      'কোমরে তীব্র ব্যথা ও সোজা হতে কষ্ট (Lower Back Pain)',
      'ঘাড় ও কাঁধের জয়েন্টে টান লাগা (Neck Pain)',
      'পা বা উরুতে অবশ ভাব বা রগে টান (Sciatica)',
      'দীর্ঘক্ষণ বসে থাকলে পিঠে তীব্র ব্যথা',
    ],
    guidance:
      'কুঁজো হয়ে বসার অভ্যাস ও ভারী জিনিস неправильно তোলার কারণে মেরুদণ্ডে চাপ পড়ে (PLID)। সোজা হয়ে বসুন এবং ভারী জিনিস সাবধানে তুলুন।',
    recommendedAction:
      'কোমরের ব্যথা পায়ে ছড়িয়ে পড়লে বা চলাফেরা করতে কষ্ট হলে স্পাইন ও অর্থোপেডিক বিশেষজ্ঞ ডাক্তার দেখান।',
    severity: 'Moderate',
    targetPos: { x: 0, y: 1.6, z: 0 },
    camPos: { x: 0, y: 1.7, z: -4.0 }, // Behind the body to view the spine!
    hotspotPos: [0, 1.8, -0.42],
    color: 0x10b981,
  },
  skin: {
    id: 'skin',
    emoji: '🦵',
    name: 'Limbs, Knees & Joints',
    banglaName: 'হাত-পা, হাঁটু ও অস্থিসন্ধি',
    simpleSubtitle: 'হাঁটু ব্যথা, বাতের ব্যথা, ত্বক',
    specialty: 'Orthopedist & Dermatologist',
    department: 'Orthopedics',
    commonSymptoms: [
      'হাঁটু বা গোড়ালির জয়েন্টে তীব্র ব্যথা ও ফুলা (Arthritis)',
      'হাত-পা অবশ লাগা বা খিঁচুনি হওয়া',
      'পায়ের গিঁটে ব্যথা ও হাঁটাচলায় জড়তা',
      'চুলকানি, এলার্জি বা ত্বকের র‍্যাশ (Skin Allergy)',
    ],
    guidance:
      'বয়স বাড়লে বা ক্যালসিয়াম ও ভিটামিন-ডি এর ঘাটতিতে হাড়ের জোড়ায় ক্ষয় দেখা দেয়। নিয়মিত হালকা ব্যায়াম ও পুষ্টিকর খাবার গ্রহণ করুন।',
    recommendedAction:
      'হাঁটু বা জয়েন্টের ব্যথায় স্বাভাবিক চলাফেরা ব্যাহত হলে হাড় ও বাত বিশেষজ্ঞ ডাক্তারের পরামর্শ নিন।',
    severity: 'Low',
    targetPos: { x: 0, y: 0.6, z: 0 },
    camPos: { x: 1.6, y: 0.9, z: 4.2 },
    hotspotPos: [-0.92, 1.45, 0.2],
    color: 0x3b82f6,
  },
  ent: {
    id: 'ent',
    emoji: '🗣️',
    name: 'Throat, Ear & Nose',
    banglaName: 'কান, নাক ও গলা',
    simpleSubtitle: 'গলাব্যথা, টনসিল, সর্দি ও সাইনাস',
    specialty: 'ENT Specialist (নাক, কান ও গলা বিশেষজ্ঞ)',
    department: 'ENT',
    commonSymptoms: [
      'গলাব্যথা ও খাবার গিলতে কষ্ট (Sore Throat / Tonsillitis)',
      'নাক বন্ধ থাকা ও কপালে ভারি ভাব (Sinusitis)',
      'কানে ব্যথা, চুলকানি বা ভোঁ-ভোঁ শব্দ হওয়া',
      'দীর্ঘদিন ধরে সর্দি ও এলার্জিজনিত হাঁচি',
    ],
    guidance:
      'ঠান্ডা পানি বা ধুলাবালি এড়িয়ে চলুন। হালকা গরম পানিতে লবণ দিয়ে কুলকুচি করা গলাব্যথায় দ্রুত আরাম দেয়।',
    recommendedAction:
      'গলাব্যথা বা নাক বন্ধ যদি দুই সপ্তাহের বেশি স্থায়ী হয়, তবে ইএনটি (ENT) বিশেষজ্ঞ ডাক্তারের শরণাপন্ন হোন।',
    severity: 'Low',
    targetPos: { x: 0, y: 2.7, z: 0 },
    camPos: { x: 0, y: 2.7, z: 3.0 },
    hotspotPos: [0, 2.72, 0.36],
    color: 0x14b8a6,
  },
};

export default function BodyMap() {
  const [selectedArea, setSelectedArea] = useState<string>('chest');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [wireframeMode, setWireframeMode] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const organMeshesRef = useRef<Record<string, THREE.Object3D[]>>({});
  const materialsRef = useRef<THREE.Material[]>([]);
  const heartbeatMeshRef = useRef<THREE.Mesh | null>(null);
  const lungsGroupRef = useRef<THREE.Group | null>(null);
  const scannerRingRef = useRef<THREE.Mesh | null>(null);
  const bodyGroupRef = useRef<THREE.Group | null>(null);

  // 3D Screen-space projected overlay badge references
  const badgeDomRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const currentGuidance = BODY_REGIONS[selectedArea] || BODY_REGIONS.chest;

  // -------------------------------------------------------------
  // THREE.JS 3D SCENE INITIALIZATION
  // -------------------------------------------------------------
  useEffect(() => {
    setMounted(true);
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 560;

    // 1. SCENE
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.fog = new THREE.FogExp2(0x060f1e, 0.06);

    // 2. CAMERA
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.4, 5.8);
    cameraRef.current = camera;

    // 3. RENDERER
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    // Safely append canvas ensuring zero React collisions
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(renderer.domElement);

    // 4. ORBIT CONTROLS
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.4;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI / 1.8;
    controls.minPolarAngle = Math.PI / 8;
    controls.target.set(0, 1.1, 0);
    controlsRef.current = controls;

    // 5. LIGHTING (Bright, High-Contrast Medical Studio Setup)
    const ambientLight = new THREE.AmbientLight(0x1e3a5f, 3.0);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 2.5);
    dirLight1.position.set(4, 8, 6);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x06b6d4, 4.0); // Cyan electric rim
    dirLight2.position.set(-5, 4, -5);
    scene.add(dirLight2);

    const heartLight = new THREE.PointLight(0xff1744, 3.5, 4.0);
    heartLight.position.set(-0.15, 2.15, 0.6);
    scene.add(heartLight);

    const brainLight = new THREE.PointLight(0x06b6d4, 3.0, 3.5);
    brainLight.position.set(0, 3.3, 0.6);
    scene.add(brainLight);

    // 6. HOLOGRAPHIC SCANNER STAGE & GROUND GRID
    const platformGeo = new THREE.RingGeometry(0.3, 2.4, 48);
    const platformMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.2, side: THREE.DoubleSide });
    const platform = new THREE.Mesh(platformGeo, platformMat);
    platform.rotation.x = -Math.PI / 2;
    platform.position.y = -1.6;
    scene.add(platform);

    const outerRingGeo = new THREE.RingGeometry(2.35, 2.4, 64);
    const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = -1.59;
    scene.add(outerRing);

    const grid = new THREE.GridHelper(5, 20, 0x06b6d4, 0x1e293b);
    grid.position.y = -1.6;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.3;
    scene.add(grid);

    // Laser scanner ring
    const scanGeo = new THREE.TorusGeometry(1.3, 0.018, 12, 48);
    const scanMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending });
    const scanRing = new THREE.Mesh(scanGeo, scanMat);
    scanRing.rotation.x = Math.PI / 2;
    scene.add(scanRing);
    scannerRingRef.current = scanRing;

    // Ambient floating particles
    const particleCount = 100;
    const particleGeo = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 4.5;
      particlePositions[i * 3 + 1] = Math.random() * 5.5 - 1.5;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x06b6d4,
      size: 0.045,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // -------------------------------------------------------------
    // 7. HIGH-DEFINITION CRYSTAL CLEAR 3D HUMAN ANATOMY
    // -------------------------------------------------------------
    const bodyGroup = new THREE.Group();
    bodyGroupRef.current = bodyGroup;
    scene.add(bodyGroup);

    // Outer Frosted Crystal Silhouette Material
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.18,
      roughness: 0.12,
      metalness: 0.1,
      transmission: 0.8, // Crystal clear glass transmission
      ior: 1.45,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    materialsRef.current.push(crystalMat);

    const registerPart = (area: string, obj: THREE.Object3D) => {
      if (!organMeshesRef.current[area]) organMeshesRef.current[area] = [];
      organMeshesRef.current[area].push(obj);
      obj.userData = { area };
    };

    // A. HEAD, CRANIUM & HIGH-CONTRAST BRAIN
    const craniumGeo = new THREE.SphereGeometry(0.38, 32, 24);
    craniumGeo.scale(0.85, 1.12, 0.95);
    const cranium = new THREE.Mesh(craniumGeo, crystalMat);
    cranium.position.set(0, 3.25, 0);
    bodyGroup.add(cranium);
    registerPart('head', cranium);

    // Vibrant Dual-Hemisphere Brain
    const brainGroup = new THREE.Group();
    brainGroup.position.set(0, 3.28, 0.02);
    const brainHemGeo = new THREE.IcosahedronGeometry(0.23, 2);
    brainHemGeo.scale(0.75, 0.9, 0.95);
    const brainMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0284c7,
      emissiveIntensity: 1.1, // Bright unmistakable brain glow
      roughness: 0.25,
      metalness: 0.2,
    });
    materialsRef.current.push(brainMat);

    const leftBrain = new THREE.Mesh(brainHemGeo, brainMat);
    leftBrain.position.x = -0.075;
    const rightBrain = new THREE.Mesh(brainHemGeo, brainMat);
    rightBrain.position.x = 0.075;
    brainGroup.add(leftBrain);
    brainGroup.add(rightBrain);
    bodyGroup.add(brainGroup);
    registerPart('head', brainGroup);

    // B. ENT / THROAT, NECK & VOCAL NODE
    const neckGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.38, 20);
    const neck = new THREE.Mesh(neckGeo, crystalMat);
    neck.position.set(0, 2.68, 0);
    bodyGroup.add(neck);
    registerPart('ent', neck);

    const thyroidGeo = new THREE.SphereGeometry(0.09, 16, 16);
    thyroidGeo.scale(1.4, 0.7, 0.7);
    const thyroidMat = new THREE.MeshStandardMaterial({
      color: 0x14b8a6,
      emissive: 0x0d9488,
      emissiveIntensity: 1.0,
    });
    materialsRef.current.push(thyroidMat);
    const thyroid = new THREE.Mesh(thyroidGeo, thyroidMat);
    thyroid.position.set(0, 2.68, 0.14);
    bodyGroup.add(thyroid);
    registerPart('ent', thyroid);

    // C. CHEST, HEART & BREATHING LUNGS
    const thoraxGeo = new THREE.CylinderGeometry(0.48, 0.42, 0.95, 24);
    thoraxGeo.scale(1.2, 1.0, 0.75);
    const thorax = new THREE.Mesh(thoraxGeo, crystalMat);
    thorax.position.set(0, 2.05, 0);
    bodyGroup.add(thorax);
    registerPart('chest', thorax);

    // Ribcage Rings
    for (let i = 0; i < 5; i++) {
      const ribRadius = 0.38 - i * 0.02;
      const ribGeo = new THREE.TorusGeometry(ribRadius, 0.016, 8, 24, Math.PI * 0.88);
      const ribMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 });
      materialsRef.current.push(ribMat);
      const ribMesh = new THREE.Mesh(ribGeo, ribMat);
      ribMesh.rotation.x = Math.PI / 2;
      ribMesh.rotation.z = Math.PI * 0.56;
      ribMesh.position.set(0, 2.35 - i * 0.14, 0);
      bodyGroup.add(ribMesh);
      registerPart('chest', ribMesh);
    }

    // Pulmonary Lungs (Sky Blue)
    const lungsGroup = new THREE.Group();
    lungsGroupRef.current = lungsGroup;
    const lungGeo = new THREE.CapsuleGeometry(0.14, 0.38, 12, 16);
    lungGeo.scale(0.9, 1.0, 0.7);
    const lungMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.8,
    });
    materialsRef.current.push(lungMat);
    const leftLung = new THREE.Mesh(lungGeo, lungMat);
    leftLung.position.set(-0.2, 2.1, 0.03);
    leftLung.rotation.z = -0.1;
    const rightLung = new THREE.Mesh(lungGeo, lungMat);
    rightLung.position.set(0.2, 2.1, 0.03);
    rightLung.rotation.z = 0.1;
    lungsGroup.add(leftLung);
    lungsGroup.add(rightLung);
    bodyGroup.add(lungsGroup);
    registerPart('chest', lungsGroup);

    // 3D Realistic Beating Heart (Vivid Crimson)
    const heartGeo = new THREE.DodecahedronGeometry(0.13, 1);
    heartGeo.scale(1.0, 1.25, 0.85);
    const heartMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      emissive: 0xff1744,
      emissiveIntensity: 1.4, // Blazing crimson heart
      roughness: 0.2,
      metalness: 0.1,
    });
    materialsRef.current.push(heartMat);
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(-0.08, 2.15, 0.14);
    heartMesh.rotation.z = 0.25;
    bodyGroup.add(heartMesh);
    heartbeatMeshRef.current = heartMesh;
    registerPart('chest', heartMesh);

    // D. ABDOMEN & DIGESTIVE ORGANS (Warm Golden Amber)
    const abdomenGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.75, 24);
    abdomenGeo.scale(1.1, 1.0, 0.75);
    const abdomen = new THREE.Mesh(abdomenGeo, crystalMat);
    abdomen.position.set(0, 1.35, 0);
    bodyGroup.add(abdomen);
    registerPart('abdomen', abdomen);

    const stomachGeo = new THREE.SphereGeometry(0.16, 16, 16);
    stomachGeo.scale(1.2, 0.85, 0.8);
    const digestiveMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
      roughness: 0.3,
    });
    materialsRef.current.push(digestiveMat);
    const stomach = new THREE.Mesh(stomachGeo, digestiveMat);
    stomach.position.set(-0.09, 1.45, 0.09);
    bodyGroup.add(stomach);
    registerPart('abdomen', stomach);

    const liverGeo = new THREE.ConeGeometry(0.18, 0.28, 16);
    liverGeo.scale(1.4, 0.8, 0.8);
    const liver = new THREE.Mesh(liverGeo, digestiveMat);
    liver.rotation.z = -Math.PI / 2.3;
    liver.position.set(0.14, 1.5, 0.08);
    bodyGroup.add(liver);
    registerPart('abdomen', liver);

    // E. SPINE & VERTEBRAL COLUMN (Dorsal Axis - Emerald Bone White)
    const spineGroup = new THREE.Group();
    const vertebraCount = 18;
    for (let i = 0; i < vertebraCount; i++) {
      const vGeo = new THREE.CylinderGeometry(0.048, 0.052, 0.04, 12);
      const vMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.9, // Clear glowing vertebrae
      });
      materialsRef.current.push(vMat);
      const vMesh = new THREE.Mesh(vGeo, vMat);
      const y = 2.6 - i * 0.11;
      const z = -0.16 + Math.sin(i * 0.35) * 0.03;
      vMesh.position.set(0, y, z);
      spineGroup.add(vMesh);
    }
    bodyGroup.add(spineGroup);
    registerPart('spine', spineGroup);

    const pelvisGeo = new THREE.TorusGeometry(0.38, 0.11, 10, 24);
    pelvisGeo.scale(1.15, 0.65, 0.85);
    const pelvis = new THREE.Mesh(pelvisGeo, crystalMat);
    pelvis.position.set(0, 0.75, 0);
    pelvis.rotation.x = Math.PI / 2.2;
    bodyGroup.add(pelvis);
    registerPart('spine', pelvis);

    // F. MUSCULOSKELETAL LIMBS & GLOWING JOINTS
    const createLimb = (x: number, y: number, z: number, rx: number, rz: number, length: number, radius: number) => {
      const geo = new THREE.CapsuleGeometry(radius, length, 12, 16);
      const mesh = new THREE.Mesh(geo, crystalMat);
      mesh.position.set(x, y, z);
      mesh.rotation.x = rx;
      mesh.rotation.z = rz;
      bodyGroup.add(mesh);
      registerPart('skin', mesh);
      return mesh;
    };

    // Shoulder & Knee Glowing Joint Nodes
    const jointMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 0.85,
    });
    materialsRef.current.push(jointMat);

    const shoulderGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const leftShoulder = new THREE.Mesh(shoulderGeo, jointMat);
    leftShoulder.position.set(-0.62, 2.38, 0);
    const rightShoulder = new THREE.Mesh(shoulderGeo, jointMat);
    rightShoulder.position.set(0.62, 2.38, 0);
    bodyGroup.add(leftShoulder);
    bodyGroup.add(rightShoulder);
    registerPart('skin', leftShoulder);
    registerPart('skin', rightShoulder);

    createLimb(-0.76, 1.88, 0, 0, 0.18, 0.55, 0.1);
    createLimb(0.76, 1.88, 0, 0, -0.18, 0.55, 0.1);
    createLimb(-0.92, 1.25, 0.05, 0.1, 0.22, 0.55, 0.08);
    createLimb(0.92, 1.25, 0.05, 0.1, -0.22, 0.55, 0.08);

    createLimb(-0.26, 0.1, 0, 0, 0.04, 0.85, 0.17);
    createLimb(0.26, 0.1, 0, 0, -0.04, 0.85, 0.17);

    const kneeGeo = new THREE.SphereGeometry(0.11, 16, 16);
    const leftKnee = new THREE.Mesh(kneeGeo, jointMat);
    leftKnee.position.set(-0.26, -0.48, 0.08);
    const rightKnee = new THREE.Mesh(kneeGeo, jointMat);
    rightKnee.position.set(0.26, -0.48, 0.08);
    bodyGroup.add(leftKnee);
    bodyGroup.add(rightKnee);
    registerPart('skin', leftKnee);
    registerPart('skin', rightKnee);

    createLimb(-0.26, -1.05, 0, 0, 0.02, 0.82, 0.13);
    createLimb(0.26, -1.05, 0, 0, -0.02, 0.82, 0.13);

    const footGeo = new THREE.BoxGeometry(0.15, 0.09, 0.32);
    const leftFoot = new THREE.Mesh(footGeo, crystalMat);
    leftFoot.position.set(-0.28, -1.54, 0.09);
    const rightFoot = new THREE.Mesh(footGeo, crystalMat);
    rightFoot.position.set(0.28, -1.54, 0.09);
    bodyGroup.add(leftFoot);
    bodyGroup.add(rightFoot);
    registerPart('skin', leftFoot);
    registerPart('skin', rightFoot);

    // -------------------------------------------------------------
    // 8. ANIMATION LOOP & 3D BILLBOARD SCREEN-SPACE PROJECTION
    // -------------------------------------------------------------
    let animationFrameId: number;
    let clock = new THREE.Clock();
    const tempVec = new THREE.Vector3();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      controls.update();

      // Scanner laser ring motion
      if (scannerRingRef.current) {
        scannerRingRef.current.position.y = Math.sin(elapsedTime * 1.6) * 2.3 + 1.2;
      }

      // Heartbeat animation (lub-dub pulse)
      if (heartbeatMeshRef.current) {
        const beat = 1 + 0.18 * Math.pow(Math.sin(elapsedTime * 4.2), 64);
        heartbeatMeshRef.current.scale.set(beat, beat * 1.2, beat * 0.9);
      }

      // Lungs gentle respiratory expansion
      if (lungsGroupRef.current) {
        const breath = 1 + 0.05 * Math.sin(elapsedTime * 1.8);
        lungsGroupRef.current.scale.set(breath, breath, breath);
      }

      // Floating particles rise
      const positions = particleGeo.attributes.position.array as Float32Array;
      for (let i = 1; i < particlePositions.length; i += 3) {
        positions[i] += 0.006;
        if (positions[i] > 4.5) positions[i] = -1.5;
      }
      particleGeo.attributes.position.needsUpdate = true;

      // Auto rotation
      if (autoRotate) {
        bodyGroup.rotation.y += 0.007;
      }

      // -----------------------------------------------------------
      // Screen-space 3D Tag Tracking: Projects 3D organs to crisp HTML badges!
      // -----------------------------------------------------------
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;

      Object.values(BODY_REGIONS).forEach((region) => {
        const el = badgeDomRefs.current[region.id];
        if (!el) return;

        // Transform 3D coordinates relative to rotating bodyGroup
        tempVec.set(...region.hotspotPos);
        tempVec.applyMatrix4(bodyGroup.matrixWorld);

        // Dot product check for back vs front visibility
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        const toPoint = tempVec.clone().sub(camera.position).normalize();
        const dot = camDir.dot(toPoint);

        tempVec.project(camera);

        const isBehind = tempVec.z > 1.0 || dot < 0;

        // For spine: hide when facing direct front so it doesn't clutter front view
        const isBackOrgan = region.id === 'spine';
        const bodyYRotation = ((bodyGroup.rotation.y % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const isLookingAtBack = bodyYRotation > Math.PI * 0.4 && bodyYRotation < Math.PI * 1.6;

        if (isBehind || (isBackOrgan && !isLookingAtBack && camera.position.z > 0)) {
          el.style.opacity = '0.25';
          el.style.pointerEvents = 'none';
        } else {
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        }

        const screenX = (tempVec.x * 0.5 + 0.5) * w;
        const screenY = (-(tempVec.y * 0.5) + 0.5) * h;
        el.style.transform = `translate(-50%, -50%) translate3d(${screenX}px, ${screenY}px, 0)`;
      });

      renderer.render(scene, camera);
    };

    animate();

    // -------------------------------------------------------------
    // 9. RAYCASTING INTERACTIVE CLICKS ON 3D ORGANS
    // -------------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handleClick = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);

      const allParts: THREE.Object3D[] = [];
      Object.entries(organMeshesRef.current).forEach(([k, list]) => {
        list.forEach((m) => allParts.push(m));
      });

      const intersects = raycaster.intersectObjects(allParts, true);
      if (intersects.length > 0) {
        let curr: THREE.Object3D | null = intersects[0].object;
        while (curr && !curr.userData?.area && curr.parent) {
          curr = curr.parent;
        }
        if (curr && curr.userData?.area) {
          handleSelectArea(curr.userData.area);
        }
      }
    };

    renderer.domElement.addEventListener('click', handleClick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('click', handleClick);
      renderer.dispose();
      controls.dispose();
      if (container && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update Wireframe mode
  useEffect(() => {
    materialsRef.current.forEach((mat) => {
      if ('wireframe' in mat) {
        (mat as any).wireframe = wireframeMode;
      }
    });
  }, [wireframeMode]);

  // Smooth camera alignment when area changes
  const handleSelectArea = (areaKey: string) => {
    setSelectedArea(areaKey);
    setAutoRotate(false);

    const config = BODY_REGIONS[areaKey];
    if (config && cameraRef.current && controlsRef.current && bodyGroupRef.current) {
      const camera = cameraRef.current;
      const controls = controlsRef.current;

      // If spine is chosen, smoothly orient body to back
      if (areaKey === 'spine') {
        bodyGroupRef.current.rotation.y = Math.PI;
      } else {
        bodyGroupRef.current.rotation.y = 0;
      }

      controls.target.set(config.targetPos.x, config.targetPos.y, config.targetPos.z);
      camera.position.set(config.camPos.x, config.camPos.y, config.camPos.z);
      controls.update();
    }
  };

  // View Presets
  const setPresetView = (type: 'FRONT' | 'BACK' | 'HEAD' | 'TORSO' | 'RESET') => {
    if (!cameraRef.current || !controlsRef.current || !bodyGroupRef.current) return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    setAutoRotate(false);

    if (type === 'FRONT') {
      bodyGroupRef.current.rotation.y = 0;
      controls.target.set(0, 1.1, 0);
      camera.position.set(0, 1.3, 5.2);
    } else if (type === 'BACK') {
      bodyGroupRef.current.rotation.y = Math.PI;
      controls.target.set(0, 1.1, 0);
      camera.position.set(0, 1.3, 5.2);
      setSelectedArea('spine');
    } else if (type === 'HEAD') {
      handleSelectArea('head');
    } else if (type === 'TORSO') {
      handleSelectArea('chest');
    } else {
      bodyGroupRef.current.rotation.y = 0;
      controls.target.set(0, 1.1, 0);
      camera.position.set(0, 1.4, 5.8);
      setAutoRotate(true);
    }
    controls.update();
  };

  return (
    <div className="glass-card rounded-3xl p-5 sm:p-7 border border-white/10 dark:border-cyan-500/20 bg-slate-900/80 shadow-2xl transition-all">
      {/* Header with 3D Status Badges */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <span>Pure 3D Interactive Body Map (শারীরিক মানচিত্র)</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 uppercase">
                360° WebGL
              </span>
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            শরীরের যে স্থানে সমস্যা, ৩D মডেলে সরাসরি সেই অঙ্গে বা লেবেলে ক্লিক করুন। প্রাথমিক কারণ ও সঠিক ডাক্তার দেখানো হবে।
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs text-slate-400">Selected Organ:</span>
          <span className="px-3.5 py-1.5 text-xs font-bold rounded-full bg-gradient-to-r from-cyan-500/20 to-teal-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm flex items-center gap-2">
            <span className="text-base">{currentGuidance.emoji}</span>
            <span>{currentGuidance.banglaName}</span>
          </span>
        </div>
      </div>

      <MedicalDisclaimer />

      {/* Main 3D Viewport & Diagnostic Panel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mt-4">
        {/* LEFT: 3D WEBGL VIEWER WITH PROJECTED TAGS (7 Columns) */}
        <div className="lg:col-span-7 flex flex-col justify-between p-3.5 sm:p-5 rounded-2xl bg-gradient-to-b from-[#071329] via-[#050b18] to-[#040812] border border-cyan-500/30 relative overflow-hidden min-h-[540px] shadow-inner">
          {/* Top 3D Control Toolbar */}
          <div className="flex items-center justify-between gap-2 z-10 text-xs select-none">
            <div className="flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-lg">
              <button
                onClick={() => setPresetView('FRONT')}
                className="px-3 py-1 rounded-lg font-bold text-slate-200 hover:bg-white/10 hover:text-white transition-all cursor-pointer active:scale-95"
                title="Front View"
              >
                সামনে (Front)
              </button>
              <button
                onClick={() => setPresetView('BACK')}
                className="px-3 py-1 rounded-lg font-bold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all cursor-pointer active:scale-95 flex items-center gap-1"
                title="Back View (Inspect Spine)"
              >
                <span>পিছন (Back)</span>
                <span className="text-[10px] bg-emerald-500 text-slate-950 px-1 rounded font-black">মেরুদণ্ড</span>
              </button>
              <button
                onClick={() => setPresetView('HEAD')}
                className="px-2.5 py-1 rounded-lg font-semibold text-slate-300 hover:bg-white/10 transition-colors cursor-pointer"
                title="Head Focus"
              >
                🧠 মাথা
              </button>
              <button
                onClick={() => setPresetView('TORSO')}
                className="px-2.5 py-1 rounded-lg font-semibold text-slate-300 hover:bg-white/10 transition-colors cursor-pointer"
                title="Chest Focus"
              >
                ❤️ বুক
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-lg">
              <button
                onClick={() => setAutoRotate(!autoRotate)}
                className={`p-1.5 rounded-lg transition-all cursor-pointer active:scale-90 ${
                  autoRotate ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/50' : 'text-slate-400 hover:text-white'
                }`}
                title="Toggle 360° Turntable Rotation"
              >
                <RotateCw className={`w-4 h-4 ${autoRotate ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={() => setWireframeMode(!wireframeMode)}
                className={`p-1.5 rounded-lg transition-all cursor-pointer active:scale-90 ${
                  wireframeMode ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/50' : 'text-slate-400 hover:text-white'
                }`}
                title="Toggle X-Ray Wireframe Mode"
              >
                <Layers className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPresetView('RESET')}
                className="px-2.5 py-1 rounded-lg text-slate-300 hover:text-white font-bold cursor-pointer"
                title="Reset Camera"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Three.js Canvas Container & Pinned 3D Interactive Hotspot Labels */}
          <div className="w-full h-[440px] sm:h-[480px] my-1 relative flex items-center justify-center overflow-hidden">
            {/* Pure Three.js Canvas Mount Node */}
            <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {/* SCREEN-SPACE PROJECTED 3D TAGS OVER THE BODY (Follows 3D coordinates!) */}
            {Object.values(BODY_REGIONS).map((region) => {
              const isSelected = selectedArea === region.id;
              return (
                <button
                  key={region.id}
                  ref={(el) => {
                    badgeDomRefs.current[region.id] = el;
                  }}
                  onClick={() => handleSelectArea(region.id)}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    willChange: 'transform, opacity',
                  }}
                  className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all duration-150 cursor-pointer select-none active:scale-90 shadow-xl z-20 ${
                    isSelected
                      ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 font-black border-white shadow-cyan-500/40 ring-2 ring-cyan-400 scale-105'
                      : 'bg-slate-900/90 hover:bg-slate-800 text-white border-cyan-500/40 hover:border-cyan-400 hover:scale-105'
                  }`}
                  title={`Click to inspect ${region.name}`}
                >
                  <span className="text-sm shrink-0">{region.emoji}</span>
                  <div className="flex flex-col text-left leading-tight">
                    <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
                      {region.banglaName.split(',')[0]}
                    </span>
                    <span
                      className={`text-[9px] font-medium whitespace-nowrap ${
                        isSelected ? 'text-slate-900' : 'text-cyan-300'
                      }`}
                    >
                      {region.simpleSubtitle.split(',')[0]}
                    </span>
                  </div>
                </button>
              );
            })}

            {/* Initial Loading Overlay */}
            {!mounted && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 pointer-events-none z-30">
                <Activity className="w-7 h-7 animate-spin text-cyan-400" />
                <span className="text-xs text-cyan-300 mt-2 font-medium">Loading 3D Anatomy Hologram...</span>
              </div>
            )}
          </div>

          {/* Bottom HUD Overlay Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 z-10 pt-2 border-t border-white/10 text-xs text-slate-300 select-none">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                মাউস দিয়ে <strong>৩৬০° ঘুরান</strong> • যেকোনো <strong>অঙ্গে বা লেবেলে ক্লিক করুন</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-cyan-400 text-[10px]">
              <span>HOLO-MED 3D</span>
              <span>•</span>
              <span>60 FPS</span>
            </div>
          </div>
        </div>

        {/* RIGHT: COMPREHENSIVE CLINICAL ASSESSMENT & TRIAGE PANEL (5 Columns) */}
        <div className="lg:col-span-5 flex flex-col justify-between p-6 rounded-2xl bg-slate-950/90 border border-cyan-500/30 space-y-4 shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4" />
                প্রাথমিক স্বাস্থ্য মূল্যায়ন ও গাইডেন্স
              </span>
              <span
                className={`px-3 py-1 text-[11px] font-black rounded-full uppercase border shadow-sm ${
                  currentGuidance.severity === 'High'
                    ? 'bg-rose-500/25 text-rose-300 border-rose-500/50'
                    : currentGuidance.severity === 'Moderate'
                    ? 'bg-amber-500/25 text-amber-300 border-amber-500/50'
                    : 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50'
                }`}
              >
                ঝুঁকির মাত্রা: {currentGuidance.severity}
              </span>
            </div>

            <div className="flex items-center gap-2.5 mb-1">
              <span className="text-3xl">{currentGuidance.emoji}</span>
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-white leading-tight">
                  {currentGuidance.banglaName}
                </h3>
                <h4 className="text-xs font-semibold text-cyan-400">
                  {currentGuidance.name} ({currentGuidance.simpleSubtitle})
                </h4>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-200 mt-3 leading-relaxed bg-white/5 p-3 rounded-xl border border-white/5">
              {currentGuidance.guidance}
            </p>

            {/* Common Symptoms Tag List */}
            <div className="mt-4">
              <div className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-cyan-400" />
                <span>এই অঙ্গের সাধারণ লক্ষণসমূহ (Common Symptoms):</span>
              </div>
              <div className="space-y-1.5">
                {currentGuidance.commonSymptoms.map((symptom, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-xl bg-slate-900 border border-cyan-500/20 text-cyan-200 text-xs font-medium flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{symptom}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recommended Action Box */}
            <div className="mt-4 p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/40 flex items-start gap-2.5 text-xs text-cyan-100">
              <AlertCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-white mb-0.5">কী করা উচিত (Recommended Action):</strong>
                <span>{currentGuidance.recommendedAction}</span>
              </div>
            </div>
          </div>

          {/* 1-Click Specialist Booking CTA Button */}
          <div className="pt-4 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>সংশ্লিষ্ট বিভাগ:</span>
              <strong className="text-cyan-300 font-bold">{currentGuidance.specialty}</strong>
            </div>

            <Link
              href={`/doctors?department=${currentGuidance.department}`}
              prefetch={true}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-black text-sm bg-gradient-to-r from-teal-400 via-cyan-400 to-blue-500 text-slate-950 hover:brightness-110 shadow-xl shadow-cyan-500/25 transition-all active:scale-95 cursor-pointer"
            >
              <Stethoscope className="w-4 h-4" />
              <span>{currentGuidance.specialty} ডাক্তার দেখান</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* EASY QUICK-JUMP ANATOMICAL CARDS (Ideal for anyone to tap and understand!) */}
      <div className="mt-6 pt-5 border-t border-white/10">
        <div className="text-xs sm:text-sm font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span>দ্রুত যে কোনো অঙ্গে যাওয়ার বাটন (Quick Tap):</span>
          <span className="text-[11px] text-slate-400 lowercase font-normal">
            (নিচের যেকোনো একটিতে চাপ দিলে ৩D মডেল স্বয়ংক্রিয়ভাবে ওই অঙ্গে ফোকাস করবে)
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {Object.values(BODY_REGIONS).map((region) => {
            const isSelected = selectedArea === region.id;
            return (
              <button
                key={region.id}
                onClick={() => handleSelectArea(region.id)}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-gradient-to-r from-cyan-500/25 to-teal-500/25 border-cyan-400 text-white shadow-lg shadow-cyan-500/25 ring-2 ring-cyan-400/50'
                    : 'bg-slate-950/60 hover:bg-slate-800/80 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <span className="text-2xl mb-1">{region.emoji}</span>
                <span className="font-bold text-xs truncate max-w-full text-white">
                  {region.banglaName.split(',')[0]}
                </span>
                <span className="text-[10px] text-cyan-300 font-medium truncate max-w-full mt-0.5">
                  {region.simpleSubtitle.split(',')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
