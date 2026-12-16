import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  KeyRound,
  Copy,
  Share2,
  FolderOpen,
  ClipboardCheck,
  Bell,
  Coins,
  CheckCircle2,
  AlertCircle,
  Clock,
  Pin,
  Trash2,
  Eye,
  Plus,
  ShieldCheck,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  SCHOOL_POOL_PACKS,
  fetchStaffroomDashboard,
  shareOrSubmitDocToStaffroom,
  vetStaffroomDocument,
  deleteStaffroomVaultDoc,
  postStaffroomNotice,
  deleteStaffroomNotice,
  setColleagueStaffroomRole,
  verifySchoolPoolPaymentServer,
} from '../lib/staffroomSync';

const PAYSTACK_PUBLIC_KEY =
  import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || 'pk_test_f146f7da7055d0c388ba87e66583e5abb0e545ce';

const DOC_BADGE = {
  lesson_plan: 'Lesson Plan',
  scheme: 'Scheme',
  exam: 'Exam + Scheme',
};

const ROLE_LABELS = {
  headteacher: 'Headteacher / Lead',
  hod: 'HOD / Supervisor',
  teacher: 'Teacher',
};

export default function StaffroomHubPanel({
  user,
  form,
  library = [],
  referralCode,
  referralCount,
  inviteUrl,
  staffroomBusy,
  staffroomMsg,
  joinCodeInput,
  setJoinCodeInput,
  onCreateStaffroom,
  onJoinStaffroom,
  onOpenAuth,
  onOpenVaultDoc,
  onSchoolPoolUpdated,
  onToast,
}) {
  const [subTab, setSubTab] = useState('vault'); // 'vault' | 'vetting' | 'notices' | 'pool'
  const [loading, setLoading] = useState(false);
  const [dashboard, setDashboard] = useState({
    connected: false,
    staffroom: null,
    colleagues: [],
    vaultDocs: [],
    notices: [],
  });
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  // Vault filter & share picker
  const [vaultFilter, setVaultFilter] = useState('all');
  const [sharePickerMode, setSharePickerMode] = useState(''); // '' | 'vault' | 'vetting'
  const [selectedShareId, setSelectedShareId] = useState('');
  const [shareBusy, setShareBusy] = useState(false);

  // Vetting modal / inline remarks
  const [vetTargetId, setVetTargetId] = useState(null);
  const [vetRemarks, setVetRemarks] = useState('');
  const [vetBusy, setVetBusy] = useState(false);

  // Notice composer
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);
  const [noticeBusy, setNoticeBusy] = useState(false);

  // School Pool Paystack checkout
  const [buyingPackId, setBuyingPackId] = useState('');
  const [poolFeedback, setPoolFeedback] = useState('');

  const shareableDocs = (library || []).filter((d) => d && !d.isSample);

  const loadDashboard = useCallback(async () => {
    if (!user || !form.schoolCode) return;
    setLoading(true);
    try {
      const data = await fetchStaffroomDashboard();
      setDashboard(data);
      if (data?.staffroom && onSchoolPoolUpdated) {
        onSchoolPoolUpdated(data.staffroom);
      }
    } finally {
      setLoading(false);
    }
  }, [user, form.schoolCode, onSchoolPoolUpdated]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleShareFromLibrary = async () => {
    const doc = shareableDocs.find((d) => d.id === selectedShareId) || shareableDocs[0];
    if (!doc) return;
    setShareBusy(true);
    try {
      const submitForVetting = sharePickerMode === 'vetting';
      await shareOrSubmitDocToStaffroom(doc, submitForVetting);
      setSharePickerMode('');
      setSelectedShareId('');
      await loadDashboard();
      onToast?.(
        submitForVetting
          ? 'Submitted to your HOD / Headteacher Vetting Inbox!'
          : 'Shared freely to your School Staffroom Vault!'
      );
    } catch (err) {
      onToast?.(err?.message || 'Could not share document.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleVetDecision = async (docId, decision) => {
    setVetBusy(true);
    try {
      await vetStaffroomDocument({ docId, decision, remarks: vetRemarks });
      setVetTargetId(null);
      setVetRemarks('');
      await loadDashboard();
      onToast?.(
        decision === 'approved'
          ? 'Document vetted & digitally stamped!'
          : 'Revision remarks sent back to teacher.'
      );
    } catch (err) {
      onToast?.(err?.message || 'Could not save vetting decision.');
    } finally {
      setVetBusy(false);
    }
  };

  const handlePostNotice = async (e) => {
    e.preventDefault();
    if (!noticeTitle.trim()) return;
    setNoticeBusy(true);
    try {
      await postStaffroomNotice({
        title: noticeTitle,
        body: noticeBody,
        pinned: noticePinned,
      });
      setNoticeTitle('');
      setNoticeBody('');
      setNoticePinned(false);
      setNoticeOpen(false);
      await loadDashboard();
      onToast?.('Notice posted to your School Staffroom!');
    } catch (err) {
      onToast?.(err?.message || 'Could not post notice.');
    } finally {
      setNoticeBusy(false);
    }
  };

  const handleToggleRole = async (colleague) => {
    const nextRole = colleague.staffroomRole === 'hod' ? 'teacher' : 'hod';
    try {
      await setColleagueStaffroomRole({ targetUserId: colleague.userId, role: nextRole });
      await loadDashboard();
      onToast?.(
        `${colleague.fullName} is now ${nextRole === 'hod' ? 'an HOD / Supervisor (can vet notes)' : 'a Teacher'}.`
      );
    } catch (err) {
      onToast?.(err?.message || 'Could not update role.');
    }
  };

  const handleBuySchoolPack = (pack) => {
    if (!user) {
      onOpenAuth?.();
      return;
    }
    const code = dashboard.staffroom?.schoolCode || form.schoolCode;
    if (!code) {
      setPoolFeedback('Generate or join a School Staffroom Code first.');
      return;
    }
    if (!window.PaystackPop) {
      setPoolFeedback('Paystack checkout is still loading. Please try again in a second.');
      return;
    }

    setBuyingPackId(pack.id);
    setPoolFeedback('');
    const ref = `LPSCH_${code}_${Date.now()}`;

    const handler = window.PaystackPop.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: user.email || form.email || 'bursar@learningpad.gh',
      amount: Math.round(pack.priceGHS * 100),
      currency: 'GHS',
      ref,
      channels: ['mobile_money', 'card'],
      metadata: {
        mode: 'school_pack',
        plan_id: pack.id,
        school_code: code,
        user_id: user.id,
      },
      callback: function (response) {
        (async () => {
          try {
            const verified = await verifySchoolPoolPaymentServer({
              reference: response.reference || ref,
              planId: pack.id,
              schoolCode: code,
            });
            setPoolFeedback(
              `Added +${pack.credits} Shared Credits to ${code}! Pool balance: ${verified.sharedCreditsBalance} credits.`
            );
            await loadDashboard();
            onToast?.(`School Credit Pool topped up (+${pack.credits} shared credits)!`);
          } catch (err) {
            setPoolFeedback(err?.message || 'Payment received — refreshing School Pool...');
          } finally {
            setBuyingPackId('');
          }
        })();
      },
      onClose: function () {
        setBuyingPackId('');
      },
    });
    handler.openIframe();
  };

  const room = dashboard.staffroom;
  const vaultDocs = dashboard.vaultDocs || [];
  const notices = dashboard.notices || [];
  const colleagues = dashboard.colleagues || [];
  const canVet = Boolean(room?.canVet);
  const isHeadteacher = room?.myRole === 'headteacher';

  const pendingVettingDocs = vaultDocs.filter((d) => d.vettingStatus === 'pending_vetting');
  const vettedDocs = vaultDocs.filter(
    (d) => d.vettingStatus === 'approved' || d.vettingStatus === 'revision_requested'
  );
  const filteredVaultDocs =
    vaultFilter === 'all' ? vaultDocs : vaultDocs.filter((d) => d.docType === vaultFilter);

  // Weekly submission tracker count (docs shared/submitted in last 7 days)
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeekDocs = vaultDocs.filter(
    (d) => new Date(d.createdAt).getTime() >= sevenDaysAgo
  );
  const submittedAuthorsThisWeek = new Set(thisWeekDocs.map((d) => d.authorUserId)).size;

  // NOT YET CONNECTED TO A SCHOOL STAFFROOM — Clean 2-Card Setup View
  if (!form.schoolCode) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="lp-panel space-y-3.5 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            <Users className="h-4 w-4" />
            <span>Start or Join Your School Staffroom</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--lp-muted)]">
            Connect colleagues at your school to unlock a <strong>Free School Vault</strong>,{' '}
            <strong>Digital HOD/Headteacher Vetting &amp; Stamps</strong>,{' '}
            <strong>Staff Noticeboard</strong>, and a <strong>Shared School Credit Pool</strong>.
          </p>

          <button
            type="button"
            disabled={staffroomBusy}
            onClick={onCreateStaffroom}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{staffroomBusy ? 'Creating Staffroom...' : 'Create School Staffroom Code'}</span>
          </button>

          <div className="border-t border-[var(--lp-border)] pt-3">
            <label className="lp-label">Or join with a colleague&apos;s 6-character code</label>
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
                onClick={onJoinStaffroom}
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
        <ReferralCard
          user={user}
          referralCode={referralCode}
          referralCount={referralCount}
          inviteUrl={inviteUrl}
          copiedRef={copiedRef}
          setCopiedRef={setCopiedRef}
          onOpenAuth={onOpenAuth}
        />
      </div>
    );
  }

  // CONNECTED DIGITAL SCHOOL STAFFROOM HUB
  return (
    <div className="space-y-4">
      {/* Compact School Staffroom Banner */}
      <div className="lp-panel rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Digital Staffroom · {ROLE_LABELS[room?.myRole] || 'Staff'}
              </span>
              <span className="font-mono-code rounded-md border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2 py-0.5 text-[11px] font-extrabold tracking-widest text-[var(--lp-text)]">
                CODE: {form.schoolCode}
              </span>
            </div>
            <h3 className="lp-display mt-1.5 truncate text-lg text-[var(--lp-text)] sm:text-xl">
              {room?.schoolName || form.schoolName}
            </h3>
            <p className="text-xs text-[var(--lp-muted)]">
              {colleagues.length || 1} staff connected · {vaultDocs.length} shared docs ·{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {room?.sharedCreditsBalance ?? 0} School Pool Credits
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(form.schoolCode);
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-2 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const msg = `Join our ${form.schoolName} Digital Staffroom on LearningPad GH! Open Profile → Staffroom and enter School Code: ${form.schoolCode} to share our School Crest, free Vault notes & Digital Vetting. ${inviteUrl}`;
                window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Invite Staff</span>
            </button>
          </div>
        </div>

        {/* Clean 4-Pill Sub-Navigation */}
        <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
          {[
            { id: 'vault', label: 'Vault', count: vaultDocs.length, icon: FolderOpen },
            { id: 'vetting', label: 'Vetting', count: pendingVettingDocs.length, icon: ClipboardCheck },
            { id: 'notices', label: 'Notices', count: notices.length, icon: Bell },
            { id: 'pool', label: 'Pool & Staff', count: null, icon: Coins },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[10px] font-bold transition-colors sm:flex-row sm:gap-1.5 sm:text-xs ${
                  active ? 'text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="staffroomSubTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-emerald-700 shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10 truncate">
                  {t.label}
                  {t.count > 0 ? ` (${t.count})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Share / Submit From Library Inline Drawer */}
      <AnimatePresence>
        {sharePickerMode && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="lp-panel rounded-2xl border-emerald-500/40 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {sharePickerMode === 'vetting'
                  ? 'Submit a Sheet to HOD / Headteacher for Digital Vetting'
                  : 'Share a Sheet Free to Your School Staffroom Vault'}
              </p>
              <button
                type="button"
                onClick={() => setSharePickerMode('')}
                className="text-xs font-semibold text-[var(--lp-muted)] hover:text-[var(--lp-text)]"
              >
                Cancel
              </button>
            </div>
            {shareableDocs.length === 0 ? (
              <p className="text-xs text-[var(--lp-muted)]">
                Draft a Lesson Plan, Scheme, or Exam in the Studio first — then share or submit it here!
              </p>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={selectedShareId || shareableDocs[0].id}
                  onChange={(e) => setSelectedShareId(e.target.value)}
                  className="lp-input flex-1 text-xs"
                >
                  {shareableDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{DOC_BADGE[d.docType] || d.docType}] {d.meta?.className} {d.meta?.subject} —{' '}
                      {d.meta?.topic || d.meta?.term}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={shareBusy}
                  onClick={handleShareFromLibrary}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
                >
                  {shareBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>{sharePickerMode === 'vetting' ? 'Submit for Vetting' : 'Share to Vault'}</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {loading && vaultDocs.length === 0 && (
        <div className="lp-panel flex items-center justify-center gap-2 rounded-2xl p-8 text-xs text-[var(--lp-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
          <span>Loading your School Staffroom...</span>
        </div>
      )}

      {/* SUB-TAB 1: FREE INTERNAL SCHOOL VAULT */}
      {subTab === 'vault' && (
        <div className="lp-panel space-y-4 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[var(--lp-text)]">
                Free Internal School Vault
              </h4>
              <p className="text-xs text-[var(--lp-muted)]">
                Private to staff at {room?.schoolName || form.schoolName}. Open, copy &amp; print free!
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSharePickerMode('vault');
                if (shareableDocs[0]) setSelectedShareId(shareableDocs[0].id);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Share Note / Exam</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'lesson_plan', label: 'Lesson Plans' },
              { id: 'scheme', label: 'Schemes' },
              { id: 'exam', label: 'Exams' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setVaultFilter(f.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  vaultFilter === f.id
                    ? 'border-emerald-600 bg-emerald-700 text-white'
                    : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-muted)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredVaultDocs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--lp-border)] p-8 text-center text-xs text-[var(--lp-muted)]">
              No shared documents in your School Vault yet. Tap <strong>Share Note / Exam</strong> to share your first sheet with colleagues!
            </div>
          ) : (
            <div className="divide-y divide-[var(--lp-border)]">
              {filteredVaultDocs.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-col justify-between gap-2.5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 uppercase text-emerald-700 dark:text-emerald-300">
                        {DOC_BADGE[d.docType] || d.docType}
                      </span>
                      <VettingStatusBadge status={d.vettingStatus} />
                      <span className="text-[var(--lp-muted)]">{d.className}</span>
                    </div>
                    <p className="mt-1 truncate text-sm font-bold text-[var(--lp-text)]">{d.title}</p>
                    <p className="text-[11px] text-[var(--lp-muted)]">
                      By {d.authorName} · {new Date(d.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      {d.vettedByName ? ` · Vetted by ${d.vettedByName}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenVaultDoc?.(d.payload, d)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Open Free</span>
                    </button>
                    {user && d.authorUserId === user.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteStaffroomVaultDoc(d.id);
                          await loadDashboard();
                        }}
                        className="rounded-lg border border-[var(--lp-border)] p-1.5 text-[var(--lp-muted)] hover:text-red-500"
                        title="Remove from School Vault"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: DIGITAL HOD / HEADTEACHER VETTING & WEEKLY TRACKER */}
      {subTab === 'vetting' && (
        <div className="space-y-4">
          {/* Weekly Submission Tracker */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="lp-panel rounded-2xl p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                This Week Active
              </p>
              <p className="lp-display mt-1 text-xl text-emerald-700 dark:text-emerald-400">
                {submittedAuthorsThisWeek}/{Math.max(1, colleagues.length)}
              </p>
              <p className="text-[10px] text-[var(--lp-muted)]">staff submitted</p>
            </div>
            <div className="lp-panel rounded-2xl p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                Pending Vetting
              </p>
              <p className="lp-display mt-1 text-xl text-amber-600 dark:text-amber-400">
                {pendingVettingDocs.length}
              </p>
              <p className="text-[10px] text-[var(--lp-muted)]">awaiting stamp</p>
            </div>
            <div className="lp-panel rounded-2xl p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                Approved
              </p>
              <p className="lp-display mt-1 text-xl text-blue-600 dark:text-blue-400">
                {vaultDocs.filter((d) => d.vettingStatus === 'approved').length}
              </p>
              <p className="text-[10px] text-[var(--lp-muted)]">stamped ready</p>
            </div>
          </div>

          <div className="lp-panel space-y-4 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[var(--lp-text)]">
                  Digital Headteacher / HOD Vetting Inbox
                </h4>
                <p className="text-xs text-[var(--lp-muted)]">
                  {canVet
                    ? 'Inspect teacher submissions on your phone & stamp approved — prints directly on their Word & PDF sheets.'
                    : 'Submit your weekly notes or exam papers here for instant digital vetting & stamping.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSharePickerMode('vetting');
                  if (shareableDocs[0]) setSelectedShareId(shareableDocs[0].id);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-600"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit for Vetting</span>
              </button>
            </div>

            {pendingVettingDocs.length === 0 && vettedDocs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--lp-border)] p-7 text-center text-xs text-[var(--lp-muted)]">
                No vetting submissions yet. Teachers can click <strong>Submit for Vetting</strong> here or right on any generated Lesson Plan!
              </div>
            ) : (
              <div className="space-y-3">
                {[...pendingVettingDocs, ...vettedDocs].map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <VettingStatusBadge status={d.vettingStatus} />
                          <span className="text-[11px] font-semibold text-[var(--lp-muted)]">
                            {d.className} · {d.subject}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-[var(--lp-text)]">{d.title}</p>
                        <p className="text-[11px] text-[var(--lp-muted)]">
                          Submitted by <strong>{d.authorName}</strong> ·{' '}
                          {new Date(d.updatedAt || d.createdAt).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenVaultDoc?.(d.payload, d)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{d.vettingStatus === 'approved' ? 'Open Stamped Copy' : 'Inspect Sheet'}</span>
                        </button>
                        {canVet && d.vettingStatus === 'pending_vetting' && (
                          <button
                            type="button"
                            onClick={() => {
                              setVetTargetId(vetTargetId === d.id ? null : d.id);
                              setVetRemarks('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Vet &amp; Stamp</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {d.vettingRemarks && (
                      <p className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 py-2 text-xs text-[var(--lp-text)]">
                        <strong>{d.vettedByName || 'Supervisor'}:</strong> {d.vettingRemarks}
                      </p>
                    )}

                    {canVet && vetTargetId === d.id && (
                      <div className="space-y-2 border-t border-[var(--lp-border)] pt-2.5">
                        <input
                          type="text"
                          value={vetRemarks}
                          onChange={(e) => setVetRemarks(e.target.value)}
                          placeholder="Vetting remarks (e.g. Well-structured DoK activities — approved for Monday delivery)"
                          className="lp-input text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={vetBusy}
                            onClick={() => handleVetDecision(d.id, 'approved')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Approve &amp; Stamp</span>
                          </button>
                          <button
                            type="button"
                            disabled={vetBusy}
                            onClick={() => handleVetDecision(d.id, 'revision_requested')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 disabled:opacity-60"
                          >
                            <AlertCircle className="h-3.5 w-3.5" />
                            <span>Request Revision</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: SCHOOL NOTICEBOARD */}
      {subTab === 'notices' && (
        <div className="lp-panel space-y-4 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[var(--lp-text)]">
                School Staffroom Noticeboard
              </h4>
              <p className="text-xs text-[var(--lp-muted)]">
                Post exam deadlines, curriculum circulars, or weekly vetting reminders for staff.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNoticeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{noticeOpen ? 'Close' : 'Post Notice'}</span>
            </button>
          </div>

          {noticeOpen && (
            <form
              onSubmit={handlePostNotice}
              className="space-y-2.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3.5"
            >
              <input
                type="text"
                required
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="Notice title (e.g. End of Term Exams Due Friday 12:00 PM)"
                className="lp-input text-xs font-semibold"
              />
              <textarea
                rows={2}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                placeholder="Optional details (e.g. Please include the NaCCA Balanced DoK Table of Specification)..."
                className="lp-input text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {canVet ? (
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--lp-text)]">
                    <input
                      type="checkbox"
                      checked={noticePinned}
                      onChange={(e) => setNoticePinned(e.target.checked)}
                      className="h-3.5 w-3.5 accent-emerald-600"
                    />
                    <span>Pin to top of noticeboard</span>
                  </label>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={noticeBusy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
                >
                  {noticeBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />}
                  <span>Publish Notice</span>
                </button>
              </div>
            </form>
          )}

          {notices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--lp-border)] p-7 text-center text-xs text-[var(--lp-muted)]">
              No notices posted yet. Pin your first weekly deadline or staff circular!
            </div>
          ) : (
            <div className="space-y-2.5">
              {notices.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 ${
                    n.pinned
                      ? 'border-amber-500/40 bg-amber-500/8'
                      : 'border-[var(--lp-border)] bg-[var(--lp-subtle)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        {n.pinned && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                            <Pin className="h-2.5 w-2.5" />
                            Pinned
                          </span>
                        )}
                        <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                          {n.authorName} ({ROLE_LABELS[n.authorRole] || 'Staff'})
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[var(--lp-text)]">{n.title}</p>
                      {n.body && (
                        <p className="mt-1 whitespace-pre-line text-xs text-[var(--lp-muted)]">
                          {n.body}
                        </p>
                      )}
                    </div>
                    {user && n.authorUserId === user.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteStaffroomNotice(n.id);
                          await loadDashboard();
                        }}
                        className="rounded-lg p-1 text-[var(--lp-muted)] hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: SHARED SCHOOL CREDIT POOL + STAFF ROSTER + REFERRALS */}
      {subTab === 'pool' && (
        <div className="space-y-4">
          {/* Shared School Credit Pool Card */}
          <div className="lp-panel space-y-4 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  Shared School MoMo Wallet
                </span>
                <h4 className="lp-display mt-1 text-xl text-[var(--lp-text)]">
                  {room?.sharedCreditsBalance ?? 0} Shared Credits Available
                </h4>
                <p className="text-xs text-[var(--lp-muted)]">
                  Every teacher connected with code <strong>{form.schoolCode}</strong> automatically draws from this pool first (plus clean watermark-free printouts!).
                </p>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {SCHOOL_POOL_PACKS.map((pack) => (
                <div
                  key={pack.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                    pack.badge
                      ? 'border-emerald-600 bg-emerald-500/8'
                      : 'border-[var(--lp-border)] bg-[var(--lp-subtle)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-bold text-[var(--lp-text)]">{pack.name}</p>
                      {pack.badge && (
                        <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          {pack.badge}
                        </span>
                      )}
                    </div>
                    <p className="lp-display mt-1 text-2xl text-emerald-700 dark:text-emerald-400">
                      GHS {pack.priceGHS}
                    </p>
                    <p className="text-xs font-bold text-[var(--lp-text)]">
                      {pack.credits} Shared Credits
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--lp-muted)]">{pack.desc}</p>
                  </div>

                  <button
                    type="button"
                    disabled={buyingPackId === pack.id}
                    onClick={() => handleBuySchoolPack(pack)}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-60"
                  >
                    {buyingPackId === pack.id ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Opening MoMo...</span>
                      </>
                    ) : (
                      <span>Top Up Pool · GHS {pack.priceGHS}</span>
                    )}
                  </button>
                </div>
              ))}
            </div>

            {poolFeedback && (
              <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {poolFeedback}
              </p>
            )}
          </div>

          {/* Connected Staff Roster + Switch School Code */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="lp-panel space-y-3 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Connected Staff ({colleagues.length})
              </p>
              <div className="divide-y divide-[var(--lp-border)] rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-3">
                {colleagues.map((c) => (
                  <div key={c.userId} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[var(--lp-text)]">
                        {[c.title, c.fullName].filter(Boolean).join(' ')}
                        {c.isMe ? ' (You)' : ''}
                      </p>
                      <p className="text-[10px] text-[var(--lp-muted)]">
                        {ROLE_LABELS[c.staffroomRole] || 'Teacher'} · {c.defaultSubject || c.defaultClass}
                      </p>
                    </div>
                    {isHeadteacher && !c.isMe && c.staffroomRole !== 'headteacher' && (
                      <button
                        type="button"
                        onClick={() => handleToggleRole(c)}
                        className="shrink-0 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-2 py-1 text-[10px] font-bold text-[var(--lp-text)] hover:border-emerald-600"
                      >
                        {c.staffroomRole === 'hod' ? 'Remove HOD' : 'Make HOD'}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t border-[var(--lp-border)] pt-3">
                <label className="lp-label">Switch to another school&apos;s code</label>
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
                    onClick={onJoinStaffroom}
                    className="shrink-0 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3.5 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600 disabled:opacity-50"
                  >
                    Join
                  </button>
                </div>
                {staffroomMsg && (
                  <p className="mt-2 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {staffroomMsg}
                  </p>
                )}
              </div>
            </div>

            <ReferralCard
              user={user}
              referralCode={referralCode}
              referralCount={referralCount}
              inviteUrl={inviteUrl}
              copiedRef={copiedRef}
              setCopiedRef={setCopiedRef}
              onOpenAuth={onOpenAuth}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function VettingStatusBadge({ status }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-2.5 w-2.5" />
        Vetted &amp; Stamped
      </span>
    );
  }
  if (status === 'pending_vetting') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
        <Clock className="h-2.5 w-2.5" />
        Pending Vetting
      </span>
    );
  }
  if (status === 'revision_requested') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-600 dark:text-red-400">
        <AlertCircle className="h-2.5 w-2.5" />
        Needs Revision
      </span>
    );
  }
  return (
    <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">
      Vault Shared
    </span>
  );
}

function ReferralCard({
  user,
  referralCode,
  referralCount,
  inviteUrl,
  copiedRef,
  setCopiedRef,
  onOpenAuth,
}) {
  return (
    <div className="lp-panel space-y-3 rounded-2xl p-4 sm:p-5">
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
                window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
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
          className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white"
        >
          Sign In to Get Your Referral Link
        </button>
      )}
    </div>
  );
}
