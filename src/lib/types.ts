export type UserRole = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface UserSession {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  doctorProfile?: DoctorProfileData | null;
}

export interface DoctorVerificationChecklist {
  hasBmdc: boolean;
  hasCertificate: boolean;
  hasNidOrPassport: boolean;
  hasSignature: boolean;
  hasAvatar: boolean;
  hasPhone: boolean;
  passedCount: number;
  totalCount: number;
  isReadyToApprove: boolean;
}

export interface DoctorProfileData {
  id: string;
  userId: string;
  bmdcRegNum: string;
  certificateUrl?: string;
  specialization: string;
  department: string;
  degrees: string;
  experienceYears: number;
  hospital: string;
  consultationFee: number;
  rating: number;
  totalReviews: number;
  bio?: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  availableDays: string;
  timeSlots: string;
  isOnLeave?: boolean;
  bookingMode?: 'AUTO' | 'MANUAL';
  maxPerSlot?: number;
  nidNumber?: string | null;
  nidDocUrl?: string | null;
  nidFileType?: string | null;
  passportNumber?: string | null;
  passportDocUrl?: string | null;
  passportFileType?: string | null;
  signatureUrl?: string | null;
  verificationChecklist?: DoctorVerificationChecklist;
  user?: {
    id?: string;
    name: string;
    email?: string;
    phone?: string;
    avatar?: string;
  };
}

export interface FamilyMemberData {
  id: string;
  guardianUserId: string;
  name: string;
  relationship: string;
  age?: number | null;
  gender?: string | null;
  bloodGroup?: string | null;
  phone?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  emergencyNotes?: string | null;
  avatarColor: string;
  createdAt: string;
  updatedAt?: string;
  stats?: {
    activeMedications: number;
    takenTodayCount: number;
    pendingTodayCount: number;
    overdueMedications: { id: string; medicineName: string; dosage: string; timing: string; timeString: string }[];
    vitalsCount: number;
    latestBp?: string | null;
    latestGlucose?: string | null;
    documentsCount: number;
    appointmentsCount: number;
    prescriptionsCount: number;
  };
}

export interface ActiveFamilyProfile {
  id: string;
  name: string;
  relationship: string;
  avatarColor: string;
  age?: number | null;
  bloodGroup?: string | null;
}

export interface VitalRecordData {
  id: string;
  userId: string;
  familyMemberId?: string | null;
  type: 'BP' | 'GLUCOSE' | 'WEIGHT' | 'HEART_RATE';
  systolic?: number;
  diastolic?: number;
  value: number;
  unit: string;
  status?: string;
  notes?: string;
  recordedAt: string;
}

export interface MedicalDocumentData {
  id: string;
  userId: string;
  familyMemberId?: string | null;
  title: string;
  category: 'PRESCRIPTION' | 'LAB_REPORT' | 'VACCINE' | 'DISCHARGE_SUMMARY';
  fileUrl: string;
  fileType: string;
  fileSize: number;
  doctorName?: string;
  hospital?: string;
  documentDate: string;
  notes?: string;
  createdAt: string;
}

export interface AppointmentSubmittedDoc {
  id: string;
  title: string;
  category: 'APPOINTMENT_RX_LINK' | 'APPOINTMENT_ATTACHMENT';
  fileUrl: string;
  fileType: string;
  createdAt: string;
}

export interface PatientReviewPayload {
  name: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  weight?: string | null;
  height?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  currentMedications?: string | null;
  emergencyNotes?: string | null;
  address?: string | null;
  nidNumber?: string | null;
  nidDocUrl?: string | null;
  nidFileType?: string | null;
  priorPrescriptions: PrescriptionData[];
}

export interface AppointmentQueueInfo {
  baseSlot: string;
  serialNumber: number | null;
  nowServingSerial: number | null;
  activeAppointmentId: string | null;
  patientsAhead: number;
  totalInQueue: number;
  isMyTurn: boolean;
  isHeld: boolean;
  extendedMinutes: number;
  maxPerSlot: number;
}

export interface AppointmentData {
  id: string;
  patientId: string;
  familyMemberId?: string | null;
  familyMember?: Pick<FamilyMemberData, 'id' | 'name' | 'relationship' | 'age' | 'bloodGroup' | 'allergies' | 'chronicConditions'> | null;
  doctorId: string;
  appointmentDate: string;
  timeSlot: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  problemDescription?: string;
  consultationType: 'VIDEO' | 'IN_PERSON';
  consultationFee: number;
  isPaid: boolean;
  meetingRoomId?: string;
  createdAt: string;
  patient?: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    avatar?: string | null;
  };
  doctor?: DoctorProfileData;
  prescription?: PrescriptionData;
  submittedDocs?: AppointmentSubmittedDoc[];
  patientReview?: PatientReviewPayload;
  queueInfo?: AppointmentQueueInfo;
}

export interface PrescriptionMedicine {
  name: string;
  dosage: string;
  frequency: string; // e.g. "1+0+1" or "3 times daily"
  timing: string;    // e.g. "After Meal"
  duration: string;  // e.g. "7 days"
  notes?: string;
}

export interface PrescriptionData {
  id: string;
  appointmentId?: string;
  patientId: string;
  familyMemberId?: string | null;
  familyMember?: Pick<FamilyMemberData, 'id' | 'name' | 'relationship' | 'age' | 'bloodGroup'> | null;
  doctorId: string;
  diagnosis: string;
  medicines: string; // JSON parsed or stringified
  investigations?: string;
  advice?: string;
  nextVisitDays?: number;
  createdAt: string;
  doctorSignatureUrl?: string | null;
  doctor?: DoctorProfileData;
  patient?: {
    name: string;
    email: string;
    phone?: string;
  };
}

