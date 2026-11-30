# AuraHealth — Official Documentation & Architecture Guide

Welcome to the comprehensive documentation for **AuraHealth (Aesthetic Personal Health Intelligence & Telemedicine Suite)**. This documentation provides a complete breakdown of every existing feature, system architecture, clinical workflows, and hands-on testing instructions.

---

## 📚 Documentation Index

1. **[🌟 Beginner Quick-Start Guide (`BEGINNER_QUICK_START.md`)](file:///d:/ip%20project/docs/BEGINNER_QUICK_START.md)** *(Start Here!)*
   - একদম নতুনদের জন্য মাত্র ৫ মিনিটে পুরো অ্যাপটি চালানো ও টেস্ট করার সবচেয়ে সহজ বাংলা/ইংরেজি গাইড।
   - লগইন একাউন্ট, পাসওয়ার্ড এবং প্রতিটি বাটনে চাপ দিয়ে কী দেখতে হবে তার ছবি ও বর্ণনা।

2. **[Testing & User Evaluation Guide (`TESTING_AND_USER_GUIDE.md`)](file:///d:/ip%20project/docs/TESTING_AND_USER_GUIDE.md)**
   - Ready-to-use demo accounts & credentials (Patient, Doctor, Admin).
   - Step-by-step test cases for every button, modal, form, and page with edge case validation.

3. **[Feature Documentation (`FEATURE_DOCUMENTATION.md`)](file:///d:/ip%20project/docs/FEATURE_DOCUMENTATION.md)**
   - Detailed functional and technical explanation of all 14 active modules in the current build.
   - Clinical workflows, real-world benefits, and technical implementation details.

---

## 🏥 Platform Overview

**AuraHealth** is an integrated digital clinic and personal health companion inspired by Apple Health and modern fintech dashboards. It bridges the critical gap between patients, verified medical practitioners, emergency response units, and diagnostic laboratories in Bangladesh.

### Core Capabilities at a Glance:
- **Personal Health Canvas:** Vital tracking with Recharts trend lines, interactive anatomical body map triage, and chronological medical vault.
- **Smart Telemedicine:** Multi-filter doctor discovery, real-time slot booking, peer-to-peer WebRTC HD video calling with live chat, and instant e-prescription builder with PDF export.
- **Emergency Hospital Radar:** Real-time ICU/CCU bed availability tracking, live GPS-based distance and travel ETA calculation, and 30-minute pre-arrival bed holding.
- **Digital Emergency Medical ID:** Instant QR-code health passport for first responders (blood group, emergency contacts, allergies, critical medical history).
- **Rapid SOS Care & Blood Bank:** 1-tap emergency SOS broadcast, emergency contact dispatch, and real-time blood donor search and blood request network.
- **E-Pharmacy & Generic Drug Comparator:** Medicine search, generic alternative comparison showing cost savings, and online prescription orders.
- **Home Diagnostics & AI Explainer:** Home diagnostic test booking and AI-driven plain-language lab report explanation.
- **Post-Consultation Care:** 7-day free doctor follow-up chat thread and AI symptom checker.
- **Admin Governance Portal:** BMDC registration verification workflow and hospital/doctor analytics dashboard.

---

## 🛠️ Technology Stack

| Layer | Technology Choice | Purpose & Architectural Benefit |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js 14 (App Router, React 18)** | Server-side rendering, ultra-fast client-side page transitions, optimized static generation. |
| **Styling & Theme** | **Tailwind CSS + Glassmorphism** | Aesthetic dark/light medical UI, emerald neon accents, responsive 360px to 4K layouts. |
| **Component Icons** | **Lucide React** | Consistent, lightweight vector medical and navigation iconography. |
| **Data Visualization** | **Recharts** | Interactive SVG charts for blood pressure, blood glucose, and body weight trend lines. |
| **Database & ORM** | **Prisma ORM with SQLite** | Fully type-safe relational schema, automated migrations, instant query performance. |
| **Real-Time WebRTC** | **PeerJS + Google STUN Server** | Peer-to-peer HD video/audio consultation and real-time DataChannel chat with zero server latency. |
| **Authentication & RBAC** | **Bcrypt.js + Secure HttpOnly Cookies** | Salted password hashing, role-based access control (`PATIENT`, `DOCTOR`, `ADMIN`). |
| **Email & OTP Service** | **Nodemailer (Gmail SMTP)** | 6-digit cryptographic verification code delivery for patient/doctor registration. |

---

## ⚡ Quick Start for Developers & Evaluators

1. **Clone & Install Dependencies:**
   ```bash
   git clone https://github.com/Ashif-Kayes/AuraHealth.git
   cd AuraHealth
   npm install
   ```

2. **Environment Configuration:**
   Copy `.env.example` to `.env.local` and set required environment variables:
   ```bash
   cp .env.example .env.local
   ```

3. **Database Setup & Demo Data Seeding:**
   ```bash
   npx prisma migrate dev --name init
   node prisma/seed.js
   ```

4. **Run Development Server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.
