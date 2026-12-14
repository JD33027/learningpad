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
} from 'lucide-react';
import { fetchAdminOverview, adminGrantTeacherCredits } from '../lib/teacherSync';

export default function AdminDashboard({
  user,
  isAdmin,
  onOpenAuth,
  onExitAdmin,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [section, setSection] = useState('teachers'); // 'teachers' | 'transactions' | 'documents'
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
      const overview = await fetchAdminOverview();
      setData(overview);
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
    <div className="lp-desk-surface min-h-screen text-[#132620]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#DDD7C9] bg-[#FDFCF9]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3 py-1.5 text-xs font-semibold text-[#132620] hover:bg-[#F4F0E4]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Teacher Desk</span>
            </button>
            <div>
              <span className="lp-serif block text-xl leading-none text-[#132620]">
                LearningPad Founder Console
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1C5D4A]">
                Admin · Revenue &amp; School Grants
              </span>
            </div>
          </div>

          {user && isAdmin && (
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3 py-1.5 text-xs font-semibold text-[#132620] hover:bg-[#F4F0E4]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {!user ? (
          <div className="lp-paper mx-auto max-w-md rounded-xl p-7 text-center">
            <Lock className="mx-auto h-9 w-9 text-[#1C5D4A]" />
            <h1 className="lp-serif mt-3 text-3xl text-[#132620]">Founder Sign-In Required</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5A6560]">
              Sign in with your authorized LearningPad founder email to view MoMo revenue, teacher accounts, and issue School Staff Packs.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="mt-5 w-full rounded-xl bg-[#132620] px-4 py-3 text-sm font-bold text-[#FDFCF9] hover:bg-[#1D3B32]"
            >
              Sign In to Admin Console
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="lp-paper mx-auto max-w-md rounded-xl p-7 text-center">
            <ShieldAlert className="mx-auto h-9 w-9 text-[#A66E1E]" />
            <h1 className="lp-serif mt-3 text-3xl text-[#132620]">Restricted Console</h1>
            <p className="mt-1.5 text-xs text-[#5A6560]">
              Signed in as <strong>{user.email}</strong>, which is not listed as a LearningPad founder account.
            </p>
            <button
              type="button"
              onClick={onExitAdmin}
              className="mt-5 rounded-xl bg-[#132620] px-5 py-2.5 text-xs font-bold text-white"
            >
              Return to Teacher Desk
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {toast && (
              <div className="flex items-center gap-2 rounded-lg border border-[#1C5D4A]/30 bg-[#EEF5F2] px-4 py-2.5 text-xs font-semibold text-[#132620]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1C5D4A]" />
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

            {/* Section Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-[#D9D3C5] bg-[#FDFCF9] p-1">
                {[
                  { id: 'teachers', label: `Teachers (${data?.teachers?.length || 0})` },
                  { id: 'transactions', label: `MoMo & Grants (${data?.transactions?.length || 0})` },
                  { id: 'documents', label: `Recent Docs (${data?.documents?.length || 0})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSection(t.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                      section === t.id
                        ? 'bg-[#132620] text-[#FDFCF9]'
                        : 'text-[#5A6560] hover:text-[#132620]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {section === 'teachers' && (
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7A847F]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search teacher, school, email..."
                    className="w-full rounded-lg border border-[#D4CEC0] bg-[#FDFCF9] py-2 pr-3 pl-8 text-xs text-[#132620] focus:border-[#132620] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* TEACHERS & SCHOOL PACK GRANTS */}
            {section === 'teachers' && (
              <div className="lp-paper rounded-xl p-4 sm:p-5">
                {loading && !data ? (
                  <p className="py-10 text-center text-xs text-[#5A6560]">Loading teacher accounts...</p>
                ) : filteredTeachers.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#5A6560]">
                    No matching teachers yet. Once teachers sign in via Google or Email Link, they appear here.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EAE5DA]">
                    {filteredTeachers.map((t) => {
                      const busy = grantingId === t.user_id;
                      return (
                        <div
                          key={t.user_id}
                          className="flex flex-col justify-between gap-3 py-4 lg:flex-row lg:items-center"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#132620]">
                                {t.full_name || 'Unnamed Teacher'}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  t.is_paid_member
                                    ? 'bg-[#EEF5F2] text-[#1C5D4A]'
                                    : 'bg-[#F3EFE6] text-[#6B7570]'
                                }`}
                              >
                                {t.is_paid_member ? 'Paid' : 'Free Trial'}
                              </span>
                              <span className="font-mono-code rounded bg-[#FAF8F3] px-1.5 py-0.5 text-[10px] text-[#5A6560]">
                                ref: {t.referral_code}
                              </span>
                            </div>
                            <p className="text-xs text-[#5A6560]">
                              {t.email || 'No email'} · <strong>{t.school_name}</strong> ({t.district})
                            </p>
                            <p className="text-xs font-semibold text-[#1C5D4A]">
                              Balance: {t.credits_balance} credits · Class: {t.default_class}
                            </p>
                          </div>

                          {/* 1-Tap Credit / School Pack Grant Controls */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleGrant(t, 10, 'promo-10')}
                              className="rounded-lg border border-[#D4CEC0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#132620] hover:border-[#132620] disabled:opacity-50"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleGrant(t, 50, 'monthly-grant')}
                              className="rounded-lg border border-[#D4CEC0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#132620] hover:border-[#132620] disabled:opacity-50"
                            >
                              +50 Monthly
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleGrant(t, 250, 'term-pass-grant')}
                              className="rounded-lg bg-[#132620] px-2.5 py-1.5 text-[11px] font-bold text-[#FDFCF9] hover:bg-[#1D3B32] disabled:opacity-50"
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
                                className="w-20 rounded-lg border border-[#D4CEC0] bg-white px-2 py-1.5 text-[11px]"
                              />
                              <button
                                type="button"
                                disabled={busy || !customCredits[t.user_id]}
                                onClick={() => {
                                  handleGrant(t, customCredits[t.user_id], 'school-pack-grant');
                                  setCustomCredits((prev) => ({ ...prev, [t.user_id]: '' }));
                                }}
                                className="inline-flex items-center rounded-lg bg-[#1C5D4A] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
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
              <div className="lp-paper overflow-x-auto rounded-xl p-4 sm:p-5">
                {(data?.transactions || []).length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#5A6560]">No transactions recorded yet.</p>
                ) : (
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D9D3C5] text-[11px] uppercase tracking-wider text-[#5A6560]">
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5">Plan / Type</th>
                        <th className="pb-2.5">Amount (GHS)</th>
                        <th className="pb-2.5">Credits</th>
                        <th className="pb-2.5">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE5DA]">
                      {data.transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 text-[#5A6560]">
                            {new Date(tx.created_at).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 font-semibold text-[#132620]">{tx.plan_id}</td>
                          <td className="py-2.5 font-bold text-[#1C5D4A]">
                            GHS {Number(tx.amount_ghs || 0).toFixed(2)}
                          </td>
                          <td className="py-2.5 font-semibold">+{tx.credits_added}</td>
                          <td className="py-2.5 font-mono-code text-[11px] text-[#5A6560]">
                            {tx.paystack_reference}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* RECENT GENERATED DOCUMENTS */}
            {section === 'documents' && (
              <div className="lp-paper overflow-x-auto rounded-xl p-4 sm:p-5">
                {(data?.documents || []).length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#5A6560]">No synced documents yet.</p>
                ) : (
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D9D3C5] text-[11px] uppercase tracking-wider text-[#5A6560]">
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5">Type</th>
                        <th className="pb-2.5">Class</th>
                        <th className="pb-2.5">Subject</th>
                        <th className="pb-2.5">Title</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE5DA]">
                      {data.documents.map((doc) => (
                        <tr key={doc.id}>
                          <td className="py-2.5 text-[#5A6560]">
                            {new Date(doc.created_at).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </td>
                          <td className="py-2.5 font-semibold uppercase text-[#1C5D4A]">
                            {doc.doc_type.replace('_', ' ')}
                          </td>
                          <td className="py-2.5">{doc.class_name}</td>
                          <td className="py-2.5 font-semibold">{doc.subject}</td>
                          <td className="py-2.5 text-[#2F3E38]">{doc.title}</td>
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
    <div className="lp-paper rounded-xl p-4">
      <div className="flex items-center justify-between text-[#5A6560]">
        <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
        <Icon className={`h-4 w-4 ${accent ? 'text-[#C48A2B]' : 'text-[#1C5D4A]'}`} />
      </div>
      <p className="lp-serif mt-2 text-2xl text-[#132620] sm:text-3xl">{value}</p>
      <p className="mt-0.5 text-[11px] text-[#6B7570]">{sub}</p>
    </div>
  );
}
