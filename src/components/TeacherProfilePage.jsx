import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Save,
  Upload,
  Trash2,
  School,
  UserCheck,
  BookOpen,
  Wallet,
  Copy,
  Share2,
  Shield,
  LogOut,
  CheckCircle2,
  Plus,
  Users,
  Sparkles,
  Globe2,
  KeyRound,
  X,
  Search,
} from 'lucide-react';
import {
  EDUCATION_LEVELS,
  getMergedSubjectsForLevel,
  slugifyCurriculumKey,
} from '../data/ghanaCurriculum';
import { GHANA_REGIONS } from '../data/ghanaDistricts';
import DistrictCombobox from './DistrictCombobox';
import SellerPayoutCard from './SellerPayoutCard';

const PROFILE_TABS = [
  { id: 'school', label: 'School & ID', icon: School },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'staffroom', label: 'Staffroom', icon: Users },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

export default function TeacherProfilePage({
  profile,
  user,
  credits,
  hasPaid,
  referralCode,
  referralCount,
  transactions = [],
  communityCurriculum = [],
  schoolColleagues = [],
  isAdmin,
  onSaveProfile,
  onAddCustomCurriculum,
  onJoinOrCreateSchoolCode,
  onProfilePayoutUpdated,
  onOpenAuth,
  onOpenPricing,
  onOpenAdmin,
  onSignOut,
}) {
  const [sectionTab, setSectionTab] = useState('school'); // 'school' | 'subjects' | 'staffroom' | 'wallet'
  const [form, setForm] = useState(profile);
  const [savedBanner, setSavedBanner] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedSchoolCode, setCopiedSchoolCode] = useState(false);
  const [subjectSearch, setSubjectSearch] = useState('');

  const [customDraft, setCustomDraft] = useState({
    levelKey: profile.defaultLevel || 'jhs',
    subjectName: '',
    strand: '',
    subStrand: '',
  });
  const [customFeedback, setCustomFeedback] = useState('');

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [staffroomBusy, setStaffroomBusy] = useState(false);
  const [staffroomMsg, setStaffroomMsg] = useState('');

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const selectedLevel =
    EDUCATION_LEVELS.find((l) => l.key === form.defaultLevel) || EDUCATION_LEVELS[2];

  const mergedSubjects = useMemo(
    () =>
      getMergedSubjectsForLevel(form.defaultLevel || 'jhs', {
        teachingSubjects: form.teachingSubjects || [],
        customSubjects: form.customSubjects || [],
        communityItems: communityCurriculum,
      }),
    [form.defaultLevel, form.teachingSubjects, form.customSubjects, communityCurriculum]
  );

  const subjectsForLevel = mergedSubjects.all;

  const filteredSubjectsForChips = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return subjectsForLevel;
    return subjectsForLevel.filter((s) => s.toLowerCase().includes(q));
  }, [subjectsForLevel, subjectSearch]);

  const handleCrestUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        const ratio = Math.min(size / img.naturalWidth, size / img.naturalHeight);
        const w = img.naturalWidth * ratio;
        const h = img.naturalHeight * ratio;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const compressed = canvas.toDataURL('image/png');
        setForm((prev) => ({ ...prev, schoolCrestUrl: compressed }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const toggleTeachingSubject = (subj) => {
    const current = Array.isArray(form.teachingSubjects) ? form.teachingSubjects : [];
    const slug = slugifyCurriculumKey(subj);
    const exists = current.some((s) => slugifyCurriculumKey(s) === slug);
    const next = exists
      ? current.filter((s) => slugifyCurriculumKey(s) !== slug)
      : [...current, subj];
    setForm((prev) => ({ ...prev, teachingSubjects: next }));
  };

  const handleAddCustomItem = async () => {
    const subjectName = (customDraft.subjectName || '').trim();
    const strand = (customDraft.strand || '').trim();
    const subStrand = (customDraft.subStrand || '').trim();
    if (!subjectName) return;

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelKey: customDraft.levelKey || form.defaultLevel || 'jhs',
      subjectName,
      strand,
      subStrand,
    };

    const key = `${entry.levelKey}::${slugifyCurriculumKey(entry.subjectName)}::${slugifyCurriculumKey(entry.subStrand)}`;
    const existing = Array.isArray(form.customSubjects) ? form.customSubjects : [];
    const alreadyExists = existing.some(
      (x) =>
        `${x.levelKey}::${slugifyCurriculumKey(x.subjectName)}::${slugifyCurriculumKey(x.subStrand)}` ===
        key
    );

    const nextCustom = alreadyExists ? existing : [entry, ...existing];
    const currentTeaching = Array.isArray(form.teachingSubjects) ? form.teachingSubjects : [];
    const nextTeaching = currentTeaching.some(
      (s) => slugifyCurriculumKey(s) === slugifyCurriculumKey(subjectName)
    )
      ? currentTeaching
      : [...currentTeaching, subjectName];

    const updatedForm = {
      ...form,
      customSubjects: nextCustom,
      teachingSubjects: nextTeaching,
    };

    setForm(updatedForm);
    onSaveProfile(updatedForm);

    if (onAddCustomCurriculum) {
      await onAddCustomCurriculum(entry);
    }

    setCustomDraft((prev) => ({ ...prev, strand: '', subStrand: '' }));
    setCustomFeedback(
      user
        ? `Added "${subjectName}"${subStrand ? ` (${subStrand})` : ''} to your profile and shared Ghana curriculum pool.`
        : `Added "${subjectName}" locally. Sign in so it syncs across devices.`
    );
    setTimeout(() => setCustomFeedback(''), 4000);
  };

  const handleRemoveCustomItem = (itemId) => {
    const nextCustom = (form.customSubjects || []).filter((x) => x.id !== itemId);
    const updatedForm = { ...form, customSubjects: nextCustom };
    setForm(updatedForm);
    onSaveProfile(updatedForm);
  };

  const handleCreateStaffroom = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setStaffroomBusy(true);
    setStaffroomMsg('');
    try {
      await onSaveProfile(form);
      const res = await onJoinOrCreateSchoolCode('');
      if (res?.schoolCode) {
        setForm((prev) => ({ ...prev, schoolCode: res.schoolCode }));
        setStaffroomMsg(`School Staffroom Code created: ${res.schoolCode}`);
      }
    } catch (err) {
      setStaffroomMsg(err?.message || 'Could not create School Staffroom code.');
    } finally {
      setStaffroomBusy(false);
    }
  };

  const handleJoinStaffroom = async () => {
    const clean = joinCodeInput.trim().toUpperCase();
    if (!clean) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    setStaffroomBusy(true);
    setStaffroomMsg('');
    try {
      const res = await onJoinOrCreateSchoolCode(clean);
      if (res?.schoolCode) {
        setForm((prev) => ({
          ...prev,
          schoolCode: res.schoolCode,
          schoolName: res.schoolName || prev.schoolName,
          region: res.region || prev.region,
          district: res.district || prev.district,
          circuit: res.circuit || prev.circuit,
          headteacherName: res.headteacherName || prev.headteacherName,
          schoolCrestUrl: res.schoolCrestUrl || prev.schoolCrestUrl,
        }));
        setJoinCodeInput('');
        setStaffroomMsg(`Connected to ${res.schoolName || 'School Staffroom'} (${res.schoolCode})!`);
      }
    } catch (err) {
      setStaffroomMsg(err?.message || 'School code not found.');
    } finally {
      setStaffroomBusy(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveProfile(form);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const inviteUrl = referralCode
    ? `${window.location.origin}/?ref=${referralCode}`
    : window.location.origin;

  const displayName =
    [form.title, form.teacherName].filter(Boolean).join(' ').trim() || 'Educator Account';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="mx-auto max-w-4xl space-y-4"
    >
      {/* Compact Native Educator Summary Header */}
      <div className="lp-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-3.5 min-w-0">
          {form.schoolCrestUrl ? (
            <img
              src={form.schoolCrestUrl}
              alt="School Crest"
              className="h-12 w-12 shrink-0 rounded-xl border border-[var(--lp-border)] bg-white object-contain p-1"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <School className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="lp-display truncate text-lg text-[var(--lp-text)] sm:text-xl">
                {displayName}
              </h2>
              {savedBanner && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Saved
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[var(--lp-muted)]">
              {form.schoolName} · {form.region || 'Ghana'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPricing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            <span>{credits} Credits</span>
          </button>

          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
            >
              Sign In
            </button>
          ) : (
            <>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                title="Sign Out"
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--lp-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--lp-muted)] hover:border-red-400 hover:text-red-500"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Clean 4-Tab Native Settings Bar (Zero Overcrowding!) */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-1.5">
        {PROFILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = sectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-colors sm:flex-row sm:gap-1.5 sm:text-xs ${
                active ? 'text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="profileSectionPill"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-emerald-700 shadow-xs"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ACTIVE TAB CONTENT (One Clean Focused Card at a Time!) */}
      <AnimatePresence mode="wait">
        {/* TAB 1: SCHOOL STATIONERY & EDUCATOR IDENTITY */}
        {sectionTab === 'school' && (
          <motion.form
            key="tab-school"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleSubmit}
            className="lp-panel space-y-5 rounded-2xl p-5 sm:p-6"
          >
            {/* Crest Row */}
            <div className="flex flex-wrap items-center gap-3.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3">
              {form.schoolCrestUrl ? (
                <img
                  src={form.schoolCrestUrl}
                  alt="School Crest"
                  className="h-12 w-12 rounded-lg border border-[var(--lp-border)] bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-[var(--lp-border)] bg-[var(--lp-surface)] text-[10px] font-bold text-[var(--lp-muted)]">
                  CREST
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[var(--lp-text)]">
                  School Crest / Logo (Prints on Word &amp; PDF)
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600">
                    <Upload className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{form.schoolCrestUrl ? 'Change Crest' : 'Upload Crest'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleCrestUpload}
                      className="hidden"
                    />
                  </label>
                  {form.schoolCrestUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, schoolCrestUrl: '' }))}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* School & Directorate */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="lp-label">Official School Name</label>
                <input
                  type="text"
                  required
                  value={form.schoolName || ''}
                  onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  placeholder="e.g. St. Peter's Municipal Basic & JHS"
                  className="lp-input mt-1"
                />
              </div>

              <div>
                <label className="lp-label">Region (All 16 Regions)</label>
                <select
                  value={form.region || 'Greater Accra'}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                  className="lp-input mt-1"
                >
                  {GHANA_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="lp-label">Metro / Municipal / District (261 MMDAs)</label>
                <DistrictCombobox
                  region={form.region || 'Greater Accra'}
                  value={form.district || ''}
                  onChange={(val) => setForm({ ...form, district: val })}
                />
              </div>

              <div>
                <label className="lp-label">Circuit Name (Optional)</label>
                <input
                  type="text"
                  value={form.circuit || ''}
                  onChange={(e) => setForm({ ...form, circuit: e.target.value })}
                  placeholder="e.g. Osu-Klottey Circuit B"
                  className="lp-input mt-1"
                />
              </div>

              <div>
                <label className="lp-label">Headteacher / HOD Name (Vetting Line)</label>
                <input
                  type="text"
                  value={form.headteacherName || ''}
                  onChange={(e) => setForm({ ...form, headteacherName: e.target.value })}
                  placeholder="e.g. Mrs. Grace Osei-Bonsu"
                  className="lp-input mt-1"
                />
              </div>
            </div>

            {/* Educator Identity */}
            <div className="space-y-3 border-t border-[var(--lp-border)] pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Educator Details</span>
              </p>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="lp-label">Title</label>
                  <select
                    value={form.title || ''}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="lp-input mt-1"
                  >
                    <option value="">None</option>
                    <option value="Mr.">Mr.</option>
                    <option value="Mrs.">Mrs.</option>
                    <option value="Miss">Miss</option>
                    <option value="Ms.">Ms.</option>
                    <option value="Dr.">Dr.</option>
                    <option value="Rev.">Rev.</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="lp-label">Teacher Full Name</label>
                  <input
                    type="text"
                    required
                    value={form.teacherName || ''}
                    onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                    placeholder="e.g. Kwame Boateng"
                    className="lp-input mt-1"
                  />
                </div>

                <div>
                  <label className="lp-label">GES Staff ID / NTC</label>
                  <input
                    type="text"
                    value={form.staffId || ''}
                    onChange={(e) => setForm({ ...form, staffId: e.target.value })}
                    placeholder="Optional"
                    className="lp-input mt-1"
                  />
                </div>

                <div>
                  <label className="lp-label">WhatsApp / Phone</label>
                  <input
                    type="tel"
                    value={form.phone || ''}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="024 000 0000"
                    className="lp-input mt-1"
                  />
                </div>

                <div>
                  <label className="lp-label">Email (MoMo Receipts)</label>
                  <input
                    type="email"
                    value={form.email || ''}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="teacher@gmail.com"
                    className="lp-input mt-1"
                  />
                </div>
              </div>
            </div>

            {/* Public Directory Opt-In */}
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3 text-xs">
              <input
                type="checkbox"
                checked={form.showSchoolPublicly !== false}
                onChange={(e) => setForm({ ...form, showSchoolPublicly: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-emerald-600"
              />
              <span>
                <span className="inline-flex items-center gap-1 font-bold text-[var(--lp-text)]">
                  <Globe2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Show my school in the LearningPad Ghana Directory
                </span>
                <span className="mt-0.5 block text-[11px] text-[var(--lp-muted)]">
                  Shows only school name, crest &amp; district — never your personal name, phone, or email.
                </span>
              </span>
            </label>

            <div className="flex justify-end border-t border-[var(--lp-border)] pt-4">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-600"
              >
                <Save className="h-4 w-4" />
                <span>Save School &amp; ID</span>
              </motion.button>
            </div>
          </motion.form>
        )}

        {/* TAB 2: CLASS DEFAULTS, PINNED SUBJECTS & CUSTOM TOPICS */}
        {sectionTab === 'subjects' && (
          <motion.form
            key="tab-subjects"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleSubmit}
            className="lp-panel space-y-5 rounded-2xl p-5 sm:p-6"
          >
            {/* Classroom Defaults */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="lp-label">Default Level</label>
                <select
                  value={form.defaultLevel || 'jhs'}
                  onChange={(e) => {
                    const lvl = EDUCATION_LEVELS.find((l) => l.key === e.target.value);
                    const nextMerged = getMergedSubjectsForLevel(e.target.value, {
                      teachingSubjects: form.teachingSubjects || [],
                      customSubjects: form.customSubjects || [],
                      communityItems: communityCurriculum,
                    });
                    setForm({
                      ...form,
                      defaultLevel: e.target.value,
                      defaultClass: lvl ? lvl.classes[0] : form.defaultClass,
                      defaultSubject: nextMerged.all[0] || form.defaultSubject,
                    });
                    setCustomDraft((prev) => ({ ...prev, levelKey: e.target.value }));
                  }}
                  className="lp-input mt-1"
                >
                  {EDUCATION_LEVELS.map((l) => (
                    <option key={l.key} value={l.key}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="lp-label">Default Class</label>
                <select
                  value={form.defaultClass || ''}
                  onChange={(e) => setForm({ ...form, defaultClass: e.target.value })}
                  className="lp-input mt-1"
                >
                  {selectedLevel.classes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="lp-label">Primary Subject</label>
                <select
                  value={form.defaultSubject || subjectsForLevel[0] || ''}
                  onChange={(e) => setForm({ ...form, defaultSubject: e.target.value })}
                  className="lp-input mt-1"
                >
                  {subjectsForLevel.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="lp-label">Class Size</label>
                <input
                  type="number"
                  min="5"
                  max="200"
                  value={form.classSize || '40'}
                  onChange={(e) => setForm({ ...form, classSize: e.target.value })}
                  className="lp-input mt-1"
                />
              </div>

              <div>
                <label className="lp-label">Academic Year</label>
                <input
                  type="text"
                  value={form.academicYear || '2026 / 2027'}
                  onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                  className="lp-input mt-1"
                />
              </div>

              <div>
                <label className="lp-label">Current Term</label>
                <select
                  value={form.currentTerm || 'Term 1'}
                  onChange={(e) => setForm({ ...form, currentTerm: e.target.value })}
                  className="lp-input mt-1"
                >
                  <option>Term 1</option>
                  <option>Term 2</option>
                  <option>Term 3</option>
                  <option>Semester 1</option>
                  <option>Semester 2</option>
                </select>
              </div>
            </div>

            {/* Searchable Pinned Teaching Subjects */}
            <div className="space-y-2.5 border-t border-[var(--lp-border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Pin Subjects You Teach</span>
                </p>
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--lp-muted)]" />
                  <input
                    type="text"
                    value={subjectSearch}
                    onChange={(e) => setSubjectSearch(e.target.value)}
                    placeholder="Filter subjects..."
                    className="lp-input py-1.5 pl-8 text-xs"
                  />
                </div>
              </div>

              <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {filteredSubjectsForChips.map((subj) => {
                    const pinned = (form.teachingSubjects || []).some(
                      (s) => slugifyCurriculumKey(s) === slugifyCurriculumKey(subj)
                    );
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => toggleTeachingSubject(subj)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          pinned
                            ? 'border-emerald-600 bg-emerald-700 text-white'
                            : 'border-[var(--lp-border)] bg-[var(--lp-surface)] text-[var(--lp-muted)] hover:border-emerald-600/60 hover:text-[var(--lp-text)]'
                        }`}
                      >
                        {pinned ? '★ ' : '+ '}
                        {subj}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Add Custom Subject / Topic */}
            <div className="space-y-3 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3.5">
              <p className="text-xs font-bold text-[var(--lp-text)]">
                Add a Missing Subject or Topic / Sub-Strand
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={customDraft.subjectName}
                  onChange={(e) =>
                    setCustomDraft({ ...customDraft, subjectName: e.target.value })
                  }
                  placeholder="Subject (e.g. Robotics, Twi, Food & Nutrition)"
                  className="lp-input text-xs"
                />
                <input
                  type="text"
                  value={customDraft.subStrand}
                  onChange={(e) =>
                    setCustomDraft({ ...customDraft, subStrand: e.target.value })
                  }
                  placeholder="Topic / Sub-Strand (optional)"
                  className="lp-input text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--lp-muted)]">
                  Works immediately for you · auto-deduplicated for Ghana&apos;s shared catalog.
                </span>
                <button
                  type="button"
                  onClick={handleAddCustomItem}
                  disabled={!customDraft.subjectName.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Entry</span>
                </button>
              </div>

              {customFeedback && (
                <p className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {customFeedback}
                </p>
              )}

              {(form.customSubjects || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-[var(--lp-border)] pt-2.5">
                  {form.customSubjects.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-2.5 py-1 text-[11px]"
                    >
                      <span className="font-bold text-[var(--lp-text)]">{item.subjectName}</span>
                      {item.subStrand && (
                        <span className="text-[var(--lp-muted)]">· {item.subStrand}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomItem(item.id)}
                        className="text-[var(--lp-muted)] hover:text-red-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-[var(--lp-border)] pt-4">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-600"
              >
                <Save className="h-4 w-4" />
                <span>Save Subject Preferences</span>
              </motion.button>
            </div>
          </motion.form>
        )}

        {/* TAB 3: SCHOOL STAFFROOM & COLLEAGUE REFERRALS */}
        {sectionTab === 'staffroom' && (
          <motion.div
            key="tab-staffroom"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="grid gap-4 md:grid-cols-2"
          >
            {/* School Staffroom Code */}
            <div className="lp-panel space-y-3 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                <Users className="h-4 w-4" />
                <span>School Staffroom Code</span>
              </div>
              <p className="text-xs text-[var(--lp-muted)]">
                Link colleagues at your school so everyone automatically shares one official School Crest, District &amp; Headteacher letterhead.
              </p>

              {form.schoolCode ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        Active School Code
                      </p>
                      <p className="font-mono-code text-xl font-extrabold tracking-widest text-[var(--lp-text)]">
                        {form.schoolCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(form.schoolCode);
                        setCopiedSchoolCode(true);
                        setTimeout(() => setCopiedSchoolCode(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 py-1.5 text-xs font-bold text-[var(--lp-text)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedSchoolCode ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  {schoolColleagues.length > 0 && (
                    <div className="divide-y divide-[var(--lp-border)] rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-3">
                      {schoolColleagues.map((c, idx) => (
                        <div key={idx} className="flex items-center justify-between py-2 text-xs">
                          <span className="font-semibold text-[var(--lp-text)]">
                            {[c.title, c.fullName].filter(Boolean).join(' ')}
                            {c.isMe ? ' (You)' : ''}
                          </span>
                          <span className="text-[10px] text-[var(--lp-muted)]">
                            {c.defaultSubject || c.defaultClass}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={staffroomBusy}
                  onClick={handleCreateStaffroom}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-60"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{staffroomBusy ? 'Generating...' : 'Generate School Code'}</span>
                </button>
              )}

              <div className="border-t border-[var(--lp-border)] pt-3">
                <label className="lp-label">Join with a colleague&apos;s code</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. A7F3B9"
                    className="lp-input font-mono-code text-xs uppercase"
                  />
                  <button
                    type="button"
                    disabled={staffroomBusy || !joinCodeInput.trim()}
                    onClick={handleJoinStaffroom}
                    className="shrink-0 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-4 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600 disabled:opacity-50"
                  >
                    Join
                  </button>
                </div>
              </div>

              {staffroomMsg && (
                <p
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    /not found|no school staffroom|could not/i.test(staffroomMsg)
                      ? 'bg-red-500/12 text-red-600 dark:text-red-400'
                      : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {staffroomMsg}
                </p>
              )}
            </div>

            {/* Referral Invite Card */}
            <div className="lp-panel space-y-3 rounded-2xl p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Invite Teachers · Earn +5 Credits Each
              </p>
              <p className="text-xs leading-relaxed text-[var(--lp-muted)]">
                {referralCount > 0
                  ? `${referralCount} colleague${referralCount === 1 ? '' : 's'} already joined via your invite link!`
                  : 'Share your personal link in your school or district WhatsApp group. Every colleague who signs in earns you +5 free credits automatically.'}
              </p>
              {user && referralCode ? (
                <div className="space-y-2.5 pt-1">
                  <p className="truncate rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-3 py-2 font-mono-code text-[11px] text-[var(--lp-muted)]">
                    {inviteUrl}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(inviteUrl);
                        setCopiedRef(true);
                        setTimeout(() => setCopiedRef(false), 2000);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] py-2.5 text-xs font-bold text-[var(--lp-text)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedRef ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const msg = `I use LearningPad GH to prepare GES/NaCCA Lesson Plans, Schemes & Exams in Microsoft Word (.docx) in seconds. Join with my link for bonus free credits: ${inviteUrl}`;
                        window.open(
                          `https://wa.me/?text=${encodeURIComponent(msg)}`,
                          '_blank',
                          'noopener,noreferrer'
                        );
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share on WhatsApp</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white"
                >
                  Sign In to Unlock Personal Invite Link
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 4: CREDITS, SELLER PAYSTACK SUBACCOUNT WALLET & RECEIPTS */}
        {sectionTab === 'wallet' && (
          <motion.div
            key="tab-wallet"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="grid gap-4 md:grid-cols-2"
          >
            {/* Credits & Receipts */}
            <div className="space-y-4">
              <div className="lp-panel rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Document Credits
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      hasPaid
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {hasPaid ? 'Pro Member' : 'Free Trial'}
                  </span>
                </div>
                <p className="lp-display mt-2 text-4xl text-[var(--lp-text)]">
                  {credits}{' '}
                  <span className="text-sm font-semibold text-[var(--lp-muted)]">
                    {credits === 1 ? 'Credit' : 'Credits'}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="mt-4 w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
                >
                  Top Up via MoMo (from GHS 5)
                </button>
              </div>

              {transactions.length > 0 && (
                <div className="lp-panel rounded-2xl p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                    Recent Credit Activity
                  </p>
                  <div className="mt-3 divide-y divide-[var(--lp-border)] text-xs">
                    {transactions.slice(0, 6).map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-semibold text-[var(--lp-text)]">{tx.plan_id}</p>
                          <p className="text-[10px] text-[var(--lp-muted)]">
                            {new Date(tx.created_at).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-emerald-700 dark:text-emerald-400">
                            +{tx.credits_added} credits
                          </p>
                          {Number(tx.amount_ghs) > 0 && (
                            <p className="text-[10px] text-[var(--lp-muted)]">
                              GHS {Number(tx.amount_ghs).toFixed(2)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Seller Payout Subaccount Card */}
            <SellerPayoutCard
              user={user}
              profile={profile}
              onConnected={onProfilePayoutUpdated}
              onOpenAuth={onOpenAuth}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
