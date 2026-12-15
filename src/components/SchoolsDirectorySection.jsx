import React, { useState, useMemo } from 'react';
import { Building2, MapPin, Users, ArrowRight, Globe2, ShieldCheck, ChevronDown } from 'lucide-react';
import { GHANA_REGIONS } from '../data/ghanaDistricts';

export default function SchoolsDirectorySection({
  directory = { schools: [], regionsCount: 0, districtsCount: 0, teachersCount: 0 },
  onOpenProfile,
}) {
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const schools = directory?.schools || [];

  const activeRegions = useMemo(() => {
    const set = new Set(schools.map((s) => s.region).filter(Boolean));
    return GHANA_REGIONS.filter((r) => set.has(r));
  }, [schools]);

  const visibleSchools = useMemo(() => {
    if (regionFilter === 'ALL') return schools;
    return schools.filter((s) => s.region === regionFilter);
  }, [schools, regionFilter]);

  return (
    <section className="no-print lp-panel mt-6 overflow-hidden rounded-2xl p-4 sm:rounded-3xl sm:p-7">
      {/* Compact 1-line Mobile Expander Bar (keeps phone homepage clean & native!) */}
      <button
        type="button"
        onClick={() => setMobileExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left md:hidden"
      >
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            <Globe2 className="h-3.5 w-3.5" />
            <span>Ghana Schools Network · {schools.length} Listed</span>
          </span>
          <p className="mt-0.5 text-[11px] text-[var(--lp-muted)]">
            {directory.regionsCount || 0}/16 Regions · {directory.districtsCount || 0}/261 MMDAs
          </p>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--lp-muted)] transition-transform ${
            mobileExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div className={`${mobileExpanded ? 'mt-4 block' : 'hidden'} md:block`}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--lp-border)] pb-5">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <Globe2 className="h-3.5 w-3.5" />
            Ghana Schools Network · 16 Regions · 261 MMDAs
          </span>
          <h2 className="lp-display mt-2 text-2xl text-[var(--lp-text)] sm:text-3xl">
            Schools &amp; Education Directorates on LearningPad
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--lp-muted)] sm:text-sm">
            Opt-in schools using LearningPad for GES &amp; NaCCA weekly plans, schemes, and exams. Connect with colleagues at your school using a 6-character Staffroom Code to share one official School Crest and letterhead.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-600"
        >
          <Building2 className="h-3.5 w-3.5 text-amber-300" />
          <span>Add Your School</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Network Stats Strip */}
      <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3 sm:p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
            Schools Listed
          </p>
          <p className="lp-display mt-0.5 text-xl text-[var(--lp-text)] sm:text-2xl">
            {schools.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3 sm:p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
            Active Districts
          </p>
          <p className="lp-display mt-0.5 text-xl text-emerald-700 dark:text-emerald-400 sm:text-2xl">
            {directory.districtsCount || 0}
            <span className="ml-1 text-xs font-normal text-[var(--lp-muted)]">/ 261</span>
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-3 sm:p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
            Active Regions
          </p>
          <p className="lp-display mt-0.5 text-xl text-amber-600 dark:text-amber-400 sm:text-2xl">
            {directory.regionsCount || 0}
            <span className="ml-1 text-xs font-normal text-[var(--lp-muted)]">/ 16</span>
          </p>
        </div>
      </div>

      {/* Region Filter Chips (when schools exist across regions) */}
      {activeRegions.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setRegionFilter('ALL')}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              regionFilter === 'ALL'
                ? 'border-emerald-600 bg-emerald-700 text-white'
                : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
            }`}
          >
            All Regions ({schools.length})
          </button>
          {activeRegions.map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => setRegionFilter(reg)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                regionFilter === reg
                  ? 'border-emerald-600 bg-emerald-700 text-white'
                  : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
              }`}
            >
              {reg}
            </button>
          ))}
        </div>
      )}

      {/* Schools Grid or First-School Invitation */}
      {visibleSchools.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSchools.map((s, idx) => (
            <div
              key={`${s.schoolName}-${s.district}-${idx}`}
              className="flex min-w-0 items-start gap-3 overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-bg)] p-3.5 transition hover:border-emerald-600/50"
            >
              {s.schoolCrestUrl ? (
                <img
                  src={s.schoolCrestUrl}
                  alt={s.schoolName}
                  className="h-11 w-11 shrink-0 rounded-xl border border-[var(--lp-border)] bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                  <Building2 className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-bold leading-snug text-[var(--lp-text)] sm:text-sm">
                  {s.schoolName}
                </p>
                <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[var(--lp-muted)]">
                  <MapPin className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">
                    {s.district.replace(/\s*Education Directorate$/i, '')} · {s.region}
                  </span>
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    <Users className="h-2.5 w-2.5" />
                    {s.teacherCount} {s.teacherCount === 1 ? 'Educator' : 'Educators'}
                  </span>
                  {(s.levels || []).slice(0, 2).map((lv) => (
                    <span
                      key={lv}
                      className="rounded-md border border-[var(--lp-border)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--lp-muted)]"
                    >
                      {lv}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--lp-border)] bg-[var(--lp-subtle)] p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-xs font-bold text-[var(--lp-text)]">
                Put your school on the Ghana LearningPad Map
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--lp-muted)]">
                Save your real School Name, Region &amp; District in your Profile (with public listing enabled) — only your school name, crest &amp; district appear here, never your personal email or phone.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3 py-1.5 text-xs font-bold text-[var(--lp-text)] hover:border-emerald-600"
          >
            Set Up School Profile
          </button>
        </div>
      )}
      </div>
    </section>
  );
}
