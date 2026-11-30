# AuraHealth — Step-by-Step Testing & Evaluation Manual

This manual is written for evaluators, teachers, developers, and new users to test and verify every active feature in **AuraHealth**.

---

## 🔑 1. Pre-Configured Demo Accounts

All pre-seeded demo accounts share the standard password: **`password123`**

| Role | Name | Email | Default Password | Primary Features to Test |
| :--- | :--- | :--- | :--- | :--- |
| **PATIENT** | Tanvir Hasan | `patient@aurahealth.com` | `password123` | Vitals, Body Map, Doctor Booking, Video Call, Vault, Pill-Box, Emergency ID, SOS |
| **PATIENT** | Swapon Barman | `swapon@gmail.com` | `password123` | Patient Health Suite, Bed Hold, Diagnostics, Pharmacy, Follow-up |
| **DOCTOR** | Prof. Dr. M. A. Rashid | `dr.rashid@aurahealth.com` | `password123` | Cardiologist Portal, Video Calling, E-Prescription Builder, Schedule Control |
| **DOCTOR** | Dr. Tabassum Kabir | `sanjidaakter2310@gmail.com` | `password123` | Neurologist Portal, Availability Management (`/doctor/profile`), WebRTC Video Call |
| **DOCTOR** | Dr. Nusrat Jahan | `dr.nusrat@aurahealth.com` | `password123` | Gynecologist & Obstetrician Portal, Prescription History |
| **ADMIN** | Ashif Kayes | `ashifsarkar28@gmail.com` | `password123` | Admin Governance (`/admin`), BMDC Doctor Approval/Rejection, Platform Analytics |

> [!TIP]
> **Base URL:** Ensure your local server is running at **`http://localhost:3000`** (or `http://localhost:3001` if port 3000 was in use).

---

## 🧪 2. Hands-On Test Walkthroughs (Module-by-Module)

---

### Test 1: Patient Vital Entry & Dynamic Trend Lines (FR-03 & FR-04)
1. Navigate to **`http://localhost:3000/auth/login`**.
2. Sign in as **`patient@aurahealth.com`** / **`password123`**.
3. On the **Patient Dashboard (`/dashboard`)**, locate the **Dynamic Vital Analytics** panel.
4. Click **`+ Record New Vital`** button:
   - **Select Biomarker:** Blood Pressure, Blood Glucose, or Weight.
   - **Enter Value:** e.g., Systolic: `125`, Diastolic: `82`.
   - **Click "Save Vital Record"**.
5. **Expected Result:** 
   - A success banner confirms the entry.
   - The current reading card updates immediately.
   - The Recharts trend graph renders a new chronological data point.
   - Refresh the browser (F5) to confirm data persists from SQLite database.

---

### Test 2: Interactive Anatomical Body Map Triage (FR-05 & NFR-17)
1. On the dashboard (`/dashboard`), scroll to the **Interactive Anatomical Canvas (Body Map)**.
2. Click on different anatomical zones:
   - **Head:** Suggests Neurologists and primary guidance for tension headaches, migraines, dizziness.
   - **Chest:** Suggests Cardiologists / Pulmonologists and guidance for palpitations or chest pressure.
   - **Abdomen:** Suggests Gastroenterologists and dietary advice.
3. Observe the medical disclaimer banner prominently visible underneath the body map (NFR-17).
4. Click on any recommended doctor link to navigate directly to their filtered booking card.

---

### Test 3: Medical Vault & Document Inspection (FR-06)
1. On the dashboard, scroll down to the **Medical Vault & Chronological Timeline** section.
2. Click between category filter tabs:
   - **All Documents**
   - **Prescriptions (প্রেসক্রিপশন)**
   - **Lab Reports (টেস্ট রিপোর্ট)**
   - **Discharge Summary**
3. On any record card, click **`View / Open Document`**:
   - For lab reports (e.g. Lipid Profile, Chest X-Ray), the official report viewer modal opens showing detailed clinical parameters and reference intervals.
   - For prescriptions, the modal opens showing medicine dosage, diagnosis, and doctor BMDC details.

---

### Test 4: Doctor Discovery & Multi-Filter Booking (FR-07 & FR-08)
1. Navigate to **`http://localhost:3000/doctors`** (or click **Find Doctors** in navbar).
2. **Test Multi-Filtering:**
   - In the **Department / Specialty** dropdown, select `Cardiology`. Observe that only cardiologists appear.
   - Adjust the **Max Consultation Fee** slider (e.g. max 1,000 BDT).
   - Filter by **Minimum Rating (4.5★)**.
   - Combine filters to verify that only doctors matching all criteria remain visible.
3. **Test Slot Booking:**
   - Click **`Book Appointment`** on any verified doctor (e.g. `Prof. Dr. M. A. Rashid`).
   - Pick an upcoming date on the calendar.
   - Select an available time slot (e.g. `10:00 AM`).
   - Enter problem notes (e.g., *"Mild chest tightness during stairs climbing"*).
   - Click **`Confirm & Book Appointment`**.
