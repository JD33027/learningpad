import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save } from 'lucide-react';
import { EDUCATION_LEVELS } from '../data/ghanaCurriculum';

export default function TeacherProfileModal({ isOpen, onClose, profile, onSave }) {
  const [form, setForm] = useState(profile);

  useEffect(() => {
    setForm(profile);
  }, [profile, isOpen]);

  const selectedLevel =
    EDUCATION_LEVELS.find((l) => l.key === form.defaultLevel) || EDUCATION_LEVELS[2];

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#132620]/60 p-3 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-2xl border border-[#D9D3C5] bg-[#FDFCF9] p-6 shadow-2xl"
          >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close school profile"
          className="absolute top-4 right-4 rounded-lg border border-[#E5E0D5] p-1.5 text-[#5A6560] hover:text-[#132620]"
        >
          <X className="h-4 w-4" />
        </button>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C5D4A]">
            Stationery Header
          </p>
          <h2 className="lp-serif mt-0.5 text-3xl text-[#132620]">
            School &amp; Teacher Details
          </h2>
          <p className="mt-1 text-xs text-[#5A6560]">
            Saved once — automatically prints at the top of every Lesson Plan, Scheme &amp; Exam.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#2F3E38]">School Name</label>
            <input
              type="text"
              required
              value={form.schoolName}
              onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
              placeholder="e.g. St. Peter's Municipal Basic School"
              className="mt-1 w-full rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2.5 text-sm text-[#132620] focus:border-[#132620] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#2F3E38]">Teacher Full Name</label>
              <input
                type="text"
                required
                value={form.teacherName}
                onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                placeholder="e.g. Mr. Kwame Boateng"
                className="mt-1 w-full rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2.5 text-sm text-[#132620] focus:border-[#132620] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2F3E38]">
                Education District / Municipal
              </label>
              <input
                type="text"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder="e.g. Kumasi Metro Directorate"
                className="mt-1 w-full rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2.5 text-sm text-[#132620] focus:border-[#132620] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#2F3E38]">Default Level</label>
              <select
                value={form.defaultLevel}
                onChange={(e) => {
                  const lvl = EDUCATION_LEVELS.find((l) => l.key === e.target.value);
                  setForm({
                    ...form,
                    defaultLevel: e.target.value,
                    defaultClass: lvl ? lvl.classes[0] : form.defaultClass,
                  });
                }}
                className="mt-1 w-full rounded-lg border border-[#D4CEC0] bg-white px-3 py-2.5 text-sm text-[#132620]"
              >
                {EDUCATION_LEVELS.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2F3E38]">Default Class</label>
              <select
                value={form.defaultClass}
                onChange={(e) => setForm({ ...form, defaultClass: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#D4CEC0] bg-white px-3 py-2.5 text-sm text-[#132620]"
              >
                {selectedLevel.classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#2F3E38]">Typical Class Size</label>
              <input
                type="number"
                min="5"
                max="150"
                value={form.classSize}
                onChange={(e) => setForm({ ...form, classSize: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2.5 text-sm text-[#132620]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2F3E38]">
                Email (for MoMo receipts)
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="teacher@school.edu.gh"
                className="mt-1 w-full rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2.5 text-sm text-[#132620]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EAE5DA] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4CEC0] px-4 py-2 text-xs font-semibold text-[#5A6560] hover:bg-[#F4F0E4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#132620] px-5 py-2 text-xs font-bold text-[#FDFCF9] transition hover:bg-[#1D3B32]"
            >
              <Save className="h-3.5 w-3.5 text-[#E5B869]" />
              <span>Save Stationery Header</span>
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
