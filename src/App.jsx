import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  CalendarRange,
  ClipboardCheck,
  FolderOpen,
  School,
  Download,
  Trash2,
  Eye,
  CheckCircle2,
  Loader2,
  FileText,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  CornerDownLeft,
  SlidersHorizontal,
  User,
  Cloud,
  ShieldCheck,
  PenLine,
  Smartphone,
  Sun,
  Moon,
  UserCog,
  Store,
  HelpCircle,
} from 'lucide-react';
import {
  EDUCATION_LEVELS,
  SUBJECTS_BY_LEVEL,
  NACCA_STRAND_PRESETS,
  CORE_COMPETENCIES,
  getMergedSubjectsForLevel,
  getMergedPresetsForSubject,
} from './data/ghanaCurriculum';
import {
  generateDocument,
  parseTeacherPrompt,
  buildSampleDocument,
  DOK_PROFILES,
} from './lib/generatorEngine';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import {
  captureReferralCodeFromUrl,
  loadTeacherCloudState,
  saveTeacherProfileCloud,
  syncTeacherCreditsCloud,
  saveDocumentCloud,
  updateDocumentCloud,
  deleteDocumentCloud,
  recordMoMoTransactionCloud,
  signOutTeacher,
  fetchCommunityCurriculum,
  submitCommunityCurriculumItem,
  fetchPublicSchoolsDirectory,
  joinOrCreateSchoolStaffroom,
  fetchSchoolColleagues,
} from './lib/teacherSync';
import LivePaperBlueprint from './components/LivePaperBlueprint';
import SchoolsDirectorySection from './components/SchoolsDirectorySection';
import MarketShowcaseStrip from './components/MarketShowcaseStrip';
import {
  LessonCustomizerWizard,
  ExamCustomizerWizard,
} from './components/StudioCustomizerWizard';
import {
  fetchMarketplaceListings,
  fetchSingleMarketplaceListing,
  peekPendingPaymentRecovery,
  clearPendingPaymentRecovery,
  verifyPaystackPaymentServer,
} from './lib/marketplaceSync';
import {
  fetchStaffroomDashboard,
  shareOrSubmitDocToStaffroom,
  consumeSchoolPoolCredit,
} from './lib/staffroomSync';

