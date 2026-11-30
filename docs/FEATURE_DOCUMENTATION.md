# AuraHealth — Comprehensive Feature Documentation

This document provides an exhaustive breakdown of all active features currently built and functioning in the **AuraHealth** codebase.

---

## 1. Authentication & Role-Based Access Control (RBAC)

### 1.1 Architectural Design
AuraHealth enforces a three-tier role-based access system:
- **`PATIENT`**: Primary consumers who track vitals, book doctor appointments, consult via video, maintain medical vaults, buy medicines, and manage emergency medical IDs.
- **`DOCTOR`**: Licensed medical practitioners who manage their consulting schedule, conduct video calls, review patient diagnostic history, and issue digital prescriptions.
- **`ADMIN`**: Platform administrators responsible for BMDC license verification, doctor profile approvals/rejections, and system-wide clinic analytics.

### 1.2 Key Capabilities
- **Salted Password Security (NFR-05):** Passwords are cryptographically salted and hashed using `bcryptjs` (cost factor: 10) before database persistence. Plaintext passwords are never stored.
- **6-Digit Email OTP Verification:** New user registration requires verified proof of email ownership using a temporary 6-digit cryptographic code sent via Gmail SMTP.
- **Doctor Self-Registration Workflow (FR-13):** Doctors register with their BMDC registration number, qualifications, specialization, department, and visiting hospital. Their profiles are immediately marked with `verificationStatus: 'PENDING'` and excluded from public search until verified by an Administrator.
- **Session Management:** Secure HttpOnly session cookies (`aura_session`) prevent XSS attacks while maintaining persistent sessions across page reloads.

---

## 2. Patient Health Canvas & Dynamic Vitals Analytics

