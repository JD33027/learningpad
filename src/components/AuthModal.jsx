import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mail, CheckCircle2, Cloud, LogOut, School, Loader2, Shield, Copy } from 'lucide-react';
import {
  signInWithGoogle,
  signInWithMagicLink,
  signOutTeacher,
} from '../lib/teacherSync';

export default function AuthModal({
  isOpen,
  onClose,
  user,
  profile,
  credits,
  referralCode,
  referralCount = 0,
  isAdmin,
  onOpenAdmin,
  onOpenProfile,
  onOpenPricing,
  onSignedOut,
}) {
  const [email, setEmail] = useState(profile?.email || '');
  const [sendingLink, setSendingLink] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [linkSentTo, setLinkSentTo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedRef, setCopiedRef] = useState(false);

  const handleGoogle = async () => {
    setErrorMsg('');
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMsg(
          error.message.includes('provider is not enabled')
            ? 'Google Sign-In is almost ready — use your Email Sign-In Link below right now!'
            : error.message
        );
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg('Unable to start Google Sign-In right now. Please try the email link below.');
      setGoogleLoading(false);
    }
  };

  const handleMagicLink = async (e) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean) return;

    setErrorMsg('');
    setSendingLink(true);
    try {
      const { error } = await signInWithMagicLink(clean);
      if (error) {
        setErrorMsg(error.message);
      } else {
        setLinkSentTo(clean);
      }
    } catch {
      setErrorMsg('Could not send your sign-in link. Please check your internet connection.');
    } finally {
      setSendingLink(false);
    }
  };

  const handleSignOut = async () => {
    await signOutTeacher();
    onSignedOut?.();
    onClose();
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-3"
        >
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-5 text-[var(--lp-text)] shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-500/40 sm:hidden" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in"
              className="absolute top-4 right-4 rounded-lg border border-[var(--lp-border)] p-1.5 text-[var(--lp-muted)] hover:text-[var(--lp-text)]"
            >
              <X className="h-4 w-4" />
            </button>

            {user ? (
              <div className="space-y-4">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Cloud Desk Active</span>
                  </p>
                  <h2 className="lp-serif mt-0.5 text-3xl text-[var(--lp-text)]">
                    {profile.teacherName || 'Teacher Account'}
                  </h2>
                  <p className="text-xs text-[var(--lp-muted)]">{user.email}</p>
                </div>

                <div className="space-y-2 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--lp-muted)]">School Header</span>
                    <span className="font-bold text-[var(--lp-text)]">{profile.schoolName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--lp-muted)]">Available Credits</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {credits} {credits === 1 ? 'Credit' : 'Credits'}
                    </span>
                  </div>
                  {referralCode && (
                    <div className="border-t border-[var(--lp-border)] pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--lp-muted)]">
                          Invite Link (+5 credits each · {referralCount} joined)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(
                              `${window.location.origin}/?ref=${referralCode}`
                            );
                            setCopiedRef(true);
                            setTimeout(() => setCopiedRef(false), 2000);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedRef ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <p className="mt-1 truncate font-mono-code text-[10px] text-[var(--lp-muted)]">
                        {`${window.location.origin}/?ref=${referralCode}`}
                      </p>
                    </div>
                  )}
                  <p className="border-t border-[var(--lp-border)] pt-2 text-[11px] text-[var(--lp-muted)]">
                    Your Lesson Plans, Schemes, Exams, and MoMo credits sync automatically across your phone and any printing-cafe PC.
                  </p>
                </div>

                {isAdmin && (
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin?.();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 py-2.5 text-xs font-bold text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>Open Founder Admin Console (/admin)</span>
                  </motion.button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProfile();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-2.5 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
                  >
                    <School className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Full Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPricing();
                    }}
                    className="rounded-lg bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    Top Up Credits
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--lp-border)] py-2 text-xs font-semibold text-[var(--lp-muted)] transition hover:border-red-500/50 hover:text-red-500"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
                    Teacher Account
                  </p>
                  <h2 className="lp-serif mt-0.5 text-3xl text-[var(--lp-text)]">
                    Save &amp; Sync Your Notes
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--lp-muted)]">
                    Draft on your phone Sunday night, then open and print your exact Microsoft Word (.docx) files from any school or cafe computer Monday morning.
                  </p>
                </div>

                {linkSentTo ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center"
                  >
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                    <p className="mt-2 text-sm font-bold text-[var(--lp-text)]">Check Your Email Inbox</p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--lp-muted)]">
                      We sent a one-tap sign-in link to <strong className="text-[var(--lp-text)]">{linkSentTo}</strong>. Open the email and tap the button to sign straight into your LearningPad desk — no password required.
                    </p>
                    <button
                      type="button"
                      onClick={() => setLinkSentTo('')}
                      className="mt-3 text-xs font-semibold text-emerald-700 underline dark:text-emerald-400"
                    >
                      Use a different email address
                    </button>
                  </motion.div>
                ) : (
                  <>
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                      onClick={handleGoogle}
                      disabled={googleLoading}
                      className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-4 py-3 text-sm font-bold text-[var(--lp-text)] shadow-xs transition hover:border-emerald-600 disabled:opacity-60"
                    >
                      {googleLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                          />
                        </svg>
                      )}
                      <span>{googleLoading ? 'Opening Google...' : 'Continue with Google'}</span>
                    </motion.button>

                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-[var(--lp-border)]" />
                      <span className="mx-3 shrink-0 text-[11px] font-medium text-[var(--lp-muted)]">
                        or email link — no password needed
                      </span>
                      <div className="flex-grow border-t border-[var(--lp-border)]" />
                    </div>

                    <form onSubmit={handleMagicLink} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[var(--lp-muted)]">
                          Your Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. akua.mensah@gmail.com"
                          className="lp-input mt-1"
                        />
                      </div>

                      {errorMsg && (
                        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
                          {errorMsg}
                        </p>
                      )}

                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={sendingLink}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                      >
                        {sendingLink ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                            <span>Sending Link...</span>
                          </>
                        ) : (
                          <>
                            <Mail className="h-4 w-4 text-amber-300" />
                            <span>Send Sign-In Link to Email</span>
                          </>
                        )}
                      </motion.button>
                    </form>

                    <p className="text-center text-[11px] text-[var(--lp-muted)]">
                      Free to join · Includes 2 free trial credits &amp; cloud library backup.
                    </p>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