// Code-split heavy views & modals for fast 3G/4G Ghana mobile loading
const DocumentPreview = lazy(() => import('./components/DocumentPreview'));
const PricingModal = lazy(() => import('./components/PricingModal'));
const TeacherProfileModal = lazy(() => import('./components/TeacherProfileModal'));
const TeacherProfilePage = lazy(() => import('./components/TeacherProfilePage'));
const MarketplacePage = lazy(() => import('./components/MarketplacePage'));
const AuthModal = lazy(() => import('./components/AuthModal'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const LegalPage = lazy(() => import('./components/LegalPage'));
const AboutGuidesPage = lazy(() => import('./components/AboutGuidesPage'));

function SectionLoadingSkeleton() {
  return (
    <div className="lp-panel animate-pulse space-y-4 rounded-2xl p-6">
      <div className="h-6 w-48 rounded-lg bg-[var(--lp-subtle)]" />
      <div className="h-4 w-72 rounded bg-[var(--lp-subtle)]" />
      <div className="grid gap-3 pt-2 sm:grid-cols-2">
        <div className="h-24 rounded-xl bg-[var(--lp-subtle)]" />
        <div className="h-24 rounded-xl bg-[var(--lp-subtle)]" />
      </div>
    </div>
  );
}

const STORAGE_KEYS = {
  profile: 'learningpad_gh_profile_v1',
  credits: 'learningpad_gh_credits_v1',
  paid: 'learningpad_gh_paid_v1',
  library: 'learningpad_gh_library_v1',
  theme: 'learningpad_gh_theme_v1',
};

const DEFAULT_PROFILE = {
  title: '',
  schoolName: 'Accra Model Municipal Basic & JHS',
  schoolCrestUrl: '',
  teacherName: 'Class Teacher',
  staffId: '',
  phone: '',
  region: 'Greater Accra',
  district: 'Accra Metro Education Directorate',
  circuit: '',
  headteacherName: '',
  defaultLevel: 'jhs',
  defaultClass: 'Basic 7 (JHS 1)',
  defaultSubject: 'Integrated Science',
  classSize: '42',
  academicYear: '2026 / 2027',
  currentTerm: 'Term 1',
  showSchoolPublicly: true,
  schoolCode: '',
  teachingSubjects: [],
  customSubjects: [],
  paystackSubaccountCode: '',
  payoutChannel: '',
  payoutBankCode: '',
  payoutAccountNumber: '',
  payoutAccountName: '',
  isVerifiedSeller: false,
  email: '',
};

function nextFridayDate() {
  const d = new Date();
  const diff = (5 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('lesson'); // 'lesson' | 'scheme' | 'exam' | 'library'
  const [profile, setProfile] = useState(() => loadJson(STORAGE_KEYS.profile, DEFAULT_PROFILE));
  const [credits, setCredits] = useState(() => {
    const stored = loadJson(STORAGE_KEYS.credits, null);
    return typeof stored === 'number' ? stored : 2;
  });
  const [hasPaid, setHasPaid] = useState(() => Boolean(loadJson(STORAGE_KEYS.paid, false)));
  const [library, setLibrary] = useState(() => loadJson(STORAGE_KEYS.library, []));

  const [pricingOpen, setPricingOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [referralCount, setReferralCount] = useState(0);
  const [myTransactions, setMyTransactions] = useState([]);
  const [communityCurriculum, setCommunityCurriculum] = useState([]);
  const [featuredListings, setFeaturedListings] = useState([]);
  const [pendingPreviewListing, setPendingPreviewListing] = useState(null);
  const [autoOpenSellModal, setAutoOpenSellModal] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [schoolsDirectory, setSchoolsDirectory] = useState({
    schools: [],
    regionsCount: 0,
    districtsCount: 0,
    teachersCount: 0,
  });
  const [schoolColleagues, setSchoolColleagues] = useState([]);
  const [schoolPoolCredits, setSchoolPoolCredits] = useState(0);
  const [pendingRefBanner, setPendingRefBanner] = useState('');
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      /* ignore */
    }
    return 'light';
  });
  const [isAdminRoute, setIsAdminRoute] = useState(() =>
    window.location.pathname.startsWith('/admin')
  );
  const [legalRoute, setLegalRoute] = useState(() => {
    const p = window.location.pathname;
    if (p.startsWith('/privacy')) return 'privacy';
    if (p.startsWith('/terms')) return 'terms';
    return '';
  });
  const [infoRoute, setInfoRoute] = useState(() => {
    const p = window.location.pathname;
    if (p.startsWith('/guides')) return 'guides';
    if (p.startsWith('/faq')) return 'faq';
    if (p.startsWith('/about')) return 'about';
    return '';
  });

  // Custom subject toggle states for Lesson Plan, Scheme, and Exam
  const [customLessonSubjectMode, setCustomLessonSubjectMode] = useState(false);
  const [customSchemeSubjectMode, setCustomSchemeSubjectMode] = useState(false);
  const [customExamSubjectMode, setCustomExamSubjectMode] = useState(false);

  const [quickPrompt, setQuickPrompt] = useState('');
  const [showLessonDetails, setShowLessonDetails] = useState(false);
  const [showExamDetails, setShowExamDetails] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeDoc, setActiveDoc] = useState(null);
  const [pendingSellDoc, setPendingSellDoc] = useState(null);
  const [toast, setToast] = useState('');

  // Lesson Plan Form State (supports all 4 official GES/NaCCA structures + optional custom overrides)
  const [lessonForm, setLessonForm] = useState(() => ({
    levelKey: profile.defaultLevel || 'jhs',
    className: profile.defaultClass || 'Basic 7 (JHS 1)',
    subject: 'Integrated Science',
    strand: 'Diversity of Matter',
    subStrand: 'Materials, Elements, Compounds & Mixtures',
    codeSuffix: '1.1.1',
    topic: 'Separation of Mixtures (Filtration, Distillation & Evaporation)',
    term: (profile.defaultLevel || 'jhs') === 'shs' ? 'Semester 1' : 'Term 1',
    weekNumber: 'Week 3',
    weekEnding: nextFridayDate(),
    daysPerWeek: 5,
    duration: '60 mins',
    shsTemplate: 'daily', // 'daily' (Mon-Fri 80/60m) | 'focal_area' (NaCCA T-TEL 120m + STP Rubric)
    focalAreasCount: 2,
    focalDuration: 120,
    customFocalAreas: '',
    lessonDurations: [80, 80, 60, 60, 60],
    competencies: [CORE_COMPETENCIES[0], CORE_COMPETENCIES[1], CORE_COMPETENCIES[3]],
    tlrs: '',
    customContentStandard: '',
    customLearningOutcome: '',
    customIndicator: '',
    customEssentialQuestion: '',
    customKeywords: '',
    pedagogicalStrategies: [],
    differentiationFocus: '',
    kgTheme: '',
    kgSubTheme: '',
    fourRsFocus: '',
    learningCentres: [],
  }));

  // Scheme of Learning Form State
  const [schemeForm, setSchemeForm] = useState(() => ({
    levelKey: profile.defaultLevel || 'jhs',
    className: profile.defaultClass || 'Basic 7 (JHS 1)',
    subject: 'Mathematics',
    term: 'Term 1',
    academicYear: '2026 / 2027',
    termStartDate: nextFridayDate(),
    weeksCount: 12,
  }));

  // Exam Paper Form State (with Official NaCCA DoK 1–4 Cognitive Profile & Blueprint)
  const [examForm, setExamForm] = useState(() => ({
    levelKey: profile.defaultLevel || 'jhs',
    className: profile.defaultClass || 'Basic 7 (JHS 1)',
    subject: 'Integrated Science',
    term: 'End of Term 1 Examination',
    academicYear: profile.academicYear || '2026 / 2027',
    topics:
      'Living and Non-Living Things, Separation of Mixtures, Crop Production, Simple Electric Circuits',
    mcqCount: 10,
    theoryCount: 4,
    dokProfile: 'balanced',
    includeTos: true,
    customInstructions: '',
    duration: '1 Hour 45 Minutes',
  }));

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.credits, JSON.stringify(credits));
  }, [credits]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.paid, JSON.stringify(hasPaid));
  }, [hasPaid]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(library));
  }, [library]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Capture ?ref=CODE on initial landing & listen for browser back/forward on /admin
  useEffect(() => {
    const ref = captureReferralCodeFromUrl();
    if (ref) setPendingRefBanner(ref);

    const onPop = () => {
      const p = window.location.pathname;
      setIsAdminRoute(p.startsWith('/admin'));
      setLegalRoute(p.startsWith('/privacy') ? 'privacy' : p.startsWith('/terms') ? 'terms' : '');
      setInfoRoute(
        p.startsWith('/guides')
          ? 'guides'
          : p.startsWith('/faq')
            ? 'faq'
            : p.startsWith('/about')
              ? 'about'
              : ''
      );
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Listen for Supabase Teacher Sign-In (Google OAuth or Email Magic Link) & Sync Cloud Desk
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let mounted = true;
    const syncForUser = async (sessionUser) => {
      if (!mounted) return;
      setUser(sessionUser || null);
      if (!sessionUser) {
        setIsAdmin(false);
        setReferralCode('');
        setReferralCount(0);
        return;
      }

      setSyncingCloud(true);
      try {
        const cloud = await loadTeacherCloudState(sessionUser, {
          profile,
          credits,
          hasPaid,
        });
        if (mounted && cloud) {
          setProfile(cloud.profile);
          setCredits(cloud.credits);
          setHasPaid(cloud.hasPaid);
          setReferralCode(cloud.referralCode || '');
          setReferralCount(cloud.referralCount || 0);
          setIsAdmin(Boolean(cloud.isAdmin));
          setMyTransactions(cloud.transactions || []);
          if (cloud.profile?.schoolCode) {
            fetchStaffroomDashboard().then((dash) => {
              if (mounted && dash?.staffroom) {
                setSchoolPoolCredits(Number(dash.staffroom.sharedCreditsBalance || 0));
                if (dash.staffroom.isSchoolPackActive) setHasPaid(true);
              }
            });
          } else {
            setSchoolPoolCredits(0);
          }
          if (cloud.referralClaimedBonus > 0) {
            setPendingRefBanner('');
            showToast(
              `Welcome! +${cloud.referralClaimedBonus} referral bonus credits added from your colleague's invite.`
            );
          } else {
            setPendingRefBanner('');
          }
          if (cloud.library?.length) {
            setLibrary((prev) => {
              const cloudIds = new Set(cloud.library.map((d) => d.id));
              const localOnly = prev.filter((d) => !d.cloudId && !cloudIds.has(d.id));
              return [...cloud.library, ...localOnly].slice(0, 40);
            });
          }
        }
      } finally {
        if (mounted) setSyncingCloud(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      syncForUser(data?.session?.user || null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncForUser(session?.user || null);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Load shared conflict-free curriculum pool, public Schools Directory & featured Market items on mount
  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCommunityCurriculum(),
      fetchPublicSchoolsDirectory(),
      fetchMarketplaceListings(),
    ]).then(([curriculum, directory, listings]) => {
      if (!active) return;
      setCommunityCurriculum(curriculum || []);
      setSchoolsDirectory(directory);
      setFeaturedListings(listings || []);
    });

    // Handle ?listing=<uuid> direct share links & ?tab= PWA shortcuts
    try {
      const params = new URLSearchParams(window.location.search);
      const listingParam = (params.get('listing') || '').trim();
      const tabParam = (params.get('tab') || '').trim();
      if (listingParam) {
        params.delete('listing');
        const nextSearch = params.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
        );
        fetchSingleMarketplaceListing(listingParam).then((found) => {
          if (!active || !found) return;
          setPendingPreviewListing(found);
          setActiveTab('market');
        });
      } else if (['lesson', 'scheme', 'exam', 'market', 'library', 'profile'].includes(tabParam)) {
        setActiveTab(tabParam);
      }
    } catch {
      /* ignore */
    }

    // Native PWA Install Prompt listener
    const handleInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);

    return () => {
      active = false;
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
    };
  }, []);

  // Zero-Lost-Payment Recovery: auto-verify Paystack MoMo payments if browser reloaded mid-PIN approval
  useEffect(() => {
    if (!user) return undefined;
    let active = true;

    const params = new URLSearchParams(window.location.search);
    const urlRef = (params.get('reference') || params.get('trxref') || '').trim();
    const pending = peekPendingPaymentRecovery();
    const refToVerify = urlRef || pending?.reference || '';

    if (!refToVerify) return undefined;

    if (urlRef) {
      params.delete('reference');
      params.delete('trxref');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );
    }

    const mode = pending?.mode || (refToVerify.startsWith('LPMKT_') ? 'marketplace' : 'credits');
    verifyPaystackPaymentServer({
      reference: refToVerify,
      mode,
      planId: pending?.planId || '',
      listingId: pending?.listingId || '',
    })
      .then(async (res) => {
        if (!active || !res?.verified) return;
        clearPendingPaymentRecovery();
        const refreshed = await loadTeacherCloudState(user, { profile, credits, hasPaid });
        if (refreshed) {
          setCredits(refreshed.credits);
          setHasPaid(refreshed.hasPaid);
          setMyTransactions(refreshed.transactions || []);
          if (refreshed.library?.length) setLibrary(refreshed.library);
        }
        if (mode === 'marketplace') {
          setActiveTab('market');
          showToast('MoMo payment confirmed! Your purchased resource is unlocked.');
        } else {
          showToast('MoMo payment confirmed! Credits have been synced to your account.');
        }
      })
      .catch(() => {
        if (urlRef) clearPendingPaymentRecovery();
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  // Load connected School Staffroom colleagues whenever user or schoolCode updates
  useEffect(() => {
    let active = true;
    if (!user || !profile.schoolCode) {
      setSchoolColleagues([]);
      return undefined;
    }
    fetchSchoolColleagues().then((list) => {
      if (active) setSchoolColleagues(list || []);
    });
    return () => {
      active = false;
    };
  }, [user?.id, profile.schoolCode]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const currentLessonLevel = useMemo(
    () => EDUCATION_LEVELS.find((l) => l.key === lessonForm.levelKey) || EDUCATION_LEVELS[2],
    [lessonForm.levelKey]
  );

  const currentSchemeLevel = useMemo(
    () => EDUCATION_LEVELS.find((l) => l.key === schemeForm.levelKey) || EDUCATION_LEVELS[2],
    [schemeForm.levelKey]
  );

  const currentExamLevel = useMemo(
    () => EDUCATION_LEVELS.find((l) => l.key === examForm.levelKey) || EDUCATION_LEVELS[2],
    [examForm.levelKey]
  );

  const curriculumContext = useMemo(
    () => ({
      teachingSubjects: profile.teachingSubjects || [],
      customSubjects: profile.customSubjects || [],
      communityItems: communityCurriculum,
    }),
    [profile.teachingSubjects, profile.customSubjects, communityCurriculum]
  );

  const lessonSubjectsMerged = useMemo(
    () => getMergedSubjectsForLevel(lessonForm.levelKey, curriculumContext),
    [lessonForm.levelKey, curriculumContext]
  );

  const schemeSubjectsMerged = useMemo(
    () => getMergedSubjectsForLevel(schemeForm.levelKey, curriculumContext),
    [schemeForm.levelKey, curriculumContext]
  );

  const examSubjectsMerged = useMemo(
    () => getMergedSubjectsForLevel(examForm.levelKey, curriculumContext),
    [examForm.levelKey, curriculumContext]
  );

  const lessonPresets = useMemo(
    () => getMergedPresetsForSubject(lessonForm.subject, lessonForm.levelKey, curriculumContext),
    [lessonForm.subject, lessonForm.levelKey, curriculumContext]
  );

  const examPresets = useMemo(
    () => getMergedPresetsForSubject(examForm.subject, examForm.levelKey, curriculumContext),
    [examForm.subject, examForm.levelKey, curriculumContext]
  );

  const handleLevelChange = (setter, newLevelKey) => {
    const lvl = EDUCATION_LEVELS.find((l) => l.key === newLevelKey) || EDUCATION_LEVELS[2];
    const merged = getMergedSubjectsForLevel(newLevelKey, curriculumContext);
    const firstSubject = merged.all[0] || (SUBJECTS_BY_LEVEL[newLevelKey] || SUBJECTS_BY_LEVEL.jhs)[0];
    const presets = getMergedPresetsForSubject(firstSubject, newLevelKey, curriculumContext);
    const firstPreset = presets[0];

    setter((prev) => ({
      ...prev,
      levelKey: newLevelKey,
      className: lvl.classes[0],
      subject: firstSubject,
      ...(prev.daysPerWeek !== undefined
        ? {
            term: newLevelKey === 'shs' ? 'Semester 1' : prev.term?.startsWith('Semester') ? 'Term 1' : prev.term,
          }
        : {}),
      ...(firstPreset && prev.strand !== undefined
        ? {
            strand: firstPreset.strand,
            subStrand: firstPreset.subStrand,
            codeSuffix: firstPreset.codeSuffix,
            topic: firstPreset.subStrand,
          }
        : {}),
      ...(prev.topics !== undefined
        ? {
            topics: presets.length
              ? presets.map((p) => p.subStrand).join('; ')
              : '',
          }
        : {}),
    }));
  };

  const handleExamSubjectChange = (newSubject) => {
    const presets = getMergedPresetsForSubject(newSubject, examForm.levelKey, curriculumContext);
    setExamForm((prev) => ({
      ...prev,
      subject: newSubject,
      topics: presets.length ? presets.map((p) => p.subStrand).join('; ') : '',
    }));
  };

  const toggleExamTopicChip = (subStrand) => {
    setExamForm((prev) => {
      const currentList = (prev.topics || '')
        .split(/(?:[\n;]+|,(?![^(]*\)))/)
        .map((t) => t.trim())
        .filter(Boolean);
      const exists = currentList.some((t) => t.toLowerCase() === subStrand.toLowerCase());
      const nextList = exists
        ? currentList.filter((t) => t.toLowerCase() !== subStrand.toLowerCase())
        : [...currentList, subStrand];
      return { ...prev, topics: nextList.join('; ') };
    });
  };

  const handleLessonSubjectChange = (newSubject) => {
    const firstPreset = getMergedPresetsForSubject(
      newSubject,
      lessonForm.levelKey,
      curriculumContext
    )[0];
    setLessonForm((prev) => ({
      ...prev,
      subject: newSubject,
      ...(firstPreset
        ? {
            strand: firstPreset.strand,
            subStrand: firstPreset.subStrand,
            codeSuffix: firstPreset.codeSuffix,
            topic: firstPreset.subStrand,
          }
        : {
            strand: '',
            subStrand: '',
            codeSuffix: '1.1.1',
            topic: '',
          }),
    }));
  };

  const applyPreset = (preset) => {
    setLessonForm((prev) => ({
      ...prev,
      strand: preset.strand,
      subStrand: preset.subStrand,
      codeSuffix: preset.codeSuffix,
      topic: preset.subStrand,
    }));
  };

  const toggleCompetency = (comp) => {
    setLessonForm((prev) => {
      const exists = prev.competencies.includes(comp);
      if (exists && prev.competencies.length <= 1) return prev;
      return {
        ...prev,
        competencies: exists
          ? prev.competencies.filter((c) => c !== comp)
          : [...prev.competencies, comp],
      };
    });
  };

  const runGeneration = async (docType, payload) => {
    if (credits <= 0 && schoolPoolCredits <= 0) {
      setPricingOpen(true);
      showToast('Your free credits are used up. Top up from GHS 5 via MoMo to continue.');
      return;
    }

    setIsGenerating(true);
    try {
      const fullTeacherName = [profile.title, profile.teacherName].filter(Boolean).join(' ').trim();
      const generated = await generateDocument(docType, {
        ...payload,
        schoolName: profile.schoolName,
        schoolCrestUrl: profile.schoolCrestUrl,
        teacherName: fullTeacherName || profile.teacherName,
        headteacherName: profile.headteacherName,
        staffId: profile.staffId,
        circuit: profile.circuit,
        district: profile.district,
        classSize: profile.classSize,
      });

      const docWithId = {
        ...generated,
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      };

      let usedSchoolPool = false;
      if (user && profile.schoolCode && schoolPoolCredits > 0) {
        const poolRes = await consumeSchoolPoolCredit();
        if (poolRes?.usedSchoolPool) {
          usedSchoolPool = true;
          setSchoolPoolCredits(Number(poolRes.remaining || 0));
        }
      }

      const nextCredits = usedSchoolPool ? credits : Math.max(0, credits - 1);
      if (!usedSchoolPool) {
        setCredits(nextCredits);
      }

      if (user) {
        const cloudId = await saveDocumentCloud(user, docWithId);
        if (cloudId) {
          docWithId.id = cloudId;
          docWithId.cloudId = cloudId;
        }
        if (!usedSchoolPool) {
          syncTeacherCreditsCloud(user, nextCredits, hasPaid);
        } else {
          showToast('Drafted using your School Credit Pool (personal credits untouched!).');
        }

        // Silently contribute custom subjects/topics into the conflict-free community pool
        const subj = (payload.subject || '').trim();
        const lvlKey = payload.levelKey || 'jhs';
        const officialForLvl = SUBJECTS_BY_LEVEL[lvlKey] || [];
        const isCustomSubj = subj && !officialForLvl.includes(subj);
        const topicVal = (payload.subStrand || payload.topic || '').trim();
        if (isCustomSubj || (docType === 'lesson_plan' && subj && topicVal)) {
          submitCommunityCurriculumItem({
            levelKey: lvlKey,
            subjectName: subj,
            strand: (payload.strand || '').trim(),
            subStrand: isCustomSubj && !topicVal ? '' : topicVal,
          });
        }
      }

      setLibrary((prev) => [docWithId, ...prev].slice(0, 40));
      setActiveDoc(docWithId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(
        err?.message ||
          'Our drafting desk is momentarily busy — please tap Draft again (no credit was deducted).'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Hybrid Natural Prompt Bar submit
  const handleQuickPromptSubmit = (e) => {
    e.preventDefault();
    const parsed = parseTeacherPrompt(quickPrompt);
    if (!parsed) return;

    if (parsed.docType === 'scheme') {
      const nextScheme = {
        ...schemeForm,
        levelKey: parsed.levelKey,
        className: parsed.className,
        subject: parsed.subject,
        term: parsed.term || schemeForm.term,
      };
      setSchemeForm(nextScheme);
      setActiveTab('scheme');
      runGeneration('scheme', {
        ...nextScheme,
        strandList: NACCA_STRAND_PRESETS[nextScheme.subject] || [],
      });
      return;
    }

    if (parsed.docType === 'exam') {
      const nextExam = {
        ...examForm,
        levelKey: parsed.levelKey,
        className: parsed.className,
        subject: parsed.subject,
        topics: parsed.topic || examForm.topics,
      };
      setExamForm(nextExam);
      setActiveTab('exam');
      runGeneration('exam', nextExam);
      return;
    }

    const nextLesson = {
      ...lessonForm,
      levelKey: parsed.levelKey,
      className: parsed.className,
      subject: parsed.subject,
      strand: parsed.strand || lessonForm.strand,
      subStrand: parsed.subStrand || parsed.topic,
      codeSuffix: parsed.codeSuffix || '1.1.1',
      topic: parsed.topic,
      weekNumber: parsed.weekNumber || lessonForm.weekNumber,
      term: parsed.term || lessonForm.term,
    };
    setLessonForm(nextLesson);
    setActiveTab('lesson');
    runGeneration('lesson_plan', nextLesson);
  };

  const handleOpenSample = (sampleKey) => {
    const sample = buildSampleDocument(sampleKey, profile);
    setActiveDoc(sample);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDocumentChange = (updatedDoc) => {
    setActiveDoc(updatedDoc);
    if (!updatedDoc.isSample) {
      setLibrary((prev) =>
        prev.map((item) => (item.id === updatedDoc.id ? updatedDoc : item))
      );
      if (user && updatedDoc.cloudId) {
        updateDocumentCloud(user, updatedDoc);
      }
    }
  };

  const handlePaymentSuccess = ({
    plan,
    reference,
    email,
    serverVerified = false,
    creditsBalance,
  }) => {
    const nextCredits =
      serverVerified && typeof creditsBalance === 'number'
        ? creditsBalance
        : credits + plan.credits;
    setCredits(nextCredits);
    setHasPaid(true);
    if (email && !profile.email) {
      setProfile((p) => ({ ...p, email }));
    }
    if (user && !serverVerified) {
      syncTeacherCreditsCloud(user, nextCredits, true);
      recordMoMoTransactionCloud(user, { plan, reference });
    }
    showToast(`Added ${plan.credits} credits (${plan.name}). Footer watermark removed.`);
  };

  const handleDeleteFromLibrary = (id) => {
    const target = library.find((item) => item.id === id);
    setLibrary((prev) => prev.filter((item) => item.id !== id));
    if (activeDoc?.id === id) setActiveDoc(null);
    if (user && target?.cloudId) {
      deleteDocumentCloud(user, target.cloudId);
    }
  };

  const handleSellDocument = (doc) => {
    if (!doc || doc.isSample) return;
    setActiveDoc(null);
    setPendingSellDoc(doc);
    setActiveTab('market');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAdminRoute = () => {
    window.history.pushState({}, '', '/admin');
    setLegalRoute('');
    setInfoRoute('');
    setIsAdminRoute(true);
  };

  const exitAdminRoute = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    setLegalRoute('');
    setInfoRoute('');
  };

  const openLegalRoute = (kind) => {
    window.history.pushState({}, '', `/${kind}`);
    setIsAdminRoute(false);
    setInfoRoute('');
    setLegalRoute(kind);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openInfoRoute = (kind = 'about') => {
    window.history.pushState({}, '', `/${kind}`);
    setIsAdminRoute(false);
    setLegalRoute('');
    setInfoRoute(kind);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (infoRoute) {
    return (
      <Suspense fallback={<div className="lp-desk-surface min-h-screen p-6"><SectionLoadingSkeleton /></div>}>
        <AboutGuidesPage
          initialSection={infoRoute}
          onBack={exitAdminRoute}
          onOpenLegal={(kind) => openLegalRoute(kind)}
          onNavigateTab={(tab) => {
            exitAdminRoute();
            setActiveDoc(null);
            setActiveTab(tab);
          }}
        />
      </Suspense>
    );
  }

  if (legalRoute) {
    return (
      <Suspense fallback={<div className="lp-desk-surface min-h-screen p-6"><SectionLoadingSkeleton /></div>}>
        <LegalPage
          type={legalRoute}
          onBack={exitAdminRoute}
          onSwitch={(kind) => openLegalRoute(kind)}
        />
      </Suspense>
    );
  }

  const navItems = [
    {
      id: 'lesson',
      label: 'Lesson Plan',
      short: 'Lesson',
      icon: BookOpen,
      pillClass: 'bg-emerald-700',
    },
    {
      id: 'scheme',
      label: '12-Wk Scheme',
      short: 'Scheme',
      icon: CalendarRange,
      pillClass: 'bg-amber-600',
    },
    {
      id: 'exam',
      label: 'Exams & SBA',
      short: 'Exams',
      icon: ClipboardCheck,
      pillClass: 'bg-blue-700',
    },
    {
      id: 'market',
      label: 'Market',
      short: 'Market',
      icon: Store,
      pillClass: 'bg-amber-600',
    },
    {
      id: 'library',
      label: `Library (${library.length})`,
      short: 'Library',
      icon: FolderOpen,
      pillClass: 'bg-slate-800 dark:bg-slate-700',
    },
    {
      id: 'profile',
      label: 'Profile',
      short: 'Profile',
      icon: UserCog,
      pillClass: 'bg-teal-700',
    },
  ];

  if (isAdminRoute) {
    return (
      <Suspense fallback={<div className="lp-desk-surface min-h-screen p-6"><SectionLoadingSkeleton /></div>}>
        <AdminDashboard
          user={user}
          isAdmin={isAdmin}
          onOpenAuth={() => setAuthOpen(true)}
          onExitAdmin={exitAdminRoute}
        />
        {authOpen && (
          <AuthModal
            isOpen={authOpen}
            onClose={() => setAuthOpen(false)}
            user={user}
            profile={profile}
            credits={credits}
            referralCode={referralCode}
            referralCount={referralCount}
            isAdmin={isAdmin}
            onOpenAdmin={openAdminRoute}
            onOpenProfile={() => {
              exitAdminRoute();
              setActiveDoc(null);
              setActiveTab('profile');
            }}
            onOpenPricing={() => setPricingOpen(true)}
            onSignedOut={() => {
              setUser(null);
              setIsAdmin(false);
            }}
          />
        )}
      </Suspense>
    );
  }

  return (
    <div className="lp-desk-surface min-h-screen text-[var(--lp-text)]">
      {/* Crisp Modern Ghanaian Geometric Top Accent Ribbon */}
      <div className="no-print lp-geo-ribbon w-full" />

      {/* Modern Adaptive Masthead (Light + Dark) */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--lp-border)] bg-[var(--lp-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
          {/* Brand Crest & Modern Bold Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveDoc(null);
              if (activeTab === 'profile') setActiveTab('lesson');
            }}
            className="flex items-center gap-2 text-left sm:gap-2.5"
          >
            <img
              src="/logo.png"
              alt="LearningPad GH"
              className="h-8 w-8 rounded-xl border border-emerald-900/20 object-cover shadow-xs sm:h-9 sm:w-9"
            />
            <div className="leading-none">
              <div className="flex items-center gap-1.5">
                <span className="lp-display block text-[17px] leading-none text-[var(--lp-text)] sm:text-[19px]">
                  LearningPad
                </span>
                <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  GH
                </span>
              </div>
              <span className="mt-0.5 hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--lp-muted)] sm:block">
                GES · NaCCA Studio
              </span>
            </div>
          </button>

          {/* Desktop Center Navigation (Color-Coded Sliding Spring Pill) */}
          <nav
            className="hidden items-center gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1 lg:flex"
            aria-label="Primary tools"
          >
            {navItems.map((item) => {
              const active = !activeDoc && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveDoc(null);
                    setActiveTab(item.id);
                  }}
                  className={`relative rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    active ? 'text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktopNavPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className={`absolute inset-0 rounded-lg shadow-xs ${item.pillClass}`}
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Desk Actions: Install PWA + Theme Toggle + Account + Credits */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {deferredInstallPrompt && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    deferredInstallPrompt.prompt();
                    const choice = await deferredInstallPrompt.userChoice;
                    if (choice?.outcome === 'accepted') {
                      showToast('LearningPad GH installed on your home screen!');
                    }
                    setDeferredInstallPrompt(null);
                  } catch {
                    setDeferredInstallPrompt(null);
                  }
                }}
                title="Install LearningPad GH App"
                className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 transition hover:bg-amber-500/25 dark:text-amber-300"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={() => openInfoRoute('guides')}
              aria-label="About and Teacher Guides"
              title="About & Teacher Guides"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] text-[var(--lp-muted)] transition hover:border-emerald-600 hover:text-[var(--lp-text)] sm:h-9 sm:w-9"
            >
              <HelpCircle className="h-4 w-4" />
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle dark and light theme"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] text-[var(--lp-muted)] transition hover:text-[var(--lp-text)] sm:h-9 sm:w-9"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--lp-text)] transition hover:border-emerald-600/50 sm:px-3"
              title={user ? `Signed in as ${user.email}` : 'Sign in to sync your notes'}
            >
              {user ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="max-w-[78px] truncate sm:max-w-[100px]">
                    {profile.teacherName && profile.teacherName !== 'Class Teacher'
                      ? profile.teacherName.split(' ')[0]
                      : (user.email || 'Account').split('@')[0]}
                  </span>
                </>
              ) : (
                <>
                  <User className="h-3.5 w-3.5 text-[var(--lp-muted)]" />
                  <span>Sign In</span>
                </>
              )}
            </button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => setPricingOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800"
            >
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span>{credits}</span>
              <span className="hidden sm:inline">{credits === 1 ? 'Credit' : 'Credits'}</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Studio Desk */}
      <main className="mx-auto w-full max-w-6xl overflow-x-hidden px-3.5 py-4 pb-28 sm:px-6 sm:py-7 lg:pb-12">
        {pendingRefBanner && !user && (
          <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            <span>
              You were invited by a colleague! Sign in free to automatically unlock{' '}
              <strong>+2 extra welcome credits</strong>.
            </span>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="rounded-lg bg-emerald-700 px-3 py-1 text-[11px] font-bold text-white"
            >
              Claim Bonus
            </button>
          </div>
        )}

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="no-print mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-900 shadow-xs dark:text-emerald-200 sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{toast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {activeDoc ? (
          <Suspense fallback={<SectionLoadingSkeleton />}>
            <DocumentPreview
              documentData={activeDoc}
              isFreeUser={!hasPaid && schoolPoolCredits <= 0}
              schoolCode={profile.schoolCode || ''}
              onBack={() => setActiveDoc(null)}
              onUpgradeClick={() => setPricingOpen(true)}
              onDocumentChange={handleDocumentChange}
              onSellDocument={handleSellDocument}
              onShareToStaffroom={async (doc, submitForVetting) => {
                await shareOrSubmitDocToStaffroom(doc, submitForVetting);
              }}
            />
          </Suspense>
        ) : (
          <div className="space-y-6">
            {/* Sleek Deep-Emerald Geometric Hero Card (Hidden on Library/Market/Profile for crisp app screens!) */}
            {activeTab !== 'profile' && activeTab !== 'market' && activeTab !== 'library' && (
              <section className="relative overflow-hidden rounded-2xl border border-emerald-700/35 bg-gradient-to-br from-[#062C22] via-[#093A2E] to-[#07261E] p-3.5 text-white shadow-lg sm:rounded-3xl sm:p-7">
                {/* Refined Architectural Geometric Pattern (SVG) */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
                  viewBox="0 0 960 320"
                  fill="none"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <defs>
                    <pattern id="lpGeoGrid" width="48" height="48" patternUnits="userSpaceOnUse">
                      <path d="M 48 0 L 0 0 0 48" stroke="#34D399" strokeWidth="0.6" opacity="0.28" />
                    </pattern>
                  </defs>
                  <rect width="960" height="320" fill="url(#lpGeoGrid)" />
                  <circle cx="840" cy="45" r="150" stroke="#F59E0B" strokeWidth="1.3" strokeDasharray="5 7" />
                  <circle cx="885" cy="280" r="110" stroke="#38BDF8" strokeWidth="1.2" opacity="0.8" />
                  <polygon points="730,280 790,175 850,280" stroke="#34D399" strokeWidth="1.2" opacity="0.6" />
                  <rect x="650" y="34" width="46" height="46" rx="10" transform="rotate(15 650 34)" stroke="#F59E0B" strokeWidth="1.2" opacity="0.55" />
                  <path d="M 560 320 L 700 180 L 775 255 L 960 70" stroke="#34D399" strokeWidth="1.2" opacity="0.45" />
                </svg>

                <div className="relative z-10 space-y-3 sm:space-y-4">
                  <div className="hidden w-full flex-wrap items-center justify-between gap-2 sm:flex">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 sm:px-3 sm:py-1 sm:text-[11px]">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        Ghana GES · NaCCA · BECE &amp; WASSCE
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('profile')}
                        className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 transition hover:bg-white/20 sm:inline-flex"
                      >
                        <School className="h-3 w-3 text-amber-300" />
                        <span className="max-w-[180px] truncate">{profile.schoolName}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPricingOpen(true)}
                      className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-[11px] font-bold text-amber-300 transition hover:bg-amber-400/20"
                    >
                      MoMo packs from GHS 5 →
                    </button>
                  </div>

                  <div className="max-w-3xl space-y-3 sm:space-y-4">
                  <div>
                    <h1 className="lp-display text-xl leading-tight tracking-tight text-white sm:text-4xl">
                      Prepare official lesson notes &amp; exams,{' '}
                      <span className="text-amber-300">ready to print.</span>
                    </h1>
                    <p className="mt-1.5 hidden max-w-2xl text-sm leading-relaxed text-emerald-100/90 sm:block">
                      Type what you&apos;re teaching or pick your class in 3 taps. Includes NaCCA codes, WAEC vector diagrams, editable Microsoft Word (.docx), and Headteacher vetting blocks.
                    </p>
                  </div>

                  {/* Embedded Crisp Quick-Draft Search Bar */}
                  <form
                    onSubmit={handleQuickPromptSubmit}
                    className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/95 p-1 shadow-lg transition focus-within:ring-2 focus-within:ring-amber-400/70 dark:border-emerald-500/30 dark:bg-black/85 sm:rounded-2xl sm:p-1.5"
                  >
                    <input
                      type="text"
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder='Quick draft: "B7 Science Week 4" or "SHS 1 Math Bearings Exam"'
                      className="w-full bg-transparent px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-400 sm:text-sm"
                    />
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="submit"
                      disabled={!quickPrompt.trim() || isGenerating}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition hover:brightness-105 disabled:opacity-85 sm:rounded-xl sm:px-4 sm:py-2.5"
                    >
                      <span>Draft</span>
                      <CornerDownLeft className="h-3.5 w-3.5" />
                    </motion.button>
                  </form>

                  {/* Desktop-only Quick-Try Chips */}
                  <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                    <span className="text-[11px] font-semibold text-emerald-200/80">Quick try:</span>
                    {[
                      'B7 Science Week 4 Separation of Mixtures',
                      'SHS 1 Core Math Bearings & Trigonometry Exam',
                      'JHS 2 Social Studies 12-week Scheme',
                    ].map((suggestion) => (
                      <motion.button
                        key={suggestion}
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setQuickPrompt(suggestion)}
                        className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-emerald-50 backdrop-blur-xs transition hover:border-amber-300/60 hover:bg-white/20"
                      >
                        {suggestion}
                      </motion.button>
                    ))}
                  </div>
                  </div>
                </div>
              </section>
            )}

            {/* DEDICATED FULL TEACHER PROFILE & SCHOOL STATIONERY PAGE */}
            {activeTab === 'profile' ? (
              <Suspense fallback={<SectionLoadingSkeleton />}>
              <TeacherProfilePage
                profile={profile}
                user={user}
                credits={credits}
                hasPaid={hasPaid}
                library={library}
                referralCode={referralCode}
                referralCount={referralCount}
                transactions={myTransactions}
                communityCurriculum={communityCurriculum}
                schoolColleagues={schoolColleagues}
                isAdmin={isAdmin}
                onOpenVaultDoc={(payload) => {
                  if (!payload) return;
                  setActiveDoc({ ...payload, id: payload.id || `vault_${Date.now()}` });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onSchoolPoolUpdated={(room) => {
                  setSchoolPoolCredits(Number(room?.sharedCreditsBalance || 0));
                  if (room?.isSchoolPackActive) setHasPaid(true);
                }}
                onToast={showToast}
                onSaveProfile={async (updated) => {
                  setProfile(updated);
                  if (user) {
                    await saveTeacherProfileCloud(user, updated);
                    const freshDir = await fetchPublicSchoolsDirectory();
                    setSchoolsDirectory(freshDir);
                  }
                  showToast('Teacher profile & school stationery saved.');
                }}
                onAddCustomCurriculum={async (entry) => {
                  if (!user) return;
                  await submitCommunityCurriculumItem({
                    levelKey: entry.levelKey,
                    subjectName: entry.subjectName,
                    strand: entry.strand,
                    subStrand: entry.subStrand,
                  });
                  const freshCurriculum = await fetchCommunityCurriculum();
                  setCommunityCurriculum(freshCurriculum || []);
                }}
                onJoinOrCreateSchoolCode={async (code) => {
                  const res = await joinOrCreateSchoolStaffroom(code);
                  if (res?.schoolCode) {
                    setProfile((prev) => ({
                      ...prev,
                      schoolCode: res.schoolCode,
                      schoolName: res.schoolName || prev.schoolName,
                      region: res.region || prev.region,
                      district: res.district || prev.district,
                      circuit: res.circuit || prev.circuit,
                      headteacherName: res.headteacherName || prev.headteacherName,
                      schoolCrestUrl: res.schoolCrestUrl || prev.schoolCrestUrl,
                    }));
                    const [colleagues, freshDir] = await Promise.all([
                      fetchSchoolColleagues(),
                      fetchPublicSchoolsDirectory(),
                    ]);
                    setSchoolColleagues(colleagues || []);
                    setSchoolsDirectory(freshDir);
                  }
                  return res;
                }}
                onOpenAuth={() => setAuthOpen(true)}
                onProfilePayoutUpdated={(payoutPatch) => {
                  setProfile((prev) => ({ ...prev, ...payoutPatch }));
                  showToast('Paystack Subaccount payout wallet connected!');
                }}
                onOpenPricing={() => setPricingOpen(true)}
                onOpenAdmin={openAdminRoute}
                onSignOut={async () => {
                  await signOutTeacher();
                  setUser(null);
                  setIsAdmin(false);
                  setReferralCode('');
                  setReferralCount(0);
                  setMyTransactions([]);
                  setSchoolColleagues([]);
                  showToast('Signed out of your LearningPad account.');
                }}
              />
              </Suspense>
            ) : activeTab === 'market' ? (
              <Suspense fallback={<SectionLoadingSkeleton />}>
              <MarketplacePage
                user={user}
                profile={profile}
                isAdmin={isAdmin}
                library={library}
                initialSellDoc={pendingSellDoc}
                initialPreviewListing={pendingPreviewListing}
                autoOpenSell={autoOpenSellModal}
                onClearInitialSellDoc={() => setPendingSellDoc(null)}
                onClearInitialPreview={() => {
                  setPendingPreviewListing(null);
                  setAutoOpenSellModal(false);
                }}
                onOpenAuth={() => setAuthOpen(true)}
                onOpenAdmin={openAdminRoute}
                onMarketUpdated={async () => {
                  const latest = await fetchMarketplaceListings();
                  setFeaturedListings(latest || []);
                }}
                onOpenDocInEditor={(doc) => {
                  setActiveDoc(doc);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onProfilePayoutUpdated={(payoutPatch) => {
                  setProfile((prev) => ({ ...prev, ...payoutPatch }));
                  showToast('Paystack Subaccount payout wallet connected!');
                }}
                onRefreshLibrary={async () => {
                  if (!user) return;
                  const refreshed = await loadTeacherCloudState(user, {
                    profile,
                    credits,
                    hasPaid,
                  });
                  if (refreshed?.library) setLibrary(refreshed.library);
                }}
                onToast={showToast}
              />
              </Suspense>
            ) : activeTab === 'library' ? (
              <section className="lp-panel rounded-2xl p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lp-border)] pb-4">
                  <div>
                    <h2 className="lp-serif text-2xl text-[var(--lp-text)]">Saved Documents</h2>
                    <p className="text-xs text-[var(--lp-muted)]">
                      Re-open, edit directly on the paper, or download Word (.docx) anytime at zero extra credit.
                    </p>
                  </div>
                  {user ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <Cloud className="h-3.5 w-3.5" />
                      <span>{syncingCloud ? 'Syncing cloud...' : 'Synced to your account'}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAuthOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600"
                    >
                      <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Sign in to sync across devices</span>
                    </button>
                  )}
                </div>

                {library.length === 0 ? (
                  <div className="py-12 text-center">
                    <FileText className="mx-auto h-9 w-9 text-[var(--lp-muted)]" />
                    <p className="lp-serif mt-3 text-xl text-[var(--lp-text)]">Your desk drawer is empty</p>
                    <p className="mt-1 text-xs text-[var(--lp-muted)]">
                      Every Lesson Plan, Scheme, and Exam you draft is stored safely here.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('lesson')}
                      className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      Draft Your First Sheet
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-[var(--lp-border)]">
                    {library.map((doc) => {
                      const typeLabel =
                        doc.docType === 'scheme'
                          ? 'Scheme of Learning'
                          : doc.docType === 'exam'
                            ? 'Exam + Marking Scheme'
                            : doc.formatType === 'shs'
                              ? 'SHS Learning Planner'
                              : 'GES Lesson Plan';

                      const title =
                        doc.docType === 'scheme'
                          ? `${doc.meta.subject} — ${doc.meta.term} Scheme`
                          : doc.docType === 'exam'
                            ? `${doc.meta.subject} — ${doc.meta.term}`
                            : `${doc.meta.subject} (${doc.meta.weekNumber}): ${doc.meta.topic}`;

                      return (
                        <div
                          key={doc.id}
                          className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-[11px] font-semibold">
                              <span className="uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                {typeLabel}
                              </span>
                              <span className="text-[var(--lp-muted)]">·</span>
                              <span className="text-[var(--lp-muted)]">{doc.meta.className}</span>
                            </div>
                            <p className="mt-0.5 truncate text-sm font-bold text-[var(--lp-text)]">
                              {title}
                            </p>
                            <p className="text-xs text-[var(--lp-muted)]">
                              {doc.meta.schoolName} ·{' '}
                              {new Date(doc.createdAt).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveDoc(doc)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lp-border)] bg-[var(--lp-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--lp-text)] hover:border-emerald-600"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Open &amp; Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const { downloadDocumentAsDocx } = await import('./lib/docxExporter');
                                await downloadDocumentAsDocx(doc, !hasPaid);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                            >
                              <Download className="h-3.5 w-3.5 text-amber-300" />
                              <span>Word</span>
                            </button>
                            {!doc.isSample && (
                              <button
                                type="button"
                                onClick={() => handleSellDocument(doc)}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
                                title="List on Staffroom Market and earn 80%"
                              >
                                <Store className="h-3.5 w-3.5" />
                                <span>Sell</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteFromLibrary(doc.id)}
                              aria-label="Delete document"
                              className="rounded-lg border border-[var(--lp-border)] p-1.5 text-[var(--lp-muted)] hover:border-red-500/50 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              /* SPLIT DESK: Left 3-Tap Rail + Right Live Paper Blueprint */
              <div className="grid w-full min-w-0 items-start gap-6 lg:grid-cols-[410px_1fr]">
                {/* LEFT RAIL: Clean 3-Step Frosted Stationery Panel (min-w-0 + overflow-hidden prevents mobile horizontal blowout!) */}
                <motion.div
                  layout
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                  className="lp-panel w-full min-w-0 max-w-full overflow-hidden rounded-2xl p-4 sm:p-5"
                >
                  {/* Native Mobile Studio Mode Switcher (Lesson · Scheme · Exams) */}
                  <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1 lg:hidden">
                    {[
                      { id: 'lesson', label: 'Lesson Plan', pill: 'bg-emerald-700' },
                      { id: 'scheme', label: '12-Wk Scheme', pill: 'bg-amber-600' },
                      { id: 'exam', label: 'Exams & SBA', pill: 'bg-blue-700' },
                    ].map((m) => {
                      const active = activeTab === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setActiveTab(m.id)}
                          className={`relative rounded-lg py-2 text-[11px] font-bold transition-colors ${
                            active ? 'text-white' : 'text-[var(--lp-muted)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="mobileStudioModePill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className={`absolute inset-0 rounded-lg shadow-xs ${m.pill}`}
                            />
                          )}
                          <span className="relative z-10">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: LESSON PLANNER (3-Tap Focused Flow) */}
                  {activeTab === 'lesson' && (
                    <motion.form
                      key="lesson-form"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        runGeneration('lesson_plan', lessonForm);
                      }}
                      className="space-y-4"
                    >
                      {/* Step 1: Level & Class */}
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                            1 · Level &amp; Class
                          </label>
                          <span className="font-mono-code text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {currentLessonLevel.key === 'shs'
                              ? 'SHS 2024+ Planner'
                              : currentLessonLevel.key === 'kg'
                                ? 'KG Play-Based'
                                : currentLessonLevel.key === 'primary'
                                  ? 'Primary SBC'
                                  : 'JHS CCP'}
                          </span>
                        </div>

                        <div className="mt-2 grid grid-cols-4 gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
                          {EDUCATION_LEVELS.map((lvl) => {
                            const active = lessonForm.levelKey === lvl.key;
                            const short =
                              lvl.key === 'kg'
                                ? 'KG'
                                : lvl.key === 'primary'
                                  ? 'Primary'
                                  : lvl.key === 'jhs'
                                    ? 'JHS'
                                    : 'SHS';
                            return (
                              <button
                                key={lvl.key}
                                type="button"
                                onClick={() => handleLevelChange(setLessonForm, lvl.key)}
                                className={`relative rounded-lg py-2 text-xs font-bold transition-colors ${
                                  active ? 'text-white dark:text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="lessonLevelPill"
                                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                    className="absolute inset-0 rounded-lg bg-emerald-700 shadow-xs"
                                  />
                                )}
                                <span className="relative z-10">{short}</span>
                              </button>
                            );
                          })}
                        </div>

                        <select
                          value={lessonForm.className}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, className: e.target.value })
                          }
                          className="lp-input mt-2 w-full rounded-lg px-3 py-2.5 text-sm font-medium"
                        >
                          {currentLessonLevel.classes.map((cls) => (
                            <option key={cls} value={cls}>
                              {cls}
                            </option>
                          ))}
                        </select>

                        {lessonForm.levelKey === 'shs' && (
                          <div className="mt-2.5">
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--lp-muted)]">
                              <span>SHS Official Format</span>
                              <span className="text-emerald-700 dark:text-emerald-400">
                                {lessonForm.shsTemplate === 'focal_area'
                                  ? 'T-TEL 120m + STP Rubric'
                                  : 'Mon–Fri Parallel Table'}
                              </span>
                            </div>
                            <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
                              {[
                                { id: 'daily', label: 'Daily (Mon–Fri)' },
                                { id: 'focal_area', label: 'Focal Area (T-TEL / STP)' },
                              ].map((tpl) => {
                                const active = (lessonForm.shsTemplate || 'daily') === tpl.id;
                                return (
                                  <button
                                    key={tpl.id}
                                    type="button"
                                    onClick={() =>
                                      setLessonForm({ ...lessonForm, shsTemplate: tpl.id })
                                    }
                                    className={`relative rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                                      active
                                        ? 'text-white'
                                        : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                    }`}
                                  >
                                    {active && (
                                      <motion.span
                                        layoutId="shsTemplatePill"
                                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                        className="absolute inset-0 rounded-lg bg-emerald-700 shadow-xs"
                                      />
                                    )}
                                    <span className="relative z-10">{tpl.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Step 2: Subject & Quick NaCCA Strands */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                          2 · Subject &amp; NaCCA Strand
                        </label>
                        <select
                          value={
                            customLessonSubjectMode ||
                            !lessonSubjectsMerged.all.includes(lessonForm.subject)
                              ? '__custom__'
                              : lessonForm.subject
                          }
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setCustomLessonSubjectMode(true);
                              setLessonForm((prev) => ({
                                ...prev,
                                subject: '',
                                strand: '',
                                subStrand: '',
                              }));
                            } else {
                              setCustomLessonSubjectMode(false);
                              handleLessonSubjectChange(e.target.value);
                            }
                          }}
                          className="lp-input mt-1.5 w-full rounded-lg px-3 py-2.5 text-sm font-medium"
                        >
                          {lessonSubjectsMerged.pinned.length > 0 && (
                            <optgroup label="★ My Teaching Subjects">
                              {lessonSubjectsMerged.pinned.map((subj) => (
                                <option key={`p-${subj}`} value={subj}>
                                  {subj}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Official GES / NaCCA Subjects">
                            {lessonSubjectsMerged.official.map((subj) => (
                              <option key={`o-${subj}`} value={subj}>
                                {subj}
                              </option>
                            ))}
                          </optgroup>
                          {lessonSubjectsMerged.community.length > 0 && (
                            <optgroup label="Custom & Community Verified">
                              {lessonSubjectsMerged.community.map((subj) => (
                                <option key={`c-${subj}`} value={subj}>
                                  {subj}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <option value="__custom__">Other / Type Any Subject...</option>
                        </select>

                        {(customLessonSubjectMode ||
                          !lessonSubjectsMerged.all.includes(lessonForm.subject)) && (
                          <input
                            type="text"
                            required
                            value={lessonForm.subject}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, subject: e.target.value })
                            }
                            placeholder="Type any subject (e.g. Food & Nutrition, Graphic Design, Music, Twi)"
                            className="lp-input mt-2 w-full rounded-lg border-emerald-600/60 px-3 py-2 text-sm"
                          />
                        )}

                        {lessonPresets.length > 0 && (
                          <div className="no-scrollbar mt-2 flex w-full max-w-full gap-1.5 overflow-x-auto pb-1">
                            {lessonPresets.map((preset, idx) => {
                              const selected = lessonForm.subStrand === preset.subStrand;
                              const shortLabel = preset.subStrand
                                .split('(')[0]
                                .split(',')[0]
                                .trim();
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => applyPreset(preset)}
                                  title={`${preset.strand}: ${preset.subStrand}`}
                                  className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                    selected
                                      ? 'border-emerald-600 bg-emerald-700 text-white'
                                      : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-text)] hover:border-emerald-600'
                                  }`}
                                >
                                  {shortLabel || preset.strand}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Step 3: Specific Topic */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                          3 · Lesson Topic for the Week
                        </label>
                        <input
                          type="text"
                          required
                          value={lessonForm.topic}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, topic: e.target.value })
                          }
                          placeholder="e.g. Separation of Mixtures"
                          className="lp-input mt-1.5 w-full rounded-lg px-3 py-2.5 text-sm"
                        />
                      </div>

                      {/* Optional Animated Step-by-Step Customizer Wizard */}
                      <LessonCustomizerWizard
                        isOpen={showLessonDetails}
                        onToggle={() => setShowLessonDetails((prev) => !prev)}
                        lessonForm={lessonForm}
                        setLessonForm={setLessonForm}
                        toggleCompetency={toggleCompetency}
                      />

                      <motion.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={isGenerating}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B4F3E] to-[#0F6B54] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                            <span>Drafting Official Sheet...</span>
                          </>
                        ) : (
                          <>
                            <span>Draft Official Lesson Plan</span>
                            <ArrowRight className="h-4 w-4 text-amber-300" />
                          </>
                        )}
                      </motion.button>
                    </motion.form>
                  )}

                  {/* TAB 2: 12-WEEK SCHEME OF LEARNING */}
                  {activeTab === 'scheme' && (
                    <motion.form
                      key="scheme-form"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const strandList = getMergedPresetsForSubject(
                          schemeForm.subject,
                          schemeForm.levelKey,
                          curriculumContext
                        );
                        runGeneration('scheme', { ...schemeForm, strandList });
                      }}
                      className="space-y-4"
                    >
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                          1 · Level &amp; Class
                        </label>
                        <div className="mt-2 grid grid-cols-4 gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
                          {EDUCATION_LEVELS.map((lvl) => {
                            const active = schemeForm.levelKey === lvl.key;
                            const short =
                              lvl.key === 'kg'
                                ? 'KG'
                                : lvl.key === 'primary'
                                  ? 'Primary'
                                  : lvl.key === 'jhs'
                                    ? 'JHS'
                                    : 'SHS';
                            return (
                              <button
                                key={lvl.key}
                                type="button"
                                onClick={() => handleLevelChange(setSchemeForm, lvl.key)}
                                className={`relative rounded-lg py-2 text-xs font-bold transition-colors ${
                                  active ? 'text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="schemeLevelPill"
                                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                    className="absolute inset-0 rounded-lg bg-amber-600 shadow-xs"
                                  />
                                )}
                                <span className="relative z-10">{short}</span>
                              </button>
                            );
                          })}
                        </div>
                        <select
                          value={schemeForm.className}
                          onChange={(e) =>
                            setSchemeForm({ ...schemeForm, className: e.target.value })
                          }
                          className="lp-input mt-2 w-full rounded-lg px-3 py-2.5 text-sm font-medium"
                        >
                          {currentSchemeLevel.classes.map((cls) => (
                            <option key={cls} value={cls}>
                              {cls}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                          2 · Subject
                        </label>
                        <select
                          value={
                            customSchemeSubjectMode ||
                            !schemeSubjectsMerged.all.includes(schemeForm.subject)
                              ? '__custom__'
                              : schemeForm.subject
                          }
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setCustomSchemeSubjectMode(true);
                              setSchemeForm({ ...schemeForm, subject: '' });
                            } else {
                              setCustomSchemeSubjectMode(false);
                              setSchemeForm({ ...schemeForm, subject: e.target.value });
                            }
                          }}
                          className="lp-input mt-1.5 w-full rounded-lg px-3 py-2.5 text-sm font-medium"
                        >
                          {schemeSubjectsMerged.pinned.length > 0 && (
                            <optgroup label="★ My Teaching Subjects">
                              {schemeSubjectsMerged.pinned.map((subj) => (
                                <option key={`sp-${subj}`} value={subj}>
                                  {subj}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Official GES / NaCCA Subjects">
                            {schemeSubjectsMerged.official.map((subj) => (
                              <option key={`so-${subj}`} value={subj}>
                                {subj}
                              </option>
                            ))}
                          </optgroup>
                          {schemeSubjectsMerged.community.length > 0 && (
                            <optgroup label="Custom & Community Verified">
                              {schemeSubjectsMerged.community.map((subj) => (
                                <option key={`sc-${subj}`} value={subj}>
                                  {subj}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <option value="__custom__">Other / Type Any Subject...</option>
                        </select>

                        {(customSchemeSubjectMode ||
                          !schemeSubjectsMerged.all.includes(schemeForm.subject)) && (
                          <input
                            type="text"
                            required
                            value={schemeForm.subject}
                            onChange={(e) =>
                              setSchemeForm({ ...schemeForm, subject: e.target.value })
                            }
                            placeholder="Type any subject (e.g. Graphic Design, Auto Mechanics, Music)"
                            className="lp-input mt-2 w-full rounded-lg border-emerald-600/60 px-3 py-2 text-sm"
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[var(--lp-muted)]">Term</label>
                          <select
                            value={schemeForm.term}
                            onChange={(e) =>
                              setSchemeForm({ ...schemeForm, term: e.target.value })
                            }
                            className="lp-input mt-1 w-full rounded-lg px-3 py-2 text-sm"
                          >
                            <option>Term 1</option>
                            <option>Term 2</option>
                            <option>Term 3</option>
                            <option>Semester 1</option>
                            <option>Semester 2</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[var(--lp-muted)]">Weeks</label>
                          <select
                            value={schemeForm.weeksCount}
                            onChange={(e) =>
                              setSchemeForm({
                                ...schemeForm,
                                weeksCount: Number(e.target.value),
                              })
                            }
                            className="lp-input mt-1 w-full rounded-lg px-3 py-2 text-sm"
                          >
                            {[10, 11, 12, 13, 14].map((w) => (
                              <option key={w} value={w}>
                                {w} Weeks
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[var(--lp-muted)]">
                            Academic Year
                          </label>
                          <input
                            type="text"
                            value={schemeForm.academicYear}
                            onChange={(e) =>
                              setSchemeForm({ ...schemeForm, academicYear: e.target.value })
                            }
                            className="lp-input mt-1 w-full rounded-lg px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[var(--lp-muted)]">
                            Week 1 Ending
                          </label>
                          <input
                            type="date"
                            value={schemeForm.termStartDate}
                            onChange={(e) =>
                              setSchemeForm({ ...schemeForm, termStartDate: e.target.value })
                            }
                            className="lp-input mt-1 w-full rounded-lg px-2.5 py-2 text-sm"
                          />
                        </div>
                      </div>

                      <motion.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={isGenerating}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-amber-100" />
                            <span>Building Term Scheme...</span>
                          </>
                        ) : (
                          <>
                            <span>Draft {schemeForm.weeksCount}-Week Scheme</span>
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </motion.button>
                    </motion.form>
                  )}

                  {/* TAB 3: EXAM PAPER & MARKING SCHEME */}
                  {activeTab === 'exam' && (
                    <motion.form
                      key="exam-form"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        runGeneration('exam', examForm);
                      }}
                      className="space-y-4"
                    >
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                          1 · Level &amp; Class
                        </label>
                        <div className="mt-2 grid grid-cols-4 gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
                          {EDUCATION_LEVELS.map((lvl) => {
                            const active = examForm.levelKey === lvl.key;
                            const short =
                              lvl.key === 'kg'
                                ? 'KG'
                                : lvl.key === 'primary'
                                  ? 'Primary'
                                  : lvl.key === 'jhs'
                                    ? 'JHS'
                                    : 'SHS';
                            return (
                              <button
                                key={lvl.key}
                                type="button"
                                onClick={() => handleLevelChange(setExamForm, lvl.key)}
                                className={`relative rounded-lg py-2 text-xs font-bold transition-colors ${
                                  active ? 'text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="examLevelPill"
                                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                    className="absolute inset-0 rounded-lg bg-blue-700 shadow-xs"
                                  />
                                )}
                                <span className="relative z-10">{short}</span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <select
                            value={examForm.className}
                            onChange={(e) =>
                              setExamForm({ ...examForm, className: e.target.value })
                            }
                            className="lp-input w-full rounded-lg px-2.5 py-2.5 text-sm font-medium"
                          >
                            {currentExamLevel.classes.map((cls) => (
                              <option key={cls} value={cls}>
                                {cls}
                              </option>
                            ))}
                          </select>
                          <select
                            value={
                              customExamSubjectMode ||
                              !examSubjectsMerged.all.includes(examForm.subject)
                                ? '__custom__'
                                : examForm.subject
                            }
                            onChange={(e) => {
                              if (e.target.value === '__custom__') {
                                setCustomExamSubjectMode(true);
                                setExamForm((prev) => ({ ...prev, subject: '', topics: '' }));
                              } else {
                                setCustomExamSubjectMode(false);
                                handleExamSubjectChange(e.target.value);
                              }
                            }}
                            className="lp-input w-full rounded-lg px-2.5 py-2.5 text-sm font-medium"
                          >
                            {examSubjectsMerged.pinned.length > 0 && (
                              <optgroup label="★ My Teaching Subjects">
                                {examSubjectsMerged.pinned.map((subj) => (
                                  <option key={`ep-${subj}`} value={subj}>
                                    {subj}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label="Official GES / NaCCA Subjects">
                              {examSubjectsMerged.official.map((subj) => (
                                <option key={`eo-${subj}`} value={subj}>
                                  {subj}
                                </option>
                              ))}
                            </optgroup>
                            {examSubjectsMerged.community.length > 0 && (
                              <optgroup label="Custom & Community Verified">
                                {examSubjectsMerged.community.map((subj) => (
                                  <option key={`ec-${subj}`} value={subj}>
                                    {subj}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <option value="__custom__">Other / Type Any Subject...</option>
                          </select>
                        </div>

                        {(customExamSubjectMode ||
                          !examSubjectsMerged.all.includes(examForm.subject)) && (
                          <input
                            type="text"
                            required
                            value={examForm.subject}
                            onChange={(e) =>
                              setExamForm({ ...examForm, subject: e.target.value })
                            }
                            placeholder="Type any subject (e.g. Food & Nutrition, Textiles, Music)"
                            className="lp-input mt-2 w-full rounded-lg border-emerald-600/60 px-3 py-2 text-sm"
                          />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                            2 · Topics You Taught This Term
                          </label>
                          {examPresets.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const list = examPresets
                                  .map((p) => p.subStrand)
                                  .join('; ');
                                setExamForm((prev) => ({ ...prev, topics: list }));
                              }}
                              className="text-[11px] font-semibold text-emerald-700 underline dark:text-emerald-400"
                            >
                              Select all NaCCA topics
                            </button>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--lp-muted)]">
                          All exam questions &amp; marking schemes will be set strictly from the topics below.
                        </p>

                        {examPresets.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {examPresets.map((p, idx) => {
                              const included = (examForm.topics || '')
                                .toLowerCase()
                                .includes(p.subStrand.toLowerCase());
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => toggleExamTopicChip(p.subStrand)}
                                  className={`rounded-md border px-2 py-1 text-left text-[11px] font-semibold transition ${
                                    included
                                      ? 'border-blue-600 bg-blue-700 text-white'
                                      : 'border-[var(--lp-border)] bg-[var(--lp-subtle)] text-[var(--lp-muted)] hover:border-blue-600 hover:text-[var(--lp-text)]'
                                  }`}
                                >
                                  {included ? '✓ ' : '+ '}
                                  {p.subStrand.split('(')[0].trim()}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <textarea
                          rows={3}
                          required
                          value={examForm.topics}
                          onChange={(e) => setExamForm({ ...examForm, topics: e.target.value })}
                          placeholder={`Type the ${examForm.subject || 'subject'} topics you taught this term (separated by semicolons or commas)...`}
                          className="lp-input mt-2 w-full rounded-lg px-3 py-2 text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--lp-muted)]">
                            Objectives
                          </label>
                          <select
                            value={examForm.mcqCount}
                            onChange={(e) =>
                              setExamForm({ ...examForm, mcqCount: Number(e.target.value) })
                            }
                            className="lp-input mt-1 w-full rounded-lg px-2 py-2 text-xs font-semibold"
                          >
                            {[5, 10, 15, 20, 30].map((n) => (
                              <option key={n} value={n}>
                                {n} Qs
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--lp-muted)]">
                            Theory
                          </label>
                          <select
                            value={examForm.theoryCount}
                            onChange={(e) =>
                              setExamForm({ ...examForm, theoryCount: Number(e.target.value) })
                            }
                            className="lp-input mt-1 w-full rounded-lg px-2 py-2 text-xs font-semibold"
                          >
                            {[2, 3, 4, 5, 6].map((n) => (
                              <option key={n} value={n}>
                                {n} Qs
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--lp-muted)]">
                            Duration
                          </label>
                          <input
                            type="text"
                            value={examForm.duration}
                            onChange={(e) =>
                              setExamForm({ ...examForm, duration: e.target.value })
                            }
                            className="lp-input mt-1 w-full rounded-lg px-2 py-2 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      {/* 3 · NaCCA Depth of Knowledge (DoK) Cognitive Profile */}
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lp-muted)]">
                            3 · Depth of Knowledge (DoK) Mix
                          </label>
                          <span className="font-mono-code text-[10px] font-bold text-blue-600 dark:text-blue-400">
                            NaCCA Standard
                          </span>
                        </div>
                        <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-subtle)] p-1">
                          {DOK_PROFILES.map((p) => {
                            const active = (examForm.dokProfile || 'balanced') === p.key;
                            return (
                              <button
                                key={p.key}
                                type="button"
                                onClick={() => setExamForm({ ...examForm, dokProfile: p.key })}
                                title={p.desc}
                                className={`relative rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                                  active ? 'text-white' : 'text-[var(--lp-muted)] hover:text-[var(--lp-text)]'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="examDokProfilePill"
                                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                    className="absolute inset-0 rounded-lg bg-blue-700 shadow-xs"
                                  />
                                )}
                                <span className="relative z-10">{p.short}</span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-1 text-[10px] text-[var(--lp-muted)]">
                          {(DOK_PROFILES.find((p) => p.key === (examForm.dokProfile || 'balanced')) || DOK_PROFILES[0]).desc}
                        </p>
                      </div>

                      <ExamCustomizerWizard
                        isOpen={showExamDetails}
                        onToggle={() => setShowExamDetails((prev) => !prev)}
                        examForm={examForm}
                        setExamForm={setExamForm}
                      />

                      <motion.button
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={isGenerating}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-blue-200" />
                            <span>Setting Exam &amp; Marking Scheme...</span>
                          </>
                        ) : (
                          <>
                            <span>Draft Exam + Marking Scheme</span>
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </motion.button>
                    </motion.form>
                  )}

                  {/* Mobile-only quick sample link (Desktop sees full Live Paper Blueprint on right) */}
                  <div className="mt-4 border-t border-[var(--lp-border)] pt-3 lg:hidden">
                    <p className="text-[11px] font-semibold text-[var(--lp-muted)]">
                      Want to see the Word layout first? (0 credits)
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenSample('b7_science')}
                        className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)]"
                      >
                        Sample B7 Science
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSample('shs1_math')}
                        className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)]"
                      >
                        SHS Daily (80/60m)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSample('shs_focal_math')}
                        className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)]"
                      >
                        SHS Focal Area (T-TEL)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSample('kg1_play')}
                        className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)]"
                      >
                        KG 1 Play Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSample('b8_exam')}
                        className="rounded-lg border border-[var(--lp-border)] bg-[var(--lp-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--lp-text)]"
                      >
                        DoK Exam + Blueprint
                      </button>
                    </div>
                  </div>
                </motion.div>

                {/* RIGHT DESK: Live Updating Physical A4 GES Blueprint (Desktop & Tablet) */}
                <div className="hidden lg:block">
                  <LivePaperBlueprint
                    activeTab={activeTab}
                    profile={profile}
                    lessonForm={lessonForm}
                    schemeForm={schemeForm}
                    examForm={examForm}
                    isGenerating={isGenerating}
                    onOpenSample={handleOpenSample}
                  />
                </div>
              </div>
            )}

            {/* Featured Staffroom Market Showcase Strip on Homepage */}
            {activeTab !== 'profile' && activeTab !== 'market' && activeTab !== 'library' && (
              <MarketShowcaseStrip
                listings={featuredListings}
                onOpenMarket={() => {
                  setActiveTab('market');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onPreviewListing={(item) => {
                  setPendingPreviewListing(item);
                  setActiveTab('market');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onStartSelling={() => {
                  setAutoOpenSellModal(true);
                  setActiveTab('market');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {/* Ghana Schools & Directorates Showcase (Opt-In Network Directory) */}
            {activeTab !== 'profile' && activeTab !== 'market' && activeTab !== 'library' && (
              <SchoolsDirectorySection
                directory={schoolsDirectory}
                onOpenProfile={() => setActiveTab('profile')}
              />
            )}

            {/* Visual Product Showcase Strip (Hidden on compact mobile for native app feel; shown on tablet/desktop!) */}
            {activeTab !== 'profile' && activeTab !== 'market' && activeTab !== 'library' && (
              <section className="no-print lp-panel mt-8 hidden overflow-hidden rounded-3xl md:block">
                <div className="grid items-center gap-6 p-5 sm:p-7 lg:grid-cols-[0.95fr_1.05fr]">
                  <div className="overflow-hidden rounded-2xl border border-[var(--lp-border)]">
                    <img
                      src="/images/desk-mockup.jpg"
                      alt="Printed official GES Lesson Plan and Exam sheets beside phone and laptop"
                      className="h-56 w-full object-cover sm:h-64"
                    />
                  </div>

                  <div className="space-y-4">
                    <div>
                      <span className="inline-block rounded-full bg-blue-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                        Built for Ghanaian Classrooms
                      </span>
                      <h2 className="lp-display mt-2 text-2xl text-[var(--lp-text)] sm:text-3xl">
                        From your phone on Sunday night to crisp printouts on Monday morning.
                      </h2>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                        <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        <p className="mt-2 text-xs font-bold text-[var(--lp-text)]">
                          GES &amp; Vector Diagrams
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--lp-muted)]">
                          3-Phase Basic/JHS, New SHS Planners &amp; real WAEC geometry/bearing diagrams in Word.
                        </p>
                      </div>

                      <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-3.5">
                        <PenLine className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        <p className="mt-2 text-xs font-bold text-[var(--lp-text)]">
                          Edit Right on Paper
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--lp-muted)]">
                          Tap any activity or exam question to tweak it before downloading Word (.docx).
                        </p>
                      </div>

                      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-3.5">
                        <Smartphone className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                        <p className="mt-2 text-xs font-bold text-[var(--lp-text)]">
                          Cloud Sync &amp; MoMo
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--lp-muted)]">
                          Open your saved library &amp; school crest at any printing café. Top up from GHS 5.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Quiet Institutional Footer with Public Legal Links */}
      <footer className="no-print border-t border-[var(--lp-border)] bg-[var(--lp-surface)]/80 px-4 py-4 pb-24 text-center text-[11px] text-[var(--lp-muted)] lg:pb-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <p>
            <strong className="text-[var(--lp-text)]">LearningPad GH</strong> — Ghana GES &amp; NaCCA Teacher Studio
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 font-semibold">
            <a
              href="/about"
              onClick={(e) => {
                e.preventDefault();
                openInfoRoute('about');
              }}
              className="hover:text-[var(--lp-text)] hover:underline"
            >
              About
            </a>
            <a
              href="/guides"
              onClick={(e) => {
                e.preventDefault();
                openInfoRoute('guides');
              }}
              className="hover:text-[var(--lp-text)] hover:underline"
            >
              Teacher Guides
            </a>
            <a
              href="/faq"
              onClick={(e) => {
                e.preventDefault();
                openInfoRoute('faq');
              }}
              className="hover:text-[var(--lp-text)] hover:underline"
            >
              FAQ
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                openLegalRoute('privacy');
              }}
              className="hover:text-[var(--lp-text)] hover:underline"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                openLegalRoute('terms');
              }}
              className="hover:text-[var(--lp-text)] hover:underline"
            >
              Terms of Service
            </a>
          </div>
        </div>
      </footer>

      {/* Native 4-Tab Mobile Bottom App Dock (Spacious & Uncrowded!) */}
      {!activeDoc && (
        <nav
          aria-label="Mobile navigation"
          className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--lp-border)] bg-[var(--lp-surface)]/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
            {[
              {
                id: 'studio',
                label: 'Studio',
                icon: BookOpen,
                active: activeTab === 'lesson' || activeTab === 'scheme' || activeTab === 'exam',
                pillClass:
                  activeTab === 'scheme'
                    ? 'bg-amber-600'
                    : activeTab === 'exam'
                      ? 'bg-blue-700'
                      : 'bg-emerald-700',
                onClick: () => {
                  if (!['lesson', 'scheme', 'exam'].includes(activeTab)) {
                    setActiveTab('lesson');
                  }
                },
              },
              {
                id: 'market',
                label: 'Market',
                icon: Store,
                active: activeTab === 'market',
                pillClass: 'bg-amber-600',
                onClick: () => setActiveTab('market'),
              },
              {
                id: 'library',
                label: library.length > 0 ? `Library (${library.length})` : 'Library',
                icon: FolderOpen,
                active: activeTab === 'library',
                pillClass: 'bg-slate-800 dark:bg-slate-700',
                onClick: () => setActiveTab('library'),
              },
              {
                id: 'profile',
                label: 'Profile',
                icon: UserCog,
                active: activeTab === 'profile',
                pillClass: 'bg-teal-700',
                onClick: () => setActiveTab('profile'),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <motion.button
                  key={item.id}
                  whileTap={{ scale: 0.93 }}
                  type="button"
                  onClick={item.onClick}
                  className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10px] font-bold transition-colors ${
                    item.active ? 'text-white' : 'text-[var(--lp-muted)]'
                  }`}
                >
                  {item.active && (
                    <motion.span
                      layoutId="mobileNavPill"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className={`absolute inset-0 rounded-xl ${item.pillClass}`}
                    />
                  )}
                  <Icon className={`relative z-10 h-4 w-4 ${item.active ? 'text-white' : ''}`} />
                  <span className="relative z-10 truncate">{item.label}</span>
                </motion.button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        {pricingOpen && (
          <PricingModal
            isOpen={pricingOpen}
            onClose={() => setPricingOpen(false)}
            teacherEmail={user?.email || profile.email}
            userId={user?.id || ''}
            credits={credits}
            referralCode={referralCode}
            referralCount={referralCount}
            isSignedIn={Boolean(user)}
            onOpenAuth={() => setAuthOpen(true)}
            onPaymentSuccess={handlePaymentSuccess}
          />
        )}

        {profileOpen && (
          <TeacherProfileModal
            isOpen={profileOpen}
            onClose={() => setProfileOpen(false)}
            profile={profile}
            onSave={(updated) => {
              setProfile(updated);
              if (user) saveTeacherProfileCloud(user, updated);
              showToast('School & Teacher profile updated.');
            }}
          />
        )}

        {authOpen && (
          <AuthModal
            isOpen={authOpen}
            onClose={() => setAuthOpen(false)}
            user={user}
            profile={profile}
            credits={credits}
            referralCode={referralCode}
            referralCount={referralCount}
            isAdmin={isAdmin}
            onOpenAdmin={openAdminRoute}
            onOpenProfile={() => {
              setActiveDoc(null);
              setActiveTab('profile');
            }}
            onOpenPricing={() => setPricingOpen(true)}
            onSignedOut={() => {
              setUser(null);
              setIsAdmin(false);
              setReferralCode('');
              setReferralCount(0);
              showToast('Signed out of your LearningPad account.');
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
