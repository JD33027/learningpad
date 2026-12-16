import React, { useEffect, useState, useMemo } from 'react';
import {
  ArrowLeft,
  Users,
  FileText,
  Wallet,
  Gift,
  RefreshCw,
  Search,
  CheckCircle2,
  ShieldAlert,
  Lock,
  Plus,
  BookOpen,
  XCircle,
  Store,
  BadgeCheck,
} from 'lucide-react';
import {
  fetchAdminOverview,
  adminGrantTeacherCredits,
  adminFetchCurriculumQueue,
  adminModerateCurriculumItem,
} from '../lib/teacherSync';
import {
  adminFetchMarketplaceQueue,
  adminModerateMarketplaceListing,
} from '../lib/marketplaceSync';
import {
  adminFetchSchoolStaffrooms,
  adminGrantSchoolPoolCredits,
} from '../lib/staffroomSync';

export default function AdminDashboard({
  user,
  isAdmin,
  onOpenAuth,
  onExitAdmin,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [curriculumQueue, setCurriculumQueue] = useState([]);
  const [marketData, setMarketData] = useState({ listings: [], purchases: [] });
  const [schoolStaffrooms, setSchoolStaffrooms] = useState([]);
  const [moderatingId, setModeratingId] = useState(null);
  const [section, setSection] = useState('teachers'); // 'teachers' | 'market' | 'curriculum' | 'transactions' | 'documents'
  const [query, setQuery] = useState('');
  const [grantingId, setGrantingId] = useState(null);
  const [customCredits, setCustomCredits] = useState({});
  const [toast, setToast] = useState('');

  const loadData = async () => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [overview, queue, mkt, rooms] = await Promise.all([
        fetchAdminOverview(),
        adminFetchCurriculumQueue().catch(() => []),
        adminFetchMarketplaceQueue().catch(() => ({ listings: [], purchases: [] })),
        adminFetchSchoolStaffrooms().catch(() => []),
      ]);
      setData(overview);
      setCurriculumQueue(queue || []);
      setMarketData(mkt || { listings: [], purchases: [] });
      setSchoolStaffrooms(rooms || []);
    } catch (err) {
      setError(err?.message || 'Unable to load founder dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id, isAdmin]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const filteredTeachers = useMemo(() => {
    const list = data?.teachers || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        (t.full_name || '').toLowerCase().includes(q) ||
        (t.email || '').toLowerCase().includes(q) ||
        (t.school_name || '').toLowerCase().includes(q) ||
        (t.district || '').toLowerCase().includes(q) ||
        (t.referral_code || '').toLowerCase().includes(q)
    );
  }, [data, query]);

  const handleModerateListing = async (listing, nextStatus, verifySeller = false) => {
    setModeratingId(listing.id);
    try {
      await adminModerateMarketplaceListing({
        listingId: listing.id,
        status: nextStatus,
        verifySeller,
      });
      showToast(
        `${nextStatus === 'approved' ? 'Approved' : 'Rejected'} "${listing.title}"${
          verifySeller ? ' & verified seller!' : '.'
        }`
      );
      await loadData();
    } catch (err) {
      showToast(err?.message || 'Could not update listing status.');
    } finally {
      setModeratingId(null);
    }
  };

  const handleModerateCurriculum = async (item, nextStatus) => {
    setModeratingId(item.id);
    try {
      await adminModerateCurriculumItem({ itemId: item.id, status: nextStatus });
      showToast(
        `${nextStatus === 'approved' ? 'Approved' : 'Rejected'} "${item.subject_name}"${
          item.sub_strand ? ` — ${item.sub_strand}` : ''
        }.`
      );
      await loadData();
    } catch (err) {
      showToast(err?.message || 'Could not update curriculum status.');
    } finally {
      setModeratingId(null);
    }
  };

  const handleGrant = async (teacher, amount, label) => {
    const num = Number(amount);
    if (!num || num <= 0) return;
    setGrantingId(teacher.user_id);
    try {
      await adminGrantTeacherCredits({
        targetUserId: teacher.user_id,
        creditsToAdd: num,
        markPaid: true,
        planLabel: label,
      });
      showToast(
        `Added +${num} credits to ${teacher.full_name || teacher.email || 'teacher'} (${label}).`
      );
      await loadData();
    } catch (err) {
      showToast(err?.message || 'Failed to add credits.');
    } finally {
      setGrantingId(null);
    }
  };

  return (
    <div className="lp-desk-surface min-h-screen text-[var(--lp-text)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--lp-border)] bg-[var(--lp-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600 sm:px-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Teacher Desk</span>
            </button>
            <div className="min-w-0">
              <span className="lp-serif block truncate text-base leading-tight text-[var(--lp-text)] sm:text-xl">
                Founder Console
              </span>
              <span className="block truncate text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400">
                Admin · Revenue &amp; Approvals
              </span>
            </div>
          </div>

          {user && isAdmin && (
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600 sm:px-3"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {!user ? (
          <div className="lp-panel mx-auto max-w-md rounded-2xl p-7 text-center">
            <Lock className="mx-auto h-9 w-9 text-emerald-600 dark:text-emerald-400" />
            <h1 className="lp-serif mt-3 text-3xl text-[var(--lp-text)]">Founder Sign-In Required</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--lp-muted)]">
              Sign in with your authorized LearningPad founder email to view MoMo revenue, teacher accounts, and issue School Staff Packs.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Sign In to Admin Console
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="lp-panel mx-auto max-w-md rounded-2xl p-7 text-center">
            <ShieldAlert className="mx-auto h-9 w-9 text-amber-500" />
            <h1 className="lp-serif mt-3 text-3xl text-[var(--lp-text)]">Restricted Console</h1>
            <p className="mt-1.5 text-xs text-[var(--lp-muted)]">
              Signed in as <strong className="text-[var(--lp-text)]">{user.email}</strong>, which is not listed as a LearningPad founder account.
            </p>
            <button
              type="button"
              onClick={onExitAdmin}
              className="mt-5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white"
            >
              Return to Teacher Desk
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {toast && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{toast}</span>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                {error}
              </div>
            )}

            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                icon={Users}
                label="Registered Teachers"
                value={data?.stats?.totalTeachers ?? 0}
                sub={`${data?.stats?.paidTeachers ?? 0} paid / upgraded`}
              />
              <StatCard
                icon={Wallet}
                label="MoMo Revenue"
                value={`GHS ${(data?.stats?.totalRevenueGHS ?? 0).toLocaleString('en-GH', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`}
                sub={`${(data?.transactions || []).length} total entries`}
                accent
              />
              <StatCard
                icon={FileText}
                label="Documents Drafted"
                value={data?.stats?.totalDocuments ?? 0}
                sub="Synced cloud sheets"
              />
              <StatCard
                icon={Gift}
                label="Verified Referrals"
                value={data?.stats?.totalReferrals ?? 0}
                sub="Joined via ?ref= links"
              />
            </div>

            {/* Section Tabs (Single-row horizontally scrollable pill bar on mobile!) */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-1 sm:w-auto">
                {[
                  { id: 'teachers', label: `Teachers (${data?.teachers?.length || 0})` },
                  { id: 'schools', label: `School Pools (${schoolStaffrooms.length})` },
                  { id: 'market', label: `Market (${marketData.listings.length})` },
                  { id: 'curriculum', label: `Curriculum (${curriculumQueue.length})` },
                  { id: 'transactions', label: `MoMo (${data?.transactions?.length || 0})` },
                  { id: 'documents', label: `Docs (${data?.documents?.length || 0})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSection(t.id)}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      section === t.id
                        ? 'bg-emerald-700 text-white'
                        : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {section === 'teachers' && (
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--lp-muted)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search teacher, school, email..."
                    className="w-full rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] py-2 pr-3 pl-8 text-xs text-[var(--lp-text)] focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* SCHOOL CREDIT POOLS & DIGITAL STAFFROOMS */}
            {section === 'schools' && (
              <div className="lp-panel rounded-2xl p-4 sm:p-5">
                {schoolStaffrooms.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--lp-muted)]">
                    No active School Staffrooms yet. When a teacher creates a 6-character School Code, it appears here so you can grant School Staff Packs!
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--lp-border)]">
                    {schoolStaffrooms.map((room) => (
                      <div
                        key={room.schoolCode}
                        className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-code rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-extrabold tracking-widest text-emerald-700 dark:text-emerald-300">
                              {room.schoolCode}
                            </span>
                            <span className="text-sm font-bold text-[var(--lp-text)]">
                              {room.schoolName || 'Unnamed School'}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--lp-muted)]">
                            {room.membersCount} staff connected · {room.vaultDocsCount} vault/vetting docs
                          </p>
                          <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                            Shared Pool: {room.sharedCreditsBalance} credits
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { amt: 150, label: '+150 Dept' },
                            { amt: 500, label: '+500 School Pack' },
                            { amt: 1500, label: '+1,500 Term' },
                          ].map((g) => (
                            <button
                              key={g.amt}
                              type="button"
                              disabled={grantingId === room.schoolCode}
                              onClick={async () => {
                                setGrantingId(room.schoolCode);
                                try {
                                  const res = await adminGrantSchoolPoolCredits({
                                    schoolCode: room.schoolCode,
                                    creditsToAdd: g.amt,
                                  });
                                  showToast(
                                    `Granted +${g.amt} shared credits to ${room.schoolCode} (Pool: ${res.sharedCreditsBalance})`
                                  );
                                  await loadData();
                                } catch (err) {
                                  showToast(err?.message || 'Could not grant school pool credits.');
                                } finally {
                                  setGrantingId(null);
                                }
                              }}
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                            >
                              {g.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TEACHERS & SCHOOL PACK GRANTS */}
            {section === 'teachers' && (
              <div className="lp-panel rounded-2xl p-4 sm:p-5">
                {loading && !data ? (
                  <p className="py-10 text-center text-xs text-[var(--lp-muted)]">Loading teacher accounts...</p>
                ) : filteredTeachers.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--lp-muted)]">
                    No matching teachers yet. Once teachers sign in via Google or Email Link, they appear here.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--lp-border)]">
                    {filteredTeachers.map((t) => {
                      const busy = grantingId === t.user_id;
                      return (
                        <div
                          key={t.user_id}
                          className="flex flex-col justify-between gap-3 py-4 lg:flex-row lg:items-center"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[var(--lp-text)]">
                                {t.full_name || 'Unnamed Teacher'}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  t.is_paid_member
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-[var(--lp-subtle)] text-[var(--lp-muted)]'
                                }`}
                              >
                                {t.is_paid_member ? 'Paid' : 'Free Trial'}
                              </span>
                              <span className="font-mono-code rounded bg-[var(--lp-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--lp-muted)]">
                                ref: {t.referral_code}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--lp-muted)]">
                              {t.email || 'No email'} · <strong className="text-[var(--lp-text)]">{t.school_name}</strong> ({t.district})
                            </p>
                            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              Balance: {t.credits_balance} credits · Class: {t.default_class}
                            </p>
                          </div>

                          {/* 1-Tap Credit / School Pack Grant Controls */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleGrant(t, 10, 'promo-10')}
                              className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--lp-text)] hover:border-emerald-600 disabled:opacity-50"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleGrant(t, 50, 'monthly-grant')}
                              className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--lp-text)] hover:border-emerald-600 disabled:opacity-50"
                            >
                              +50 Monthly
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleGrant(t, 250, 'term-pass-grant')}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              +250 Term
                            </button>

                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                max="5000"
                                placeholder="Custom"
                                value={customCredits[t.user_id] || ''}
                                onChange={(e) =>
                                  setCustomCredits((prev) => ({
                                    ...prev,
                                    [t.user_id]: e.target.value,
                                  }))
                                }
                                className="w-20 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2 py-1.5 text-[11px] text-[var(--lp-text)]"
                              />
                              <button
                                type="button"
                                disabled={busy || !customCredits[t.user_id]}
                                onClick={() => {
                                  handleGrant(t, customCredits[t.user_id], 'school-pack-grant');
                                  setCustomCredits((prev) => ({ ...prev, [t.user_id]: '' }));
                                }}
                                className="inline-flex items-center rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
                                title="Grant custom credits"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* MOMO LEDGER & GRANTS */}
            {section === 'transactions' && (
              <div className="lp-panel overflow-x-auto rounded-2xl p-4 sm:p-5">
                {(data?.transactions || []).length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--lp-muted)]">No transactions recorded yet.</p>
                ) : (
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--lp-border)] text-[11px] uppercase tracking-wider text-[var(--lp-muted)]">
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5">Plan / Type</th>
                        <th className="pb-2.5">Amount (GHS)</th>
                        <th className="pb-2.5">Credits</th>
                        <th className="pb-2.5">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--lp-border)]">
                      {data.transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 text-[var(--lp-muted)]">
                            {new Date(tx.created_at).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 font-semibold text-[var(--lp-text)]">{tx.plan_id}</td>
                          <td className="py-2.5 font-bold text-emerald-700 dark:text-emerald-400">
                            GHS {Number(tx.amount_ghs || 0).toFixed(2)}
                          </td>
                          <td className="py-2.5 font-semibold text-[var(--lp-text)]">+{tx.credits_added}</td>
                          <td className="py-2.5 font-mono-code text-[11px] text-[var(--lp-muted)]">
                            {tx.paystack_reference}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* MARKETPLACE LISTINGS QUEUE & 20% PLATFORM COMMISSION */}
            {section === 'market' && (
              <div className="lp-panel rounded-2xl p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lp-border)] pb-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--lp-text)]">
                      <Store className="h-4 w-4 text-amber-500" />
                      Staffroom Market Moderation &amp; 20% Commission
                    </p>
                    <p className="text-[11px] text-[var(--lp-muted)]">
                      Approve quality teacher resources so they go live. Platform 20% earned so far:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        GHS{' '}
                        {marketData.purchases
                          .reduce((s, p) => s + Number(p.platform_fee_ghs || 0), 0)
                          .toFixed(2)}
                      </strong>{' '}
                      across {marketData.purchases.length} marketplace sales.
                    </p>
                  </div>
                </div>

                {marketData.listings.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--lp-muted)]">
                    No marketplace listings submitted by teachers yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--lp-border)]">
                    {marketData.listings.map((item) => {
                      const busy = moderatingId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  item.status === 'approved'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : item.status === 'rejected'
                                      ? 'bg-red-500/15 text-red-500'
                                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {item.status}
                              </span>
                              <p className="text-sm font-bold text-[var(--lp-text)]">{item.title}</p>
                              <span className="font-mono-code text-xs font-bold text-amber-600 dark:text-amber-400">
                                GHS {Number(item.price_ghs).toFixed(2)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[var(--lp-muted)]">
                              {item.class_name} · {item.subject} · By {item.seller_name}
                              {item.seller_school ? ` (${item.seller_school})` : ''} ·{' '}
                              {item.sales_count || 0} sold
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.status !== 'approved' && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleModerateListing(item, 'approved', false)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleModerateListing(item, 'approved', true)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/10 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-500/20 disabled:opacity-50 dark:text-blue-300"
                                >
                                  <BadgeCheck className="h-3.5 w-3.5" />
                                  <span>Approve + Verify Seller</span>
                                </button>
                              </>
                            )}
                            {item.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleModerateListing(item, 'rejected', false)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-500/20 disabled:opacity-50 dark:text-red-400"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* CURRICULUM QUEUE (TEACHER-CONTRIBUTED SUBJECTS & TOPICS) */}
            {section === 'curriculum' && (
              <div className="lp-panel rounded-2xl p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lp-border)] pb-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--lp-text)]">
                      <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Shared Curriculum Pool Moderation
                    </p>
                    <p className="text-[11px] text-[var(--lp-muted)]">
                      Approve clean teacher-added subjects &amp; topics so they become platform-wide defaults for all Ghana educators (3+ independent teachers auto-verify automatically).
                    </p>
                  </div>
                </div>

                {curriculumQueue.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--lp-muted)]">
                    No custom subjects or topics submitted by teachers yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--lp-border)]">
                    {curriculumQueue.map((item) => {
                      const busy = moderatingId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                                {item.level_key}
                              </span>
                              <p className="text-sm font-bold text-[var(--lp-text)]">
                                {item.subject_name}
                              </p>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  item.status === 'approved'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : item.status === 'community_verified'
                                      ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                      : item.status === 'rejected'
                                        ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {item.status.replace('_', ' ')}
                              </span>
                              <span className="font-mono-code text-[11px] text-[var(--lp-muted)]">
                                {item.usage_count} {item.usage_count === 1 ? 'teacher' : 'teachers'}
                              </span>
                            </div>
                            {(item.strand || item.sub_strand) && (
                              <p className="mt-1 text-xs text-[var(--lp-muted)]">
                                {item.strand ? `${item.strand}: ` : ''}
                                <span className="font-semibold text-[var(--lp-text)]">
                                  {item.sub_strand || 'Subject-only entry'}
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleModerateCurriculum(item, 'approved')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Approve for All</span>
                              </button>
                            )}
                            {item.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleModerateCurriculum(item, 'rejected')}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-500/20 disabled:opacity-50 dark:text-red-400"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* RECENT GENERATED DOCUMENTS */}
            {section === 'documents' && (
              <div className="lp-panel overflow-x-auto rounded-2xl p-4 sm:p-5">
                {(data?.documents || []).length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--lp-muted)]">No synced documents yet.</p>
                ) : (
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--lp-border)] text-[11px] uppercase tracking-wider text-[var(--lp-muted)]">
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5">Type</th>
                        <th className="pb-2.5">Class</th>
                        <th className="pb-2.5">Subject</th>
                        <th className="pb-2.5">Title</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--lp-border)]">
                      {data.documents.map((doc) => (
                        <tr key={doc.id}>
                          <td className="py-2.5 text-[var(--lp-muted)]">
                            {new Date(doc.created_at).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </td>
                          <td className="py-2.5 font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                            {doc.doc_type.replace('_', ' ')}
                          </td>
                          <td className="py-2.5 text-[var(--lp-text)]">{doc.class_name}</td>
                          <td className="py-2.5 font-semibold text-[var(--lp-text)]">{doc.subject}</td>
                          <td className="py-2.5 text-[var(--lp-muted)]">{doc.title}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, accent = false }) {
  return (
    <div className="lp-panel rounded-2xl p-4">
      <div className="flex items-center justify-between text-[var(--lp-muted)]">
        <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
        <Icon className={`h-4 w-4 ${accent ? 'text-amber-500' : 'text-emerald-600 dark:text-emerald-400'}`} />
      </div>
      <p className="lp-serif mt-2 text-2xl text-[var(--lp-text)] sm:text-3xl">{value}</p>
      <p className="mt-0.5 text-[11px] text-[var(--lp-muted)]">{sub}</p>
    </div>
  );
}
