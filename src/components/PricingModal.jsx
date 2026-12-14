import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Smartphone, ShieldCheck, Share2, Copy } from 'lucide-react';
import { PRICING_PLANS } from '../data/ghanaCurriculum';

const PAYSTACK_PUBLIC_KEY =
  import.meta.env.VITE_PAYSTACK_PUBLIC_KEY ||
  'pk_test_f146f7da7055d0c388ba87e66583e5abb0e545ce';

export default function PricingModal({
  isOpen,
  onClose,
  teacherEmail,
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

    setProcessingPlanId(plan.id);
    try {
      const handler = window.PaystackPop.setup({
        key: PAYSTACK_PUBLIC_KEY,
        email: cleanEmail,
        amount: plan.priceGHS * 100,
        currency: 'GHS',
        channels: ['mobile_money', 'card'],
        ref: `LP-${plan.id}-${Date.now()}`,
        metadata: {
          custom_fields: [
            { display_name: 'Plan Name', variable_name: 'plan_name', value: plan.name },
            { display_name: 'Document Credits', variable_name: 'credits', value: String(plan.credits) },
          ],
        },
        callback: (response) => {
          setProcessingPlanId(null);
          onPaymentSuccess({
            plan,
            reference: response.reference,
            email: cleanEmail,
          });
          setStatusMessage(
            `Payment received. ${plan.credits} document credits have been added to your desk.`
          );
        },
        onClose: () => {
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#132620]/60 p-3 backdrop-blur-sm sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D9D3C5] bg-[#EFECE4] p-5 shadow-2xl sm:p-7"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close pricing"
              className="absolute top-4 right-4 rounded-lg border border-[#D4CEC0] bg-[#FDFCF9] p-2 text-[#5A6560] transition hover:text-[#132620]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="pr-10">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C5D4A]">
                <Smartphone className="h-3.5 w-3.5" />
                <span>MTN MoMo · Telecel Cash · AT Money · Card</span>
              </div>
              <h2 className="lp-serif mt-1.5 text-3xl text-[#132620] sm:text-4xl">
                Top Up Your Teaching Credits
              </h2>
              <p className="mt-1 text-xs text-[#4F5B56] sm:text-sm">
                You have <strong>{credits}</strong> {credits === 1 ? 'credit' : 'credits'} remaining. Any pack below unlocks clean, watermark-free Microsoft Word (`.docx`) and PDF downloads.
              </p>
            </div>

            <div className="mt-4 max-w-md">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A6560]">
                Email for Payment Receipt
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="e.g. kwame.mensah@gmail.com"
                className="mt-1 w-full rounded-lg border border-[#CFC9B9] bg-[#FDFCF9] px-3.5 py-2 text-sm text-[#132620] focus:border-[#132620] focus:outline-none"
              />
            </div>

            {statusMessage && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-lg border border-[#1C5D4A]/30 bg-[#EEF5F2] px-4 py-2.5 text-xs font-semibold text-[#132620] sm:text-sm"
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
                        ? 'border-[#132620] bg-[#FDFCF9] ring-1 ring-[#132620]'
                        : 'border-[#D9D3C5] bg-[#FDFCF9]'
                    }`}
                  >
                    <div>
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isBest
                            ? 'bg-[#132620] text-[#E5B869]'
                            : 'bg-[#EFECE4] text-[#4F5B56]'
                        }`}
                      >
                        {plan.badge}
                      </span>
                      <h3 className="lp-serif mt-2.5 text-2xl text-[#132620]">{plan.name}</h3>
                      <div className="mt-1.5 flex items-baseline gap-1">
                        <span className="text-xs font-bold text-[#5A6560]">GHS</span>
                        <span className="text-3xl font-extrabold tracking-tight text-[#132620]">
                          {plan.priceGHS}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5A6560]">{plan.period}</p>

                      <ul className="mt-4 space-y-2 border-t border-[#EAE5DA] pt-3 text-xs text-[#2F3E38]">
                        {plan.highlights.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1C5D4A]" />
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
                          ? 'bg-[#132620] text-[#FDFCF9] hover:bg-[#1D3B32]'
                          : 'border border-[#132620] bg-white text-[#132620] hover:bg-[#132620] hover:text-[#FDFCF9]'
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
            <div className="mt-5 rounded-xl border border-[#D4CEC0] bg-[#FDFCF9] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#132620]">
                    Invite Colleagues — Earn +5 Free Credits Each
                  </p>
                  <p className="text-xs text-[#5A6560]">
                    Every time a teacher signs up through your link, you automatically get <strong>+5 credits</strong> and they get <strong>+2 welcome bonus credits</strong>.
                    {referralCount > 0 ? ` (${referralCount} joined so far!)` : ''}
                  </p>
                </div>

                {isSignedIn && referralCode ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={handleCopyInvite}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-[#FAF8F3] px-3 py-2 text-xs font-bold text-[#132620] hover:border-[#132620]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedLink ? 'Link Copied!' : 'Copy Invite Link'}</span>
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={handleShareReferral}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C5D4A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#154A3A]"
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
                    className="rounded-lg bg-[#132620] px-4 py-2 text-xs font-bold text-[#FDFCF9] hover:bg-[#1D3B32]"
                  >
                    Sign In to Get Your Invite Link
                  </motion.button>
                )}
              </div>

              {isSignedIn && referralCode && (
                <p className="mt-2.5 truncate rounded-md bg-[#F3EFE6] px-3 py-1.5 font-mono-code text-[11px] text-[#36443F]">
                  {personalInviteUrl}
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[#5A6560]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1C5D4A]" />
              <span>Secured by Paystack Ghana · Credits apply immediately after MoMo approval</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