**Route:** [`/dashboard`](file:///d:/ip%20project/src/app/dashboard/page.tsx)  
**Components:** [`VitalTracker.tsx`](file:///d:/ip%20project/src/components/VitalTracker.tsx), [`BodyMap.tsx`](file:///d:/ip%20project/src/components/BodyMap.tsx)

### 2.1 Dynamic Vital Tracking (FR-03 & FR-04)
- **Supported Biomarkers:**
  - **Blood Pressure (BP):** Systolic & Diastolic readings in mmHg with clinical category tagging (Normal, Elevated, Stage 1/2 Hypertension).
  - **Blood Glucose:** Fasting or Random sugar levels in mg/dL.
  - **Body Weight & BMI:** Metric weight in kg with automated BMI calculation and health category feedback.
  - **Resting Heart Rate:** Pulse rate in beats per minute (bpm).
- **Interactive Recharts Visualization:** Real-time chronological trend lines render historical data points with tooltips, date filters, and normal clinical reference ranges.

### 2.2 Interactive Anatomical Body Map (FR-05 & NFR-17)
- **Visual Anatomy Canvas:** Interactive SVG anatomical illustration allowing patients to select specific bodily regions (Head & Brain, Chest & Cardiovascular, Abdomen & Gastrointestinal, Spine & Back, Limbs & Joints).
- **Immediate Primary Guidance:** Clicking any anatomical zone displays primary self-care advice, urgency triage, and matching medical specialist recommendations (e.g., selecting Chest suggests Cardiologists and Pulmonologists).
- **Medical Safety Disclaimer (NFR-17):** Prominently displays legal medical notices clarifying that body-map outputs are informational guidance and never a substitute for certified emergency medical diagnosis.

---

## 3. Medical Vault & Digital Chronological Timeline

**Route:** Accessible from [`/dashboard`](file:///d:/ip%20project/src/app/dashboard/page.tsx)  
**Component:** [`MedicalVault.tsx`](file:///d:/ip%20project/src/components/MedicalVault.tsx)

### 3.1 Chronological Health Timeline (FR-06)
- **Categorized Health Records:**
  - **Prescriptions:** Digital e-prescriptions issued during telemedicine sessions or uploaded physical prescriptions.
  - **Lab Reports:** Blood panels, Lipid profiles, Urine analysis, Radiology scans.
  - **Discharge Summaries:** Inpatient hospital release certificates and treatment notes.
- **Visual Timeline Feed:** Documents are arranged along an aesthetic vertical timeline sorted by date, displaying doctor name, diagnostic facility, file type badge, and clinical notes.

### 3.2 Integrated Document Viewer
- **Modal Preview:** Built-in PDF and image viewer modals allow users to inspect diagnostic reports, prescription medication tables, and clinical instructions directly in the browser without downloading third-party tools.

---

## 4. Smart Telemedicine & Doctor Finder Engine

**Route:** [`/doctors`](file:///d:/ip%20project/src/app/doctors/page.tsx)  
**Backend:** [`/api/doctors/route.ts`](file:///d:/ip%20project/src/app/api/doctors/route.ts), [`/api/appointments/route.ts`](file:///d:/ip%20project/src/app/api/appointments/route.ts)

### 4.1 Multi-Filter Doctor Discovery (FR-07)
- **Advanced Filtration:** Filter hundreds of verified practitioners across:
  - **Department & Specialty:** Cardiology, Neurology, Gynecology, Dermatology, Pediatrics, Orthopedics, General Medicine.
  - **Consultation Fee Range:** Real-time sliding fee filter in BDT.
  - **Minimum Star Rating:** Filter by patient satisfaction score (4.0+, 4.5+, 4.8+).
  - **Practicing Hospital:** Filter by premier hospitals (BSMMU, DMCH, Evercare, Square, NICVD).
- **Verified BMDC Badging (FR-15):** Only practitioners with `verificationStatus: 'VERIFIED'` display the blue verification badge and appear in the public booking catalogue.

### 4.2 Real-Time Slot Booking Engine (FR-08)
- **Dynamic Slot Availability:** Doctors define custom working days and time slots. The system dynamically queries booked slots for any chosen calendar date.
- **Double-Booking Prevention (Concurrency Safe):** Atomically locks appointment slots; duplicate attempts on the same practitioner at the same time return a `409 Conflict` error and produce an audit log.
- **Automated Teleconsultation Room Generation:** Booking confirmation automatically creates a cryptographic meeting room ID (`aura-room-[timestamp]-[salt]`) for both doctor and patient.

---

## 5. WebRTC HD Video Consultation & Live Chat

**Route:** [`/consult/[appointmentId]`](file:///d:/ip%20project/src/app/consult/[appointmentId]/page.tsx)  
**Component:** [`VideoConsultation.tsx`](file:///d:/ip%20project/src/components/VideoConsultation.tsx)

### 5.1 Peer-to-Peer Telemedicine Calling (FR-09)
- **Direct WebRTC Streaming:** Powered by `peerjs` and Google's public STUN infrastructure (`stun.l.google.com:19302`) for seamless NAT traversal across firewalls and cellular networks.
- **Deterministic Peer Identification:**
  - Patient peer ID: `aura-[appointmentId]-patient`
  - Doctor peer ID: `aura-[appointmentId]-doctor`
- **Audio/Video Media Controls:**
  - Microphone mute/unmute toggle.
  - Camera enable/disable toggle.
  - **Adaptive Device Fallback:** If a device lacks a webcam or permission is denied, the system gracefully switches to an audio-only encrypted consultation without crashing.

### 5.2 Live Screen Sharing
- **Real-Time Clinical Screen Cast:** Doctors and patients can share diagnostic scans, lab charts, or medical records using the browser's native `getDisplayMedia` API. Seamlessly reverts to the camera stream when screen sharing terminates.

### 5.3 Real-Time P2P Chat DataChannel
- **Zero-Latency Consultation Messaging:** Text messages are transmitted directly over WebRTC DataChannels between patient and doctor browsers, enabling instantaneous exchange of medication notes, vital readings, and clinical feedback.

---

## 6. E-Prescription Builder & PDF Generator

**Route:** [`/prescriptions/create`](file:///d:/ip%20project/src/app/prescriptions/create/page.tsx), [`/prescriptions`](file:///d:/ip%20project/src/app/prescriptions/page.tsx)  
**Backend:** [`/api/prescriptions/route.ts`](file:///d:/ip%20project/src/app/api/prescriptions/route.ts), [`/api/prescriptions/[id]/pdf/route.ts`](file:///d:/ip%20project/src/app/api/prescriptions/[id]/pdf/route.ts)

### 6.1 Clinical E-Prescription Builder (FR-10)
- **Fast-Typing Doctor Interface:** Doctors can draft structured medical prescriptions with:
  - Clinical Diagnosis (ICD-ready description).
  - Multi-item Medication List: Brand/Generic Name, Dosage (e.g. 500mg), Frequency (e.g. 1+0+1), Timing (e.g. After meals), Duration (e.g. 7 days), and Special Physician Notes.
  - Recommended Diagnostic Investigations (e.g. CBC, Serum Creatinine, ECG).
  - General Lifestyle Advice and Dietary Restrictions.
  - Next Follow-up Visit interval (e.g. 14 days).
- **Auto-Sync to Medical Vault:** Submitting an e-prescription automatically creates a permanent entry in the patient's personal Medical Vault and marks the appointment as `COMPLETED`.

### 6.2 Server-Side Downloadable PDF (FR-11)
- **Dynamic PDF Endpoint:** Route `/api/prescriptions/[id]/pdf` streams an official, printable PDF document formatted with clinical letterhead, BMDC license credentials, patient demographics, prescription date, structured Rx table, and digital verification seal.

---

## 7. Routine Tracker & Medication Pill-Box

**Route:** [`/routine`](file:///d:/ip%20project/src/app/routine/page.tsx)  
**Component:** [`PillBox.tsx`](file:///d:/ip%20project/src/components/PillBox.tsx)

### 7.1 Daily Routine Medication Drawers (FR-12)
- **Time-Segmented Pill Organizers:** Medicines are categorized into clear daily drawers:
  - **Morning (সকাল):** Breakfast medications.
  - **Noon (দুপুর):** Midday doses.
  - **Evening (সন্ধ্যা):** Dusk doses.
  - **Night (রাত):** Bedtime medications.
- **Interactive Adherence Tracking:** Patients confirm consumed doses by clicking "Take Dose". The system produces an auditory confirmation chime using the Web Audio API (587Hz sine wave) and tracks remaining prescription supply days.
- **Custom Schedule Entry:** Patients can manually add medications specifying name, dosage, time, food relation, and course duration.

---

## 8. Hospitals Live Bed Radar & Pre-Arrival Bed Hold

**Route:** [`/hospitals`](file:///d:/ip%20project/src/app/hospitals/page.tsx)  
**Backend:** [`/api/hospitals/beds/route.ts`](file:///d:/ip%20project/src/app/api/hospitals/beds/route.ts)

### 8.1 Real-Time Bed Occupancy Radar
- **Live Critical Care Metrics:** Real-time counters tracking available beds across Dhaka's major government and private medical centers:
  - ICU (Intensive Care Unit) with dedicated ventilators.
  - CCU (Coronary Care Unit) for acute cardiac emergencies.
  - NICU (Neonatal Intensive Care Unit) for newborn critical care.
  - HDU (High Dependency Unit) for post-operative monitoring.
  - General & Cabin beds.
- **Dynamic Live GPS Distance & ETA Calculation:**
  - Automatically queries the browser's W3C Geolocation API or fallback IP locator.
  - Uses the spherical **Haversine formula** to calculate exact geodesic distance in kilometers between the patient's current coordinate and each hospital campus.
  - Computes real-time ambulance travel ETA based on live Dhaka traffic factors.

### 8.2 Pre-Arrival Emergency Bed Hold (30-Minute Priority Pass)
- **Instant Hold Reservation:** In acute emergencies, patients or relatives can hold an ICU/CCU bed for 30 minutes while en route.
- **Priority Token & Countdown Timer:** Generates a secure emergency reservation token (e.g. `BED-ICU-84920`) with a synchronized countdown timer.
- **One-Click Google Maps Navigation:** Provides direct GPS route navigation to the hospital's emergency gate.

---

## 9. Digital Emergency Medical ID Card & QR Scanner

**Route:** [`/medical-id/[id]`](file:///d:/ip%20project/src/app/medical-id/[id]/page.tsx)  
**Component:** [`DigitalMedicalIdModal.tsx`](file:///d:/ip%20project/src/components/DigitalMedicalIdModal.tsx)

### 9.1 Emergency Health Passport
- **Vital First-Responder Information:**
  - Blood Group (A+, B+, AB+, O+, Rh-factors).
  - Emergency SOS Contact numbers (Family, Guardian).
  - Documented Drug Allergies (e.g. Penicillin, NSAIDs, Sulfa).
  - Chronic Conditions (Hypertension, Diabetes, Asthma, Epilepsy).
  - Organ Donor Registration status.
- **Dynamic Emergency QR Code:** Generates a high-contrast QR code linked directly to the patient's emergency profile URL (`/medical-id/[uuid]`).
- **Zero-Login First-Responder Access:** Paramedics, emergency room physicians, or good samaritans can scan the QR code to instantly access critical life-saving medical data without requiring platform credentials.

---

## 10. 24/7 Rapid Emergency Care & SOS Broadcast

**Route:** [`/emergency`](file:///d:/ip%20project/src/app/emergency/page.tsx)  
**Backend:** [`/api/emergency/sos/route.ts`](file:///d:/ip%20project/src/app/api/emergency/sos/route.ts), [`/api/emergency/donors/route.ts`](file:///d:/ip%20project/src/app/api/emergency/donors/route.ts)

### 10.1 Emergency SOS Broadcast
- **1-Tap Panic Button:** Triggers an emergency broadcast state accompanied by a dual-tone auditory siren.
- **Instant Location Sharing:** Captures the patient's live GPS coordinates and generates pre-filled emergency dispatch messages for WhatsApp, SMS, and direct dialing to national emergency dispatch (999).

### 10.2 Emergency Blood Donor Radar & Blood Requests
- **Donor Directory:** Search verified voluntary blood donors by blood group and geographic district.
- **Emergency Blood Request Broadcast:** Patients can submit urgent blood requests detailing patient name, required units, hospital location, and contact numbers.

---

## 11. E-Pharmacy & Generic Drug Comparator

**Route:** [`/pharmacy`](file:///d:/ip%20project/src/app/pharmacy/page.tsx)  
**Backend:** [`/api/pharmacy/medicines/route.ts`](file:///d:/ip%20project/src/app/api/pharmacy/medicines/route.ts), [`/api/pharmacy/generic-compare/route.ts`](file:///d:/ip%20project/src/app/api/pharmacy/generic-compare/route.ts)

### 11.1 Online Pharmacy Store
- **Extensive Medicine Catalogue:** Search thousands of certified pharmaceutical items by brand or chemical generic molecule across major therapeutic categories (Antibiotics, Antihypertensives, Analgesics, Antidiabetics).
- **Cart & Prescription Upload:** Add medicines to a shopping basket, specify delivery addresses, and attach digital prescriptions.

### 11.2 Generic Medicine Price Comparator
- **Cost-Saving Health Intelligence:** Enter an expensive brand-name medicine (e.g. Napa Extra, Sergel, Seclo) and the engine analyzes DGDA chemical bio-equivalents. It displays identical generic formulations from approved manufacturers, calculating potential monetary savings in BDT (often 30% - 60% cheaper).

---

## 12. Home Diagnostics & AI Lab Report Explainer

**Route:** [`/diagnostics`](file:///d:/ip%20project/src/app/diagnostics/page.tsx)  
**Backend:** [`/api/diagnostics/tests/route.ts`](file:///d:/ip%20project/src/app/api/diagnostics/tests/route.ts), [`/api/diagnostics/ai-explain/route.ts`](file:///d:/ip%20project/src/app/api/diagnostics/ai-explain/route.ts)

### 12.1 Home Sample Collection Booking
- **Diagnostic Test Directory:** Browse standard pathology panels (Complete Blood Count, Lipid Profile, Liver Function Test, HbA1c, Thyroid Panel).
- **Home Appointment Booking:** Book certified phlebotomists for doorstep blood/sample collection with scheduled time slots and transparent laboratory pricing.

### 12.2 AI Diagnostic Report Explainer
- **Plain-Language Medical Translation:** Patients frequently struggle to comprehend complex diagnostic lab sheets. The AI Explainer parses biomarkers (e.g. Hemoglobin, LDL Cholesterol, SGPT), compares them against age-adjusted reference ranges, and generates an easily digestible explanation in Bengali and English with actionable dietary guidance.

---

## 13. 7-Day Free Follow-Up Chat & AI Symptom Triage

**Route:** [`/followup`](file:///d:/ip%20project/src/app/followup/page.tsx)  
**Backend:** [`/api/followup/messages/route.ts`](file:///d:/ip%20project/src/app/api/followup/messages/route.ts), [`/api/triage/route.ts`](file:///d:/ip%20project/src/app/api/triage/route.ts)

### 13.1 Post-Consultation Follow-Up Window
- **7-Day Patient-Doctor Communication:** Following any telemedicine session, patients enjoy a free 7-day direct chat thread with their attending doctor to clarify dosage instructions, report side effects, or share subsequent lab findings.

### 13.2 Automated AI Symptom Triage Assistant
- **Preliminary Medical Triage:** An interactive symptom questionnaire analyzes reported discomforts, fever duration, and vital anomalies to advise patients whether they need routine specialist consultation, home monitoring, or immediate emergency room care.

---

## 14. Admin Governance & Verification Portal

**Route:** [`/admin`](file:///d:/ip%20project/src/app/admin/page.tsx)  
**Backend:** [`/api/admin/doctors/route.ts`](file:///d:/ip%20project/src/app/api/admin/doctors/route.ts), [`/api/admin/verify/route.ts`](file:///d:/ip%20project/src/app/api/admin/verify/route.ts), [`/api/admin/analytics/route.ts`](file:///d:/ip%20project/src/app/api/admin/analytics/route.ts)

### 14.1 BMDC Registration Verification (FR-14)
- **Physician Compliance Queue:** Displays all doctor profiles registered on the platform with their submitted BMDC registration numbers, degrees, and hospital affiliations.
- **Approval & Rejection Controls:** Authorized Administrators can verify medical credentials against official registers and toggle verification status between `VERIFIED`, `REJECTED`, or `PENDING`. Only verified doctors receive the public blue badge and become bookable.

### 14.2 Platform Analytics & Audit Logging (NFR-15)
- **Clinical & Financial Metrics:** Interactive Recharts charts tracking weekly patient consultations, platform revenue, verified physician count, and bed-hold frequency.
- **Non-Sensitive Operational Audit Logs:** Every critical administrative action (doctor verification, slot collisions, emergency SOS dispatches) creates an immutable timestamped audit trail without disclosing confidential patient medical data.
