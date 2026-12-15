import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, MapPin, Check, Search } from 'lucide-react';
import { getDistrictsForRegion } from '../data/ghanaDistricts';

/**
 * Searchable Select-or-Type combobox for all 261 Ghana MMDAs grouped by Region.
 * Teachers can pick an official Metropolitan / Municipal / District Directorate in 1 tap
 * OR type any custom/private/newly created district name freely.
 */
export default function DistrictCombobox({
  region,
  value,
  onChange,
  placeholder = 'Select or type your Metro / Municipal / District...',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const wrapperRef = useRef(null);

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const regionDistricts = useMemo(() => getDistrictsForRegion(region), [region]);

  const filtered = useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    if (!q) return regionDistricts;
    // If query already matches a full selection exactly (with optional Education Directorate suffix), show full list so user can switch easily
    const stripped = q.replace(/\s*education directorate$/i, '').trim();
    const isExactSelected = regionDistricts.some((d) => d.toLowerCase() === stripped);
    if (isExactSelected) return regionDistricts;
    return regionDistricts.filter((d) => d.toLowerCase().includes(q));
  }, [regionDistricts, query]);

  const handleSelect = (districtName) => {
    const formatted = `${districtName} Education Directorate`;
    setQuery(formatted);
    onChange(formatted);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative mt-1">
      <div className="relative flex items-center">
        <MapPin className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="lp-input w-full pr-9 pl-8 text-sm"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle district list"
          className="absolute right-2 rounded-md p-1 text-[var(--lp-muted)] hover:text-[var(--lp-text)]"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && (
        <div className="absolute z-40 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-1.5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-[var(--lp-border)] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
            <span className="inline-flex items-center gap-1">
              <Search className="h-3 w-3" />
              {region} ({regionDistricts.length} MMDAs)
            </span>
            <span>Pick or type any</span>
          </div>

          {filtered.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[var(--lp-muted)]">
              No official {region} district matches &ldquo;{query}&rdquo;.
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mt-1.5 block font-bold text-emerald-700 underline dark:text-emerald-400"
              >
                Use &ldquo;{query}&rdquo; as custom district
              </button>
            </div>
          ) : (
            <ul className="mt-1 space-y-0.5">
              {filtered.map((district) => {
                const full = `${district} Education Directorate`;
                const isSelected =
                  (value || '').toLowerCase() === full.toLowerCase() ||
                  (value || '').toLowerCase() === district.toLowerCase();
                return (
                  <li key={district}>
                    <button
                      type="button"
                      onClick={() => handleSelect(district)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                        isSelected
                          ? 'bg-emerald-500/15 font-bold text-emerald-800 dark:text-emerald-300'
                          : 'text-[var(--lp-text)] hover:bg-[var(--lp-subtle)]'
                      }`}
                    >
                      <span>{district}</span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
