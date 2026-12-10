'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Upload,
  Calendar,
  Building,
  User,
  ExternalLink,
  Plus,
  AlertCircle,
  CheckCircle2,
  Filter,
  Eye,
} from 'lucide-react';
import MedicalDocumentViewerModal from '@/components/MedicalDocumentViewerModal';
import { ActiveFamilyProfile, MedicalDocumentData } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import {
  appendFamilyQueryParam,
  FAMILY_PROFILE_CHANGE_EVENT,
  getActiveFamilyProfile,
} from '@/lib/family-profile';

export default function MedicalVault() {
  const [documents, setDocuments] = useState<MedicalDocumentData[]>([]);
  const [activeProfile, setActiveProfile] = useState<ActiveFamilyProfile | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(true);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [viewingDoc, setViewingDoc] = useState<MedicalDocumentData | null>(null);
  const [formError, setFormError] = useState<string>('');
  const [formSuccess, setFormSuccess] = useState<string>('');

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('LAB_REPORT');
  const [fileUrl, setFileUrl] = useState('/mock-files/test_report.pdf');
  const [fileType, setFileType] = useState('application/pdf');
  const [doctorName, setDoctorName] = useState('');
  const [hospital, setHospital] = useState('');
  const [documentDate, setDocumentDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState('');

  const fetchDocuments = async (profileId?: string | null) => {
    const cacheKey = `aura_cached_vault_${profileId || 'SELF'}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        try {
          setDocuments(JSON.parse(cached));
          setLoading(false);
        } catch {}
      } else {
        setLoading(true);
      }
      const res = await fetch(appendFamilyQueryParam('/api/vault', profileId));
      const data = await res.json();
      if (data.documents) {
        setDocuments(data.documents);
        sessionStorage.setItem(cacheKey, JSON.stringify(data.documents));
      }
    } catch (err) {
      console.error('Fetch documents error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const syncAndFetch = () => {
      const prof = getActiveFamilyProfile();
      setActiveProfile(prof);
      fetchDocuments(prof?.id || null);
    };
    syncAndFetch();
    window.addEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncAndFetch);
    return () => window.removeEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncAndFetch);
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    try {
      const res = await fetch('/api/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          category,
          fileUrl,
          fileType,
          fileSize: 1048576,
          doctorName,
          hospital,
          documentDate,
          notes,
          familyMemberId: activeProfile?.id || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to upload document');
        return;
      }

      setFormSuccess('Document uploaded to medical vault!');
      setTimeout(() => {
        setModalOpen(false);
        setFormSuccess('');
      }, 900);

      fetchDocuments(activeProfile?.id || null);
    } catch (err: any) {
      setFormError(err.message || 'Upload error');
    }
  };

  const filteredDocs = documents.filter((doc) =>
    selectedCategory === 'ALL' ? true : doc.category === selectedCategory
  );

  return (
    <div className="glass-card rounded-2xl p-6 border border-white/10 dark:border-white/10 light:border-slate-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-white light:text-slate-900">
              Medical Vault & Chronological Timeline
            </h2>
            {activeProfile && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {activeProfile.name} ({activeProfile.relationship})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            প্রেসক্রিপশন ও ল্যাব টেস্ট রিপোর্ট নিরাপদে ক্লাউডে সংরক্ষিত এবং সময়ানুক্রমিক টাইমলাইনে সাজানো।
          </p>
        </div>

        <button
          onClick={() => {
            setModalOpen(true);
            setFormError('');
          }}
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Document</span>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: 'ALL', label: 'All Documents' },
          { id: 'PRESCRIPTION', label: 'Prescriptions (প্রেসক্রিপশন)' },
          { id: 'LAB_REPORT', label: 'Lab Reports (টেস্ট রিপোর্ট)' },
          { id: 'DISCHARGE_SUMMARY', label: 'Discharge Summary' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSelectedCategory(tab.id)}
            className={`px-3 py-1.5 text-xs rounded-xl font-medium transition-all ${
              selectedCategory === tab.id
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Timeline View */}
      <div className="relative pl-6 border-l-2 border-emerald-500/20 space-y-6">
        {filteredDocs.length > 0 ? (
          filteredDocs.map((doc) => (
            <div key={doc.id} className="relative group">
              {/* Timeline Pin Indicator */}
              <div className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full bg-slate-950 border-2 border-emerald-400 group-hover:bg-emerald-400 transition-colors" />

              <div className="p-4 rounded-xl bg-slate-900/50 dark:bg-slate-900/80 light:bg-white border border-white/10 hover:border-emerald-500/40 transition-all">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        doc.category === 'PRESCRIPTION'
                          ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {doc.category}
                    </span>
                    <h4 className="text-sm font-bold text-white light:text-slate-900">
                      {doc.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>{formatDate(doc.documentDate)}</span>
                  </div>
                </div>

                {(doc.doctorName || doc.hospital) && (
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mb-2">
                    {doc.doctorName && (
                      <span className="flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Doctor: {doc.doctorName}</span>
                      </span>
                    )}
                    {doc.hospital && (
                      <span className="flex items-center gap-1">
                        <Building className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Clinic/Lab: {doc.hospital}</span>
                      </span>
                    )}
                  </div>
                )}

                {doc.notes && (
                  <p className="text-xs text-slate-400 italic mb-3">
                    &ldquo;{doc.notes}&rdquo;
                  </p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <span className="text-[11px] text-slate-500 font-mono">
                    Format: {doc.fileType.split('/')[1]?.toUpperCase()} (
                    {(doc.fileSize / 1024 / 1024).toFixed(1)} MB)
                  </span>

                  <button
                    type="button"
                    onClick={() => setViewingDoc(doc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 hover:text-slate-950 text-emerald-400 text-xs font-bold transition-all border border-emerald-500/20 shadow-sm cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View / Open Document</span>
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="py-8 text-center text-xs text-slate-500">
            No medical documents in this category. Click &ldquo;Upload Document&rdquo; to add your medical records.
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-2xl glass-card border border-white/15 bg-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">Upload Medical Record</h3>
            <p className="text-xs text-slate-400 mb-4">
              Add prescriptions, blood reports, or scans to your chronological vault.
            </p>

            {formError && (
              <div className="p-3 mb-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleUpload} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. CBC & Fasting Blood Sugar Report"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="LAB_REPORT">Lab Report</option>
                    <option value="PRESCRIPTION">Prescription</option>
                    <option value="DISCHARGE_SUMMARY">Discharge Summary</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Document Date
                  </label>
                  <input
                    type="date"
                    value={documentDate}
                    onChange={(e) => setDocumentDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Doctor Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="e.g. Dr. Rashid"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Clinic / Lab (Optional)
                  </label>
                  <input
                    type="text"
                    value={hospital}
                    onChange={(e) => setHospital(e.target.value)}
                    placeholder="e.g. Square Lab"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  File Attachment (Allowed: PDF, PNG, JPG)
                </label>
                <div className="p-3 rounded-xl border border-dashed border-white/20 text-center hover:border-emerald-500 transition-colors">
                  <Upload className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                  <span className="text-xs text-slate-400">
                    Selected file: <strong className="text-emerald-400">report_sample.pdf</strong> (1.2 MB)
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Physician Advice / Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Cholesterol levels within healthy range"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20"
                >
                  Save to Vault
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Medical Document / Lab Report Viewer Modal */}
      {viewingDoc && (
        <MedicalDocumentViewerModal
          document={viewingDoc}
          onClose={() => setViewingDoc(null)}
        />
      )}
    </div>
  );
}
