import React from 'react';
import { ArrowLeft } from 'lucide-react';

export default function LegalPage({ type = 'privacy', onBack, onSwitch }) {
  const isPrivacy = type === 'privacy';

  return (
    <div className="lp-desk-surface min-h-screen text-[#132620]">
      <header className="border-b border-[#DDD7C9] bg-[#FDFCF9]/95">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3 py-1.5 text-xs font-semibold text-[#132620] hover:bg-[#F4F0E4]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to LearningPad</span>
          </button>

          <div className="flex items-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onSwitch('privacy')}
              className={
                isPrivacy
                  ? 'text-[#132620] underline underline-offset-4'
                  : 'text-[#5A6560] hover:text-[#132620]'
              }
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onSwitch('terms')}
              className={
                !isPrivacy
                  ? 'text-[#132620] underline underline-offset-4'
                  : 'text-[#5A6560] hover:text-[#132620]'
              }
            >
              Terms of Service
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <article className="lp-paper rounded-xl p-6 sm:p-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1C5D4A]">
            LearningPad GH · Official Legal Notice
          </p>
          <h1 className="lp-serif mt-1 text-3xl text-[#132620] sm:text-4xl">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
          </h1>
          <p className="mt-1 text-xs text-[#5A6560]">
            Effective Date: December 2026 · Website: https://learningpad.vercel.app
          </p>

          {isPrivacy ? (
            <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#2F3E38]">
              <section>
                <h2 className="text-base font-bold text-[#132620]">1. Who We Are</h2>
                <p className="mt-1">
                  LearningPad GH (&quot;LearningPad&quot;, &quot;we&quot;, &quot;our&quot;) is an educator productivity web application built to help teachers in Ghana prepare GES and NaCCA aligned Weekly Lesson Plans, SHS Learning Planners, Termly Schemes of Learning, and Examination Papers.
                </p>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">2. Information We Collect</h2>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  <li>
                    <strong>Account Information:</strong> When you sign in using Google Sign-In or an Email Magic Link, we receive your name and email address strictly to authenticate your account and sync your saved documents.
                  </li>
                  <li>
                    <strong>School Stationery Profile:</strong> School name, teacher name, district, default class, and class size that you voluntarily enter so they automatically appear on your printed Word (`.docx`) and PDF documents.
                  </li>
                  <li>
                    <strong>Saved Teaching Documents:</strong> Lesson plans, schemes of learning, and exams you draft and save inside your private LearningPad Library.
                  </li>
                  <li>
                    <strong>Payment Records:</strong> Mobile Money (MTN MoMo, Telecel Cash, AT Money) and card payments are processed securely by Paystack Ghana. We never see or store your MoMo PIN or full card numbers — we only store your transaction reference and credit balance.
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">3. How We Use Your Information</h2>
                <p className="mt-1">
                  We use your data strictly to generate your requested teaching documents, sync your saved notes across your phone and printing-cafe computers, manage your credit balance and referral rewards, and provide support. We <strong>never</strong> sell, rent, or trade teacher personal data to third-party advertisers.
                </p>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">4. Data Storage &amp; Security</h2>
                <p className="mt-1">
                  Your account data and saved library are stored securely on Supabase (PostgreSQL) protected by Row-Level Security so only you can access or edit your saved documents.
                </p>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">5. Your Rights &amp; Data Deletion</h2>
                <p className="mt-1">
                  You may delete any saved document inside your Library at any time. To request full deletion of your LearningPad account and associated records, email{' '}
                  <a href="mailto:jdee33027@gmail.com" className="font-semibold text-[#1C5D4A] underline">
                    jdee33027@gmail.com
                  </a>{' '}
                  and we will process your request promptly.
                </p>
              </section>
            </div>
          ) : (
            <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#2F3E38]">
              <section>
                <h2 className="text-base font-bold text-[#132620]">1. Acceptance of Terms</h2>
                <p className="mt-1">
                  By accessing or using LearningPad GH (https://learningpad.vercel.app), you agree to these Terms of Service.
                </p>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">2. Educator Responsibility &amp; Review</h2>
                <p className="mt-1">
                  LearningPad GH is a drafting assistant designed to save teachers hours of formatting and preparation time. Teachers retain full professional responsibility to review, edit, and verify every Lesson Plan, Scheme of Learning, Examination Paper, and Marking Scheme before classroom instruction or submission for Headteacher / SISO / HOD vetting.
                </p>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">3. Ownership of Generated Documents</h2>
                <p className="mt-1">
                  You own full rights to edit, print, distribute to your learners, and submit all documents you generate and download from LearningPad GH for your teaching duties.
                </p>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">4. Credits, Mobile Money Payments &amp; Refunds</h2>
                <p className="mt-1">
                  New accounts receive complimentary trial credits. Additional credits and Term / School Staff Packs are billed in Ghana Cedis (GHS) via Paystack Ghana. Purchased credits never expire on starter packs and apply immediately upon MoMo confirmation. If a technical error deducts a credit without producing a document, contact us for an immediate credit restoration.
                </p>
              </section>

              <section>
                <h2 className="text-base font-bold text-[#132620]">5. Acceptable Use &amp; Contact</h2>
                <p className="mt-1">
                  You agree not to abuse, automate scraping against, or attempt to bypass credit controls on the platform. For school onboarding or support inquiries, contact{' '}
                  <a href="mailto:jdee33027@gmail.com" className="font-semibold text-[#1C5D4A] underline">
                    jdee33027@gmail.com
                  </a>
                  .
                </p>
              </section>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