export interface MedicationScheduleData {
  id: string;
  userId: string;
  familyMemberId?: string | null;
  medicineName: string;
  dosage: string;
  color: string;
  timing: 'MORNING' | 'NOON' | 'EVENING' | 'NIGHT';
  timeString: string;
  withFood: boolean;
  daysRemaining: number;
  isActive: boolean;
  lastTaken?: string;
}

export interface LabTestItem {
  id: string;
  name: string;
  code: string;
  category: string;
  categoryBn?: string;
  description: string;
  descriptionBn?: string;
  sampleType: string;
  sampleTypeBn?: string;
  fastingRequired: boolean;
  fastingInstructions?: string;
  reportDeliveryHours: number;
  price: number;
  parameters: string;
  popular: boolean;
}

export interface DiagnosticBookingData {
  id: string;
  userId: string;
  bookingNumber: string;
  patientName: string;
  patientPhone: string;
  patientAge?: number;
  patientGender?: string;
  address: string;
  city: string;
  preferredDate: string;
  timeSlot: string;
  testsJson: string;
  totalAmount: number;
  collectionFee: number;
  paymentMethod: string;
  paymentStatus: string;
  status: 'BOOKED' | 'TECHNICIAN_ASSIGNED' | 'SAMPLE_COLLECTED' | 'IN_LAB' | 'COMPLETED' | 'CANCELLED';
  technicianName?: string;
  technicianPhone?: string;
  technicianArriving?: string;
  sampleBarcodes?: string;
  vaultDocumentId?: string;
  reportSummary?: string;
  notes?: string;
  createdAt: string;
}

export interface AnalyzedParameterItem {
  parameter: string;
  value: number;
  unit: string;
  normalRange: string;
  status: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  bengaliMeaning: string;
  plainExplanationBn: string;
  dietAdviceBn: string;
}

export interface AiLabReportData {
  id: string;
  userId: string;
  reportTitle: string;
  testCategory: string;
  reportDate: string;
  patientAge?: number;
  patientGender?: string;
  findingsCount: number;
  analyzedParametersJson: string;
  overallBengaliSummary: string;
  riskLevel: 'OPTIMAL' | 'MILD_ATTENTION' | 'MODERATE_ALERT' | 'CRITICAL_URGENT';
  lifestyleAdviceBn?: string;
  dietaryRecommendationsBn?: string;
  questionsForDoctorBn?: string;
  vaultDocumentId?: string;
  isSavedToVault: boolean;
  createdAt: string;
}

export interface FollowupThreadData {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  expiresAt: string;
  isActive: boolean;
  lastMessageAt: string;
  createdAt: string;
  patient?: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  doctor?: DoctorProfileData;
  appointment?: AppointmentData;
  messages?: FollowupMessageData[];
  daysRemaining?: number;
  hoursRemaining?: number;
}

export interface FollowupMessageData {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: 'PATIENT' | 'DOCTOR' | 'BOT';
  text: string;
  attachmentUrl?: string;
  messageType: 'TEXT' | 'PRESCRIPTION_UPDATE' | 'DOSE_QUERY' | 'REPORT_SHARE';
  createdAt: string;
}

export interface SymptomTriageData {
  id: string;
  userId: string;
  chiefComplaint: string;
  symptomsJson: string;
  duration: string;
  severity: 'MILD' | 'MODERATE' | 'SEVERE';
  hasRedFlags: boolean;
  triageLevel: 'ROUTINE' | 'URGENT' | 'EMERGENCY';
  recommendedDepartment: string;
  recommendedDepartmentBn: string;
  triageReasoningBn: string;
  homeRemediesBn?: string;
  redFlagWarningsBn?: string;
  referredDoctorId?: string;
  createdAt: string;
}

export interface MedicineItem {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  unitPrice: number;
  stripSize: number;
  stripPrice: number;
  indicationBn: string;
  dosageGuidelineBn: string;
  category: string;
  inStock: boolean;
  isPopular: boolean;
  createdAt: string;
}

export interface GenericAlternativeItem {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  unitPrice: number;
  stripSize: number;
  stripPrice: number;
  indicationBn: string;
  dosageGuidelineBn: string;
  category: string;
  isReference: boolean;
  isCheapest: boolean;
  isPopular: boolean;
  savingsPercentVsReference: number;
  stripSavingsVsReference: number;
  unitSavingsVsReference: number;
}

export interface GenericComparisonResult {
  success: boolean;
  message?: string;
  referenceMedicine?: {
    id: string;
    brandName: string;
    genericName: string;
    strength: string;
    dosageForm: string;
    manufacturer: string;
    unitPrice: number;
    stripSize: number;
    stripPrice: number;
  };
  genericName?: string;
  strength?: string;
  totalBrandsCompared?: number;
  cheapestBrand?: {
    brandName: string;
    manufacturer: string;
    unitPrice: number;
    stripPrice: number;
  };
  maxSavingsPercent?: number;
  alternatives: GenericAlternativeItem[];
}

export interface PharmacyOrderItem {
  medicineId: string;
  brandName: string;
  genericName: string;
  strength: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  isGenericSwapped: boolean;
  originalBrand?: string;
  savings?: number;
}

export interface PharmacyOrderData {
  id: string;
  orderNumber: string;
  userId: string;
  patientName: string;
  patientPhone: string;
  deliveryAddress: string;
  area: string;
  deliveryNote?: string;
  prescriptionId?: string;
  itemsJson: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  totalAmount: number;
  savingsAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  deliveryStatus: 'ORDERED' | 'PACKING' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  pharmacyPartner: string;
  estimatedDelivery: string;
  riderName?: string;
  riderPhone?: string;
  createdAt: string;
  prescriptionRef?: {
    id: string;
    diagnosis: string;
    doctor?: {
      specialization: string;
      user?: { name: string };
    };
  };
}
