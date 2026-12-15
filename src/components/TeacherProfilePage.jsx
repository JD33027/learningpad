import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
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
} from 'lucide-react';
import { EDUCATION_LEVELS, SUBJECTS_BY_LEVEL } from '../data/ghanaCurriculum';

const GHANA_REGIONS = [
  'Greater Accra',
  'Ashanti',
  'Central',
  'Eastern',
  'Western',
  'Western North',
  'Volta',
  'Oti',
  'Northern',
  'Savannah',
  'North East',
  'Upper East',
  'Upper West',
  'Bono',
  'Bono East',
  'Ahafo',
];

export default function TeacherProfilePage({
  profile,
  user,
  credits,
  hasPaid,
  referralCode,
  referralCount,
  transactions = [],
  isAdmin,
  onSaveProfile,
  onOpenAuth,
  onOpenPricing,
  onOpenAdmin,
  onSignOut,
}) {
  const [form, setForm] = useState(profile);
  const [savedBanner, setSavedBanner] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const selectedLevel =
    EDUCATION_LEVELS.find((l) => l.key === form.defaultLevel) || EDUCATION_LEVELS[2];
  const subjectsForLevel = SUBJECTS_BY_LEVEL[form.defaultLevel] || SUBJECTS_BY_LEVEL.jhs;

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

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveProfile(form);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const inviteUrl = referralCode
    ? `${window.location.origin}/?ref=${referralCode}`
    : window.location.origin;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.65fr]"
    >
      {/* LEFT: Comprehensive Teacher & School Stationery Settings */}
      <form onSubmit={handleSubmit} className="lp-panel space-y-6 rounded-2xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lp-border)] pb-4">
          <div>
            <h2 className="lp-display text-2xl text-[var(--lp-text)]">
              Teacher Profile &amp; School Stationery
            </h2>
            <p className="mt-0.5 text-xs text-[var(--lp-muted)]">
              Saved directly to your account — auto-fills every Lesson Plan, Scheme, Exam, and Vetting Box.
            </p>
          </div>
          {savedBanner && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved &amp; Synced
            </span>
          )}
        </div>

        {/* Section 1: School Emblem / Crest + Official School Header */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <School className="h-4 w-4" />
            <span>1 · School Stationery &amp; Directorate</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3.5">
            {form.schoolCrestUrl ? (
              <img
                src={form.schoolCrestUrl}
                alt="School Crest"
                className="h-14 w-14 rounded-lg border border-[var(--lp-border)] bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-[var(--lp-border)] bg-[var(--lp-surface)] text-[10px] font-bold text-[var(--lp-muted)]">
                CREST
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[var(--lp-text)]">
                School Crest / Logo (Optional)
              </p>
              <p className="text-[11px] text-[var(--lp-muted)]">
                Prints automatically at the top of your Exam Papers, Schemes &amp; Word (.docx) files.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600">
                  <Upload className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{form.schoolCrestUrl ? 'Change Crest' : 'Upload School Crest'}</span>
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
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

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
              <label className="lp-label">Region</label>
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
              <label className="lp-label">District / Municipal Directorate</label>
              <input
                type="text"
                value={form.district || ''}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder="e.g. Kumasi Metro Education Directorate"
                className="lp-input mt-1"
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
              <label className="lp-label">Headteacher / HOD Name (for Vetting Line)</label>
              <input
                type="text"
                value={form.headteacherName || ''}
                onChange={(e) => setForm({ ...form, headteacherName: e.target.value })}
                placeholder="e.g. Mrs. Grace Osei-Bonsu"
                className="lp-input mt-1"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Educator Identity */}
        <div className="space-y-3.5 border-t border-[var(--lp-border)] pt-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            <UserCheck className="h-4 w-4" />
            <span>2 · Educator Identity</span>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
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
              <label className="lp-label">GES Staff ID / NTC No.</label>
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

        {/* Section 3: Default Teaching Setup */}
        <div className="space-y-3.5 border-t border-[var(--lp-border)] pt-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <BookOpen className="h-4 w-4" />
            <span>3 · Default Classroom &amp; Term</span>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            <div>
              <label className="lp-label">Default Level</label>
              <select
                value={form.defaultLevel || 'jhs'}
                onChange={(e) => {
                  const lvl = EDUCATION_LEVELS.find((l) => l.key === e.target.value);
                  const subjs = SUBJECTS_BY_LEVEL[e.target.value] || [];
                  setForm({
                    ...form,
                    defaultLevel: e.target.value,
                    defaultClass: lvl ? lvl.classes[0] : form.defaultClass,
                    defaultSubject: subjs[0] || form.defaultSubject,
                  });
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
                value={form.defaultSubject || subjectsForLevel[0]}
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
              <label className="lp-label">Current Term / Semester</label>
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
        </div>

        <div className="flex justify-end border-t border-[var(--lp-border)] pt-4">
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800"
          >
            <Save className="h-4 w-4" />
            <span>Save Profile &amp; Stationery</span>
          </motion.button>
        </div>
      </form>

      {/* RIGHT: Account Status, Credits, Referral Hub & MoMo History */}
      <div className="space-y-4">
        <div className="lp-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <Wallet className="h-4 w-4" />
              <span>Account &amp; Credits</span>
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

          <p className="lp-display mt-3 text-4xl text-[var(--lp-text)]">
            {credits}{' '}
            <span className="text-base font-semibold text-[var(--lp-muted)]">
              {credits === 1 ? 'Credit' : 'Credits'}
            </span>
          </p>
          <p className="mt-1 text-xs text-[var(--lp-muted)]">
            {user ? `Signed in as ${user.email}` : 'Using local guest session on this device.'}
          </p>

          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={onOpenPricing}
              className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              Top Up via MoMo (from GHS 5)
            </button>
            {!user ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-4 py-2.5 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
              >
                Sign In to Sync Across Devices
              </button>
            ) : (
              <>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>Open Founder Admin Console</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--lp-border)] px-4 py-2 text-xs font-semibold text-[var(--lp-muted)] hover:border-red-400 hover:text-red-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Referral Invite Card */}
        <div className="lp-panel rounded-2xl p-5">
          <p className="text-sm font-bold text-[var(--lp-text)]">
            Invite Colleagues (+5 Credits Each)
          </p>
          <p className="mt-1 text-xs text-[var(--lp-muted)]">
            {referralCount > 0
              ? `${referralCount} colleague${referralCount === 1 ? '' : 's'} joined via your link!`
              : 'Share your personal link in your school WhatsApp group.'}
          </p>
          {user && referralCode ? (
            <div className="mt-3 space-y-2">
              <p className="truncate rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1.5 font-mono-code text-[11px] text-[var(--lp-muted)]">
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
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] py-2 text-xs font-bold text-[var(--lp-text)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copiedRef ? 'Copied!' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const msg = `I use LearningPad GH to prepare GES/NaCCA Lesson Plans, Schemes & Exams in Microsoft Word (.docx) in seconds. Join with my link for bonus free credits: ${inviteUrl}`;
                    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 py-2 text-xs font-bold text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="mt-3 w-full rounded-lg border border-[var(--lp-border)] py-2 text-xs font-bold text-[var(--lp-text)]"
            >
              Sign In to Unlock Invite Link
            </button>
          )}
        </div>

        {/* Recent MoMo Receipts */}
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
    </motion.div>
  );
}