4. **Expected Result:**
   - Booking confirmation displays the unique Telehealth Room ID.
   - The appointment appears in your dashboard under **"Confirmed Teleconsultation"**.

---

### Test 5: Peer-to-Peer WebRTC Video Call & Live Chat (FR-09)
*To experience the real-time two-way connection, use two browser windows (Normal Window + Incognito Window).*

1. **Window 1 (Patient):**
   - Logged in as `patient@aurahealth.com`.
   - On the dashboard, find your confirmed appointment banner and click **`Join HD Video Consultation`** (URL: `/consult/[appointmentId]`).
   - Allow camera/mic permissions in the browser prompt.
2. **Window 2 (Doctor):**
   - Open an **Incognito / Private Window**.
   - Log in as the corresponding doctor (e.g. `dr.rashid@aurahealth.com` or `sanjidaakter2310@gmail.com`).
   - On the doctor portal, find the patient appointment and click **`Join Video Call`**.
3. **Observe P2P Media & Chat Exchange:**
   - Both windows display the green **`Connected`** badge and **`Chat connected`** status.
   - **Live Chat:** Type `Hello Doctor` in Window 1 and press Send. It appears instantaneously in Window 2 without any page reload!
   - **Screen Share:** Click the monitor icon button at the bottom of Window 1 to share your screen. Window 2 immediately displays the shared screen in high definition.
   - **Audio / Video Controls:** Toggle mic mute and camera on/off. Notice media tracks react immediately.
4. Click **`Leave Consultation`** to terminate the session cleanly.

---

### Test 6: Doctor E-Prescription Builder & PDF Download (FR-10 & FR-11)
1. Logged in as a Doctor (e.g. `dr.rashid@aurahealth.com` or `sanjidaakter2310@gmail.com`):
2. Click **`Write E-Prescription`** (or go to `/prescriptions/create`).
3. Notice that if you just finished a consultation, the patient's name, ID, and previous vitals are auto-populated.
4. **Fill Prescription Details:**
   - **Diagnosis:** e.g., *"Acute Tension Headache & Muscle Spasm"*
   - **Medicines:**
     - Medicine 1: `Tab. Paracetamol 500mg` | `1+0+1` | `After meals` | `5 days`
     - Click **`+ Add Another Medicine`**
     - Medicine 2: `Cap. Esomeprazole 20mg` | `1+0+0` | `Before breakfast` | `7 days`
   - **Investigations:** `Complete Blood Count (CBC)`
   - **Advice:** `Maintain regular sleep schedule and reduce screen time.`
5. Click **`Save & Issue Prescription`**.
6. **Expected Result:**
   - The prescription is generated and saved.
   - Navigate to `/prescriptions` or click **`Download PDF`**:
   - The browser downloads or renders the official PDF generated directly from `/api/prescriptions/[id]/pdf` containing physician credentials, clinical Rx formatting, and digital verification seal.

---

### Test 7: Routine Tracker & Medication Pill-Box (FR-12)
1. Navigate to **`http://localhost:3000/routine`**.
2. Examine the four daily time drawers: **Morning (সকাল)**, **Noon (দুপুর)**, **Evening (সন্ধ্যা)**, and **Night (রাত)**.
3. Click **`Take Dose`** on any medication card:
   - Notice the audible **chime tone** produced by the Web Audio API.
   - The remaining course days counter updates and adherence is recorded.
4. Click **`+ Add Medication`** to schedule a new daily dose:
   - Enter Medicine: `Tab. Vitamin C`
   - Select Dosage: `500mg`, Timing: `MORNING`
   - Click Save to see it instantly added to the morning drawer.

---

### Test 8: Hospitals Live Bed Radar & Pre-Arrival Bed Hold
1. Navigate to **`http://localhost:3000/hospitals`** (or click **Bed Radar** in navbar).
2. **Observe Real-Time Geolocation & Distances:**
   - Allow browser location access when prompted.
   - Notice each hospital (e.g. Popular Diagnostic, LabAid Specialized, DMCH, Square Hospital) displays its exact geodesic distance in kilometers and estimated ambulance travel time (ETA in minutes) calculated using the Haversine formula from your current coordinates.
3. **Filter Beds:**
   - Click filter pills: `ICU`, `CCU`, `NICU`, `HDU`, `General`.
   - Toggle *"শুধুমাত্র ভেন্টিলেটর যুক্ত আইসিইউ"* (Only Ventilator ICUs).
4. **Test 30-Minute Emergency Bed Hold:**
   - Click the red button: **`প্রি-অ্যারাইভাল বেড হোল্ড`** on any hospital card.
   - A modal displays the 30-minute emergency reservation countdown timer, unique hold token (e.g. `HOLD-ICU-73921`), priority code, and a one-click Google Maps GPS navigation link.

---

