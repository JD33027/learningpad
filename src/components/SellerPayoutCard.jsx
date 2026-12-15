import React, { useState, useEffect } from 'react';
import { Wallet, CheckCircle2, Smartphone, Building2, Loader2, ShieldCheck } from 'lucide-react';
import {
  fetchGhanaPayoutChannels,
  resolveGhanaAccountName,
  registerSellerPaystackSubaccount,
} from '../lib/marketplaceSync';

export default function SellerPayoutCard({
  user,
  profile,
  onConnected,
  onOpenAuth,
  compact = false,
}) {
  const [channels, setChannels] = useState({ mobileMoney: [], banks: [], configured: true });
  const [payoutType, setPayoutType] = useState('momo'); // 'momo' | 'bank'
  const [bankCode, setBankCode] = useState(profile.payoutBankCode || 'MTN');
  const [accountNumber, setAccountNumber] = useState(profile.payoutAccountNumber || '');
  const [businessName, setBusinessName] = useState(
    profile.payoutAccountName ||
      [profile.title, profile.teacherName].filter(Boolean).join(' ').trim() ||
      ''
  );
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolvedName, setResolvedName] = useState('');
  const [resolveNote, setResolveNote] = useState('');
  const [editing, setEditing] = useState(!profile.paystackSubaccountCode);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchGhanaPayoutChannels().then((res) => {
      setChannels(res);
    });
  }, []);

  useEffect(() => {
    if (profile.paystackSubaccountCode) {
      setEditing(false);
    }
  }, [profile.paystackSubaccountCode]);

  // Auto-resolve real MoMo / Bank account name via Paystack as soon as 10+ digits are entered
  useEffect(() => {
    if (!user || !editing) return undefined;
    const digits = (accountNumber || '').replace(/[^0-9]/g, '');
    if (digits.length < 10 || !bankCode) {
      setResolvedName('');
      setResolveNote('');
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setResolving(true);
      setResolveNote('');
      const res = await resolveGhanaAccountName({ bankCode, accountNumber: digits });
      if (cancelled) return;
      setResolving(false);
      if (res?.resolved && res.accountName) {
        setResolvedName(res.accountName);
        setBusinessName(res.accountName);
      } else {
        setResolvedName('');
        if (res?.message) setResolveNote(res.message);
      }
    }, 550);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [accountNumber, bankCode, user?.id, editing]);

  const handleConnect = async (e) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth?.();
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const channel =
        payoutType === 'bank'
          ? 'bank'
          : bankCode === 'VOD'
            ? 'telecel'
            : bankCode === 'ATL'
              ? 'at'
              : 'mtn';

      const res = await registerSellerPaystackSubaccount({
        channel,
        bankCode,
        accountNumber,
        businessName: businessName || profile.teacherName || 'LearningPad Educator',
      });

      setSuccess(
        `Payout wallet verified! 80% of every sale settles automatically to ${res.accountName} (${res.subaccountCode}).`
      );
      setEditing(false);
      onConnected?.({
        paystackSubaccountCode: res.subaccountCode,
        payoutChannel: res.channel,
        payoutBankCode: res.bankCode,
        payoutAccountNumber: res.accountNumber,
        payoutAccountName: res.accountName,
      });
    } catch (err) {
      setError(err?.message || 'Could not connect Paystack Subaccount.');
    } finally {
      setBusy(false);
    }
  };

  const options = payoutType === 'momo' ? channels.mobileMoney : channels.banks;

  return (
    <div className={compact ? 'space-y-3' : 'lp-panel rounded-2xl p-5 space-y-3'}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
          <Wallet className="h-4 w-4" />
          <span>Seller Payout Wallet (80% Split)</span>
        </span>
        {profile.paystackSubaccountCode && (
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3 w-3" />
            Active
          </span>
        )}
      </div>

      <p className="text-xs leading-relaxed text-[var(--lp-muted)]">
        Connect your Ghana Mobile Money (MTN, Telecel, AT) or Bank Account via{' '}
        <strong className="text-[var(--lp-text)]">Paystack Subaccount</strong>. Whenever a colleague buys your exam paper, scheme, or lesson plan, <strong className="text-emerald-700 dark:text-emerald-400">80% settles directly to you</strong> automatically.
      </p>

      {profile.paystackSubaccountCode && !editing ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[var(--lp-text)]">
              {profile.payoutAccountName || profile.teacherName}
            </span>
            <span className="font-mono-code text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              {profile.paystackSubaccountCode}
            </span>
          </div>
          <p className="text-[11px] text-[var(--lp-muted)]">
            {profile.payoutBankCode} ·{' '}
            {profile.payoutAccountNumber
              ? `••••${profile.payoutAccountNumber.slice(-4)}`
              : 'Connected'}
          </p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="mt-1 text-[11px] font-bold text-emerald-700 underline dark:text-emerald-400"
          >
            Update payout wallet
          </button>
        </div>
      ) : (
        <form onSubmit={handleConnect} className="space-y-3">
          {/* Toggle MoMo vs Bank */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
            <button
              type="button"
              onClick={() => {
                setPayoutType('momo');
                setBankCode(channels.mobileMoney[0]?.code || 'MTN');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                payoutType === 'momo'
                  ? 'bg-emerald-700 text-white'
                  : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Mobile Money</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPayoutType('bank');
                setBankCode(channels.banks[0]?.code || 'GH040100');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                payoutType === 'bank'
                  ? 'bg-emerald-700 text-white'
                  : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Ghana Bank</span>
            </button>
          </div>

          <div>
            <label className="lp-label">
              {payoutType === 'momo' ? 'MoMo Network' : 'Settlement Bank'}
            </label>
            <select
              value={bankCode}
              onChange={(e) => setBankCode(e.target.value)}
              className="lp-input mt-1 text-xs"
            >
              {options.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="lp-label">
              {payoutType === 'momo' ? 'Mobile Money Number (10 digits)' : 'Bank Account Number'}
            </label>
            <input
              type="tel"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={payoutType === 'momo' ? 'e.g. 0241234567' : 'Account number'}
              className="lp-input mt-1 text-xs"
            />
            {resolving && (
              <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--lp-muted)]">
                <Loader2 className="h-3 w-3 animate-spin text-emerald-500" />
                <span>Checking account name with Paystack...</span>
              </p>
            )}
            {!resolving && resolvedName && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Verified Account Name: {resolvedName}</span>
              </p>
            )}
            {!resolving && !resolvedName && resolveNote && (
              <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                {resolveNote} — you can still enter your registered name below.
              </p>
            )}
          </div>

          <div>
            <label className="lp-label">
              {resolvedName ? 'Verified Account / Store Name' : 'Account / Store Display Name'}
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Mr. Kwame Boateng Notes"
              className="lp-input mt-1 text-xs"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {success}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Verifying with Paystack...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{user ? 'Connect Payout Subaccount' : 'Sign In to Connect Payout'}</span>
                </>
              )}
            </button>
            {profile.paystackSubaccountCode && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-xl border border-[var(--lp-border)] px-3 py-2.5 text-xs font-semibold text-[var(--lp-muted)]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
