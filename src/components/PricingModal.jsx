import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Smartphone, ShieldCheck, Share2, Copy } from 'lucide-react';
import { PRICING_PLANS } from '../data/ghanaCurriculum';
import {
  verifyPaystackPaymentServer,
  savePendingPaymentRecovery,
  clearPendingPaymentRecovery,
} from '../lib/marketplaceSync';

const PAYSTACK_PUBLIC_KEY =
  import.meta.env.VITE_PAYSTACK_PUBLIC_KEY ||
  'pk_test_f146f7da7055d0c388ba87e66583e5abb0e545ce';

export default function PricingModal({
  isOpen,
  onClose,
  teacherEmail,
  userId = '',
  credits,
  referralCode,
  referralCount = 0,
  isSignedIn,
  onOpenAuth,
  onPaymentSuccess,
}) {
  const [emailInput, setEmailInput] = useState(teacherEmail || '');
  const [statusMessage, setStatusMessage] = useState('');
  const [processingPlanId, setProcessingPlanId] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const personalInviteUrl = referralCode
    ? `${window.location.origin}/?ref=${referralCode}`
    : window.location.origin;

  const handlePayWithMoMo = (plan) => {
    const cleanEmail = (emailInput || '').trim() || 'teacher@learningpad.gh';
    setStatusMessage('');

    if (!window.PaystackPop) {
      setStatusMessage(
        'Mobile Money checkout is still loading. Please check your internet connection and try again.'
      );
      return;
    }

    const refCode = `LP-${plan.id}-${Date.now()}`;
    setProcessingPlanId(plan.id);
    if (isSignedIn) {
      savePendingPaymentRecovery({ mode: 'credits', planId: plan.id, reference: refCode });
    }
    try {
      const handler = window.PaystackPop.setup({
        key: PAYSTACK_PUBLIC_KEY,
        email: cleanEmail,
        amount: plan.priceGHS * 100,
        currency: 'GHS',
        channels: ['mobile_money', 'card'],
        ref: refCode,
        metadata: {
          mode: 'credits',
          plan_id: plan.id,
          user_id: userId || '',
          custom_fields: [
            { display_name: 'Plan Name', variable_name: 'plan_name', value: plan.name },
            { display_name: 'Document Credits', variable_name: 'credits', value: String(plan.credits) },
          ],
        },
        callback: function (response) {
          const ref = response.reference || refCode;
          (async () => {
            if (isSignedIn) {
              try {
                const verified = await verifyPaystackPaymentServer({
                  reference: ref,
                  mode: 'credits',
                  planId: plan.id,
                });
                clearPendingPaymentRecovery();
                setProcessingPlanId(null);
                onPaymentSuccess({
                  plan,
                  reference: ref,
                  email: cleanEmail,
                  serverVerified: true,
                  creditsBalance: verified.creditsBalance,
                });
                setStatusMessage(
                  `Payment verified with Paystack! ${plan.credits} document credits have been added to your desk.`
                );
                return;
              } catch (err) {
                if (err?.code !== 'MISSING_PAYSTACK_SECRET') {
                  setProcessingPlanId(null);
                  setStatusMessage(
                    err?.message || 'Could not verify payment with Paystack. Please contact support with your reference.'
                  );
                  return;
                }
              }
            }
            setProcessingPlanId(null);
            onPaymentSuccess({
              plan,
              reference: ref,
              email: cleanEmail,
              serverVerified: false,
            });
            setStatusMessage(
              `Payment received. ${plan.credits} document credits have been added to your desk.`
            );
          })();
        },
        onClose: function () {
          setProcessingPlanId(null);
        },
      });
      handler.openIframe();
    } catch {
      setProcessingPlanId(null);
      setStatusMessage('Unable to open MoMo checkout right now. Please try again.');
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(personalInviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setStatusMessage(`Copy your invite link: ${personalInviteUrl}`);
    }
  };

  const handleShareReferral = () => {
    const msg = `Fellow teachers, stop stressing every Sunday night writing lesson notes. I use LearningPad GH to prepare ready-to-print GES/NaCCA Weekly Lesson Plans, 12-Week Schemes & Exams in Word (.docx) in seconds. Use my invite link for bonus free credits: ${personalInviteUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-[var(--lp-border)] bg-[var(--lp-bg)] p-5 text-[var(--lp-text)] shadow-2xl sm:rounded-2xl sm:p-7"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-500/40 sm:hidden" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close pricing"
              className="absolute top-4 right-4 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] p-2 text-[var(--lp-muted)] transition hover:text-[var(--lp-text)]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="pr-10">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
                <Smartphone className="h-3.5 w-3.5" />
                <span>MTN MoMo · Telecel Cash · AT Money · Card</span>
              </div>
              <h2 className="lp-serif mt-1.5 text-3xl text-[var(--lp-text)] sm:text-4xl">
                Top Up Your Teaching Credits
              </h2>
              <p className="mt-1 text-xs text-[var(--lp-muted)] sm:text-sm">
                You have <strong className="text-[var(--lp-text)]">{credits}</strong> {credits === 1 ? 'credit' : 'credits'} remaining. Any pack below unlocks clean, watermark-free Microsoft Word (.docx) and PDF downloads.
              </p>
            </div>

            <div className="mt-4 max-w-md">
              <label className="lp-label">Email for Payment Receipt</label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="e.g. kwame.mensah@gmail.com"
                className="lp-input mt-1"
              />
            </div>

            {statusMessage && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 sm:text-sm"
              >
                {statusMessage}
              </motion.div>
            )}

            <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {PRICING_PLANS.map((plan, i) => {
                const isBest = plan.id === 'term-pass';
                return (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, type: 'spring', stiffness: 280, damping: 24 }}
                    whileHover={{ y: -3 }}
                    className={`flex flex-col justify-between rounded-xl border p-4 shadow-2xs transition-shadow hover:shadow-md ${
                      isBest
                        ? 'border-emerald-600 bg-[var(--lp-surface)] ring-1 ring-emerald-600'
                        : 'border-[var(--lp-border)] bg-[var(--lp-surface)]'
                    }`}
                  >
                    <div>
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isBest
                            ? 'bg-emerald-700 text-amber-300'
                            : 'bg-[var(--lp-subtle)] text-[var(--lp-muted)]'
                        }`}
                      >
                        {plan.badge}
                      </span>
                      <h3 className="lp-serif mt-2.5 text-2xl text-[var(--lp-text)]">{plan.name}</h3>
                      <div className="mt-1.5 flex items-baseline gap-1">
                        <span className="text-xs font-bold text-[var(--lp-muted)]">GHS</span>
                        <span className="text-3xl font-extrabold tracking-tight text-[var(--lp-text)]">
                          {plan.priceGHS}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--lp-muted)]">{plan.period}</p>

                      <ul className="mt-4 space-y-2 border-t border-[var(--lp-border)] pt-3 text-xs text-[var(--lp-muted)]">
                        {plan.highlights.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => handlePayWithMoMo(plan)}
                      disabled={processingPlanId === plan.id}
                      className={`mt-5 w-full rounded-lg px-3.5 py-2.5 text-xs font-bold transition ${
                        isBest
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'border border-[var(--lp-border)] bg-[var(--lp-bg)] text-[var(--lp-text)] hover:border-emerald-600 hover:bg-emerald-700 hover:text-white'
                      } disabled:opacity-60`}
                    >
                      {processingPlanId === plan.id
                        ? 'Opening MoMo...'
                        : `Pay GHS ${plan.priceGHS} via MoMo`}
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>

            {/* Real Verified Referral Link Engine */}
            <div className="mt-5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[var(--lp-text)]">
                    Invite Colleagues — Earn +5 Free Credits Each
                  </p>
                  <p className="text-xs text-[var(--lp-muted)]">
                    Every time a teacher signs up through your link, you automatically get <strong className="text-[var(--lp-text)]">+5 credits</strong> and they get <strong className="text-[var(--lp-text)]">+2 welcome bonus credits</strong>.
                    {referralCount > 0 ? ` (${referralCount} joined so far!)` : ''}
                  </p>
                </div>

                {isSignedIn && referralCode ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={handleCopyInvite}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-2 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedLink ? 'Link Copied!' : 'Copy Invite Link'}</span>
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={handleShareReferral}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share on WhatsApp</span>
                    </motion.button>
                  </div>
                ) : (
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuth?.();
                    }}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    Sign In to Get Your Invite Link
                  </motion.button>
                )}
              </div>

              {isSignedIn && referralCode && (
                <p className="mt-2.5 truncate rounded-md border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-3 py-1.5 font-mono-code text-[11px] text-[var(--lp-muted)]">
                  {personalInviteUrl}
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[var(--lp-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Secured by Paystack Ghana · Credits apply immediately after MoMo approval</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