### Test 9: Digital Emergency Medical ID & QR Code
1. Click on the user profile badge in the navbar and select **`Digital Medical ID`** (or navigate to `/medical-id/[id]`).
2. Observe your personal Emergency Health Passport:
   - Blood Group badge (e.g. `O+`).
   - Chronic Allergies and Medical Conditions.
   - Emergency SOS Contact numbers.
   - Organ Donor status badge.
3. Point your smartphone camera at the high-contrast QR code on screen:
   - It opens the zero-login emergency medical ID view, allowing first responders and emergency paramedics to instantly inspect critical medical parameters without needing account access.

---

### Test 10: 24/7 Rapid Emergency Care & SOS Broadcast
1. Navigate to **`http://localhost:3000/emergency`**.
2. **Test Emergency SOS Broadcast:**
   - Click the large glowing red button: **`জরুরি SOS চালু করুন`**.
   - An audible dual-tone emergency siren alerts nearby individuals.
   - Displays pre-filled WhatsApp and SMS broadcast buttons containing live GPS coordinates for your emergency contacts.
3. **Test Blood Donor Radar:**
   - Scroll down to the **Emergency Blood Bank** section.
   - Filter voluntary blood donors by Blood Group (e.g. `B+` or `O-`).
   - Click **`জরুরি রক্তের রিকোয়েস্ট পোস্ট করুন`** to broadcast an urgent blood requirement.

---

### Test 11: E-Pharmacy & Generic Medicine Price Comparator
1. Navigate to **`http://localhost:3000/pharmacy`**.
2. **Browse Medicine Catalogue:**
   - Search for common medicines like `Napa`, `Sergel`, `Monas`, or `Seclo`.
   - Add items to your shopping cart.
3. **Test Generic Price Comparator:**
   - Click the **Generic Comparator** tab.
   - Select an expensive branded medicine (e.g. `Sergel 20mg`).
   - The engine automatically displays approved generic bio-equivalents (e.g. `Esomeprazole 20mg` by alternative certified manufacturers) and computes the exact cost savings percentage in BDT!

---

### Test 12: Home Diagnostics & AI Lab Report Explainer
1. Navigate to **`http://localhost:3000/diagnostics`**.
2. **Home Sample Collection:**
   - Select diagnostic packages (e.g. `CBC`, `Lipid Profile`, `HbA1c Diabetes Check`).
   - Click **`Book Home Collection`**, select preferred date and address, and confirm.
3. **AI Report Explainer:**
   - Switch to the **AI Report Explainer** tab.
   - Select or upload a test laboratory report (e.g. Lipid Profile).
   - Click **`Explain with AuraHealth AI`**:
   - The AI engine parses complex clinical values (Cholesterol, Triglycerides, HDL/LDL) and outputs an easy-to-read summary in conversational Bengali and English with diet and lifestyle recommendations.

---

### Test 13: 7-Day Free Follow-Up Chat & Symptom Triage
1. Navigate to **`http://localhost:3000/followup`**.
2. **Follow-Up Thread:**
   - Open a consultation thread with your doctor.
   - Send follow-up recovery updates or query dosage doubts.
3. **AI Symptom Triage:**
   - Click **`AI Symptom Triage Checker`**.
   - Select primary symptoms (e.g. High fever, productive cough, shortness of breath).
   - The assistant calculates triage risk and advises whether home management or emergency department admission is indicated.

---

### Test 14: Admin Governance Portal (FR-14 & NFR-15)
1. Log out and sign in with the Admin account:
   - **Email:** `ashifsarkar28@gmail.com`
   - **Password:** `password123`
2. Navigate to **`http://localhost:3000/admin`**.
3. **Verify Pending Doctors (FR-14):**
   - Locate the **BMDC Verification Queue**.
   - Review pending doctor profiles showing their BMDC registration numbers, degrees, and hospital affiliations.
   - Click **`Approve (Verify)`** or **`Reject`**.
   - Notice the status updates immediately and a timestamped audit log entry is recorded.
4. **Inspect Analytics & Audit Logs:**
   - View real-time charts displaying weekly patient consultation volume, verified physician counts, and platform revenue.
   - Inspect the non-sensitive operational audit trail documenting administrative approvals and system events.

---

## 🔒 3. Concurrency & Security Test Cases (NFR Verification)

### Double-Booking Prevention Test (NFR-03 & FR-08)
1. Open two separate browser tabs logged into different patient accounts.
2. Both patients navigate to the same doctor and select the **exact same date and time slot**.
3. Patient A clicks "Confirm Booking" first. The slot is reserved (`200 OK`).
4. Patient B clicks "Confirm Booking" moments later.
5. **Expected Result:**
   - Patient B's request is safely rejected with a `409 Conflict` error: *"This time slot has already been booked. Please choose another available slot."*
   - An audit log of type `APPOINTMENT_SLOT_CONFLICT` is generated. No double booking occurs.

### Password Security Verification (NFR-05)
1. Inspect the SQLite database file (`prisma/dev.db`) using any SQLite viewer.
2. Look at the `User` table:
   - The `password` column contains secure 60-character bcrypt hash strings starting with `$2a$10$...`.
   - No plaintext passwords exist in the database.
