import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import DashboardLayout from '../../components/DashboardLayout';
import PageHeader from '../../components/PageHeader';
import { useTheme } from '../../lib/themeContext';
import { computeHolisticScore, normalizeBucket as normalizeBucketShared } from '../../lib/scoring';
import type { Extracurricular as ExtracurricularType } from '../../lib/scoring';
import { tracker } from '../../lib/analytics';
import Standing from '../../components/profile/Standing';
import { profileAdvice } from '../../lib/guidance';
import ImportActivities, { type ImportedActivity } from '../../components/ImportActivities';

/* ──────────────────────── TYPES ──────────────────────── */

interface Extracurricular {
  id: string;
  name: string;
  role: string;
  description: string;
  years: number;
  hoursPerWeek: number;
  category: string;
  /** Dates as the student wrote them (from an import), used on the résumé. */
  dates?: string;
}

interface ProfileData {
  gpa: string;
  gpaScale: '4.0' | '5.0';
  gpaWeighted: string;
  satMath: string;
  satRW: string;
  actScore: string;
  extracurriculars: Extracurricular[];
}

/* ──────────────────────── EC BUCKET SYSTEM ──────────────────────── */

const EC_BUCKETS = [
  { key: 'Internship', label: 'Internship', gradient: '', light: 'home-tint tone-sky', text: 'text-primary', border: 'border-transparent', badge: 'home-tint tone-sky text-primary', ring: 'rgb(var(--green-pencil))' },
  { key: 'Volunteering', label: 'Volunteering', gradient: '', light: 'home-tint tone-mint', text: 'text-primary', border: 'border-transparent', badge: 'home-tint tone-mint text-primary', ring: 'rgb(var(--green-pencil))' },
  { key: 'Sport', label: 'Sport', gradient: '', light: 'home-tint tone-peach', text: 'text-primary', border: 'border-transparent', badge: 'home-tint tone-peach text-primary', ring: 'rgb(var(--green-pencil))' },
  { key: 'Education Programs', label: 'Education Programs', gradient: '', light: 'home-tint tone-lavender', text: 'text-primary', border: 'border-transparent', badge: 'home-tint tone-lavender text-primary', ring: 'rgb(var(--green-pencil))' },
  { key: 'Recreational Programs', label: 'Recreational', gradient: '', light: 'home-tint tone-blush', text: 'text-primary', border: 'border-transparent', badge: 'home-tint tone-blush text-primary', ring: 'rgb(var(--green-pencil))' },
  { key: 'Research', label: 'Research', gradient: '', light: 'home-tint tone-sky', text: 'text-primary', border: 'border-transparent', badge: 'home-tint tone-sky text-primary', ring: 'rgb(var(--green-pencil))' },
  { key: 'Clubs', label: 'Clubs', gradient: '', light: 'home-tint tone-butter', text: 'text-primary', border: 'border-transparent', badge: 'home-tint tone-butter text-primary', ring: 'rgb(var(--green-pencil))' },
];

function normalizeBucket(category: string): string {
  return normalizeBucketShared(category);
}

function getBucket(category: string) {
  const normalized = normalizeBucket(category);
  return EC_BUCKETS.find(b => b.key === normalized) || EC_BUCKETS[6];
}

/* ──────────────────────── DESCRIPTION REVISION ENGINE ──────────────────────── */

const STRONG_VERBS = ['led', 'founded', 'organized', 'created', 'designed', 'managed', 'coordinated', 'developed', 'implemented', 'spearheaded', 'launched', 'initiated', 'established', 'built', 'directed', 'mentored', 'trained', 'produced', 'achieved', 'increased', 'improved', 'raised', 'served', 'facilitated', 'advocated', 'pioneered', 'cultivated', 'transformed'];

const FILLER_WORDS = ['basically', 'really', 'very', 'just', 'actually', 'kind of', 'sort of', 'i think', 'i guess', 'pretty much', 'definitely', 'literally'];

const CATEGORY_VERB_MAP: Record<string, string[]> = {
  'Internship': ['Contributed', 'Collaborated', 'Executed', 'Analyzed', 'Delivered'],
  'Volunteering': ['Served', 'Supported', 'Advocated', 'Organized', 'Mobilized'],
  'Sport': ['Competed', 'Trained', 'Captained', 'Led', 'Achieved'],
  'Education Programs': ['Completed', 'Mastered', 'Studied', 'Earned', 'Excelled'],
  'Recreational Programs': ['Performed', 'Created', 'Produced', 'Directed', 'Showcased'],
  'Research': ['Investigated', 'Analyzed', 'Published', 'Presented', 'Discovered'],
  'Clubs': ['Led', 'Founded', 'Organized', 'Managed', 'Grew'],
};

const CATEGORY_TEMPLATES: Record<string, string> = {
  'Internship': '"Executed [specific deliverables] as [role] at [company], collaborating with [team]. Resulted in [measurable outcome]."',
  'Volunteering': '"Served [X] hours weekly as [role] for [org], [specific duties]. Impacted [number] of [people/families/students]."',
  'Sport': '"Competed as [position] on [team], training [X] hrs/week. Achieved [record/award]. Led team through [challenge]."',
  'Education Programs': '"Selected for [program name], a [selective] program in [subject]. Completed [project]. Earned [recognition]."',
  'Recreational Programs': '"Performed/created [work] as [role] in [group]. Showcased at [venue/event]. Grew skills in [area]."',
  'Research': '"Investigated [topic] under [mentor] at [institution]. Used [methodology]. Presented findings at [venue]."',
  'Clubs': '"Grew [club] membership from [X] to [Y] as [role]. Organized [events]. Raised [funds] for [cause]."',
};

interface RevisionResult {
  polished: string | null;
  concise: string | null;
  tips: string[];
  template: string;
}

function generateRevisions(desc: string, name: string, role: string, category: string): RevisionResult | null {
  const bucket = normalizeBucket(category);
  const template = CATEGORY_TEMPLATES[bucket] || CATEGORY_TEMPLATES['Clubs'];

  if (!desc || desc.trim().length < 15) return { polished: null, concise: null, tips: [], template };

  const text = desc.trim();
  const tips: string[] = [];
  const hasNumbers = /\d+/.test(text);
  const startsWithAction = STRONG_VERBS.some(v => text.toLowerCase().startsWith(v));
  const hasImpact = /(?:result|impact|achiev|improv|increas|rais|serv|award|recogni|select|won|earned|published|present)/i.test(text);
  const hasFillers = FILLER_WORDS.some(f => new RegExp(`\\b${f}\\b`, 'i').test(text));
  const wordCount = text.split(/\s+/).length;

  if (!hasNumbers) tips.push('Add specific numbers to quantify your impact (e.g., "mentored 15 students" or "raised $2,000")');
  if (!startsWithAction) {
    const verbs = CATEGORY_VERB_MAP[bucket] || STRONG_VERBS.slice(0, 4);
    tips.push(`Start with a strong action verb: ${verbs.slice(0, 3).join(', ')}`);
  }
  if (!hasImpact) tips.push('Mention a specific outcome or achievement to show measurable impact');
  if (wordCount < 15) tips.push('Expand your description to highlight your specific contributions');
  if (wordCount > 80) tips.push('Consider trimming to your most impressive 2-3 contributions');

  // Generate polished version
  let polished: string | null = null;
  if (hasFillers || !startsWithAction) {
    let p = text;
    for (const f of FILLER_WORDS) {
      p = p.replace(new RegExp(`\\b${f}\\b\\s*`, 'gi'), '');
    }
    p = p.replace(/\s{2,}/g, ' ').trim();

    if (!startsWithAction && role && name) {
      const verb = (CATEGORY_VERB_MAP[bucket] || ['Contributed'])[0];
      const prep = bucket === 'Sport' ? 'in' : 'for';
      p = `${verb} as ${role} ${prep} ${name}, ${p.charAt(0).toLowerCase()}${p.slice(1)}`;
      if (!p.endsWith('.') && !p.endsWith('!')) p += '.';
    }
    if (p !== text) polished = p;
  }

  // Generate concise version
  let concise: string | null = null;
  if (wordCount > 25) {
    let c = text;
    for (const f of FILLER_WORDS) {
      c = c.replace(new RegExp(`\\b${f}\\b\\s*`, 'gi'), '');
    }
    const sentences = c.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 5);
    if (sentences.length > 2) c = sentences.slice(0, 2).join(' ');
    c = c.replace(/\s{2,}/g, ' ').trim();
    if (c.length < text.length * 0.85 && c !== text) concise = c;
  }

  return { polished, concise, tips, template };
}

/* ──────────────────────── DIVERSITY & DEPTH SCORING ──────────────────────── */

function computeDiversityScore(ecs: Extracurricular[]) {
  const buckets = new Set(ecs.map(ec => normalizeBucket(ec.category)));
  const totalBuckets = EC_BUCKETS.length;
  const filledBuckets = buckets.size;
  const score = Math.round((filledBuckets / totalBuckets) * 100);
  const missing = EC_BUCKETS.filter(b => !buckets.has(b.key)).map(b => b.label);

  let feedback = '';
  if (filledBuckets === totalBuckets) feedback = 'Exceptional breadth across all activity categories.';
  // Missing categories are shown once, in the coverage legend below, so the
  // feedback no longer repeats their names.
  else if (filledBuckets >= 5) feedback = 'Strong breadth across activity types.';
  else if (filledBuckets >= 3) feedback = 'Good foundation. One or two new activity types would round it out.';
  else if (filledBuckets >= 1) feedback = 'Narrow focus so far. Admissions officers value well-rounded profiles.';
  else feedback = 'Add activities to see your breadth score.';

  return { score, filledBuckets, totalBuckets, missing, feedback };
}

function computeDepthScore(ecs: Extracurricular[]) {
  if (ecs.length === 0) return { score: 0, feedback: 'Add activities to see your depth score.' };

  const depths = ecs.map(ec => {
    const yearWeight = Math.min(ec.years, 4) / 4;
    const hourWeight = Math.min(ec.hoursPerWeek, 20) / 20;
    return (yearWeight * 0.6 + hourWeight * 0.4) * 100;
  });
  const avgDepth = depths.reduce((a, b) => a + b, 0) / depths.length;
  const longTermBonus = Math.min(ecs.filter(ec => ec.years >= 4).length * 5, 15);
  const commitBonus = Math.min(ecs.filter(ec => ec.hoursPerWeek >= 10).length * 3, 10);
  const score = Math.min(100, Math.round(avgDepth + longTermBonus + commitBonus));

  let feedback = '';
  if (score >= 80) feedback = 'Exceptional depth. Your sustained commitment stands out.';
  else if (score >= 60) feedback = 'Strong commitment. Consider deepening involvement in your key activities.';
  else if (score >= 40) feedback = 'Moderate depth. Aim for 2+ years and 5+ hrs/week in core activities.';
  else feedback = 'Pick one or two activities and stay with them. Time spent shows.';

  return { score, feedback };
}

/* ──────────────────────── SCORE RING ──────────────────────── */

function ScoreRing({ score, label, size = 100, color = 'rgb(var(--green-pencil))', glowColor }: { score: number; label: string; size?: number; color?: string; glowColor?: string }) {
  const r = (size - 14) / 2;
  const c = Math.PI * 2 * r;
  const offset = c - (score / 100) * c;
  const glow = glowColor || color;
  const tier = score >= 80 ? 'Excellent' : score >= 60 ? 'Strong' : score >= 40 ? 'Building' : 'Start Here';
  const tierColor = score >= 80 ? '#c0bab3' : score >= 60 ? '#a19c96' : score >= 40 ? '#ccc8c0' : '#a6a19a';
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <defs>
            <linearGradient id={`ring-grad-${label.replace(/\s/g, '')}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={color} />
              <stop offset="100%" stopColor={glow} />
            </linearGradient>
          </defs>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e7e7e7" strokeWidth="6" opacity="1" />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#ring-grad-${label.replace(/\s/g, '')})`} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset} className="transition-all duration-1000" />
        </svg>
        {/* The ring keeps its vivid brand color (a graphic, exempt from text
            contrast rules); the numeral and tier read in high-contrast ink so
            they stay legible in both themes. */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold font-display viz-numeral">{score}</span>
          <span className="text-[8px] font-bold uppercase tracking-widest viz-caption">{tier}</span>
        </div>
      </div>
      <p className="text-xs font-bold text-slate-400 text-center tracking-wide">{label}</p>
    </div>
  );
}

/* ──────────────────────── DESCRIPTION SUGGESTIONS COMPONENT ──────────────────────── */

function DescriptionSuggestions({
  description,
  name,
  role,
  category,
  onApply,
}: {
  description: string;
  name: string;
  role: string;
  category: string;
  onApply: (newDesc: string) => void;
}) {
  const result = useMemo(() => generateRevisions(description, name, role, category), [description, name, role, category]);
  if (!result) return null;

  const { polished, concise, tips, template } = result;
  const hasSuggestions = polished || concise || tips.length > 0;

  return (
    <div className="mt-2 space-y-2">
      {/* Template hint (always visible) */}
      <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Strong description template</p>
        <p className="text-xs text-slate-500 italic leading-relaxed">{template}</p>
      </div>

      {hasSuggestions && (
        <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-100">
          <p className="text-[10px] font-semibold text-indigo-500 uppercase tracking-wider mb-2">Suggested revisions</p>

          {polished && (
            <div className="mb-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-indigo-600">Polished version</span>
                <button
                  onClick={() => onApply(polished)}
                  className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-800 underline underline-offset-2"
                >
                  Use this
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed bg-white/60 rounded p-2">{polished}</p>
            </div>
          )}

          {concise && (
            <div className="mb-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-purple-600">Concise version</span>
                <button
                  onClick={() => onApply(concise)}
                  className="text-[10px] font-semibold text-purple-600 hover:text-purple-800 underline underline-offset-2"
                >
                  Use this
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed bg-white/60 rounded p-2">{concise}</p>
            </div>
          )}

          {tips.length > 0 && (
            <div>
              <p className="text-[10px] font-bold text-slate-500 mb-1">Tips to improve</p>
              <ul className="space-y-1">
                {tips.map((tip, i) => (
                  <li key={i} className="text-[11px] text-slate-600 flex items-start gap-1.5">
                    <span className="text-indigo-400 mt-0.5 flex-shrink-0">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────── MAIN COMPONENT ──────────────────────── */

export default function StudentProfile() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login');
  }, [status, router]);

  const [profile, setProfile] = useState<ProfileData>({
    gpa: '', gpaScale: '4.0', gpaWeighted: '', satMath: '', satRW: '', actScore: '', extracurriculars: [],
  });

  const [showAddEC, setShowAddEC] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importNote, setImportNote] = useState('');
  // /dashboard/profile?import=1 (from the résumé page) opens the importer
  useEffect(() => { if (router.query.import === '1') setShowImport(true); }, [router.query.import]);
  const [newEC, setNewEC] = useState<Omit<Extracurricular, 'id'>>({
    name: '', role: '', description: '', years: 0, hoursPerWeek: 0, category: 'Clubs',
  });
  const [editingEcId, setEditingEcId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');

  const [scored, setScored] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // If the profile can't be loaded, the form is blank, and autosaving it
  // would PUT that blank form over the student's real profile.
  const [loadFailed, setLoadFailed] = useState(false);

  // Load profile
  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/profile')
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(data => {
        if (data.profile) {
          const p = data.profile;
          setProfile({
            gpa: p.gpa != null ? p.gpa.toString() : '',
            gpaScale: (p.gpaScale as '4.0' | '5.0') || '4.0',
            gpaWeighted: p.gpaWeighted != null ? p.gpaWeighted.toString() : '',
            satMath: p.satMath != null ? p.satMath.toString() : '',
            satRW: p.satRW != null ? p.satRW.toString() : '',
            actScore: p.actScore != null ? p.actScore.toString() : '',
            extracurriculars: (p.extracurriculars as Extracurricular[]) || [],
          });
          if (p.holisticScore != null) setScored(true);
        }
        setLoaded(true);
      })
      .catch(() => { setLoadFailed(true); setLoaded(true); });
  }, [status]);

  const results = useMemo(() => computeHolisticScore({
    ...profile,
    gpaWeighted: profile.gpaWeighted || null,
    actScore: profile.actScore || null,
  }), [profile]);
  const diversity = useMemo(() => computeDiversityScore(profile.extracurriculars), [profile.extracurriculars]);
  const depth = useMemo(() => computeDepthScore(profile.extracurriculars), [profile.extracurriculars]);
  const advice = useMemo(() => profileAdvice(profile), [profile]);

  // Group ECs by bucket
  const ecsByBucket = useMemo(() => {
    const grouped: Record<string, Extracurricular[]> = {};
    for (const ec of profile.extracurriculars) {
      const bucket = normalizeBucket(ec.category);
      if (!grouped[bucket]) grouped[bucket] = [];
      grouped[bucket].push(ec);
    }
    return grouped;
  }, [profile.extracurriculars]);

  // Save profile
  const saveProfile = useCallback(async (showScore: boolean) => {
    setSaving(true);
    const res = computeHolisticScore(profile);
    try {
      await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gpa: profile.gpa || null,
          gpaScale: profile.gpaScale,
          gpaWeighted: profile.gpaWeighted || null,
          satMath: profile.satMath || null,
          satRW: profile.satRW || null,
          actScore: profile.actScore || null,
          extracurriculars: profile.extracurriculars,
          holisticScore: showScore ? res.holistic : null,
          gpaScore: showScore ? res.gpaScore : null,
          satScore: showScore ? res.satScore : null,
          ecScore: showScore ? res.ecScore : null,
        }),
      });
    } catch (e) { /* silent */ }
    setSaving(false);
    tracker.feature('profile', 'save', { ecCount: profile.extracurriculars.length, scored: showScore });
  }, [profile]);

  const addExtracurricular = () => {
    if (!newEC.name.trim()) return;
    const years = newEC.years || 1;
    const hoursPerWeek = newEC.hoursPerWeek || 1;
    setProfile(prev => ({
      ...prev,
      extracurriculars: [...prev.extracurriculars, { ...newEC, years, hoursPerWeek, id: `ec_${Date.now()}` }],
    }));
    setNewEC({ name: '', role: '', description: '', years: 0, hoursPerWeek: 0, category: 'Clubs' });
    setShowAddEC(false);
  };

  // Activities brought in from the student's own document (ImportActivities).
  // They join the list and the usual autosave picks them up.
  const addImported = (acts: ImportedActivity[]) => {
    const stamp = Date.now();
    setProfile(prev => ({
      ...prev,
      extracurriculars: [...prev.extracurriculars, ...acts.map((a, i) => ({ ...a, id: `ec_${stamp}_${i}` }))],
    }));
    setImportNote(`Added ${acts.length} ${acts.length === 1 ? 'activity' : 'activities'}. Open any one to edit it.`);
    tracker.feature('activity-import', 'added', { count: acts.length });
  };
  // Honors, skills and school found in the document go to the résumé, without
  // overwriting anything the student already wrote there.
  const saveResumeExtras = async (extras: { honors: string[]; skills: string[]; education: { school?: string; gradYear?: string } }) => {
    try {
      await fetch('/api/resume', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ merge: extras }) });
    } catch { /* the activities are what matter; the résumé can be filled in later */ }
  };

  const removeEC = (id: string) => {
    if (!window.confirm('Remove this activity? This cannot be undone.')) return;
    setProfile(prev => ({ ...prev, extracurriculars: prev.extracurriculars.filter(ec => ec.id !== id) }));
    if (editingEcId === id) setEditingEcId(null);
  };

  const updateEC = (id: string, updates: Partial<Extracurricular>) => {
    setProfile(prev => ({
      ...prev,
      extracurriculars: prev.extracurriculars.map(ec => ec.id === id ? { ...ec, ...updates } : ec),
    }));
  };

  const updateECDescription = (id: string, description: string) => {
    updateEC(id, { description });
  };

  const startEditEC = (ec: Extracurricular) => {
    setEditingEcId(ec.id);
    setEditDescription(ec.description);
  };

  const saveEditEC = () => {
    if (editingEcId) {
      updateECDescription(editingEcId, editDescription);
      setEditingEcId(null);
    }
  };

  // Full edit mode for an activity
  const [fullEditId, setFullEditId] = useState<string | null>(null);
  const [fullEditData, setFullEditData] = useState<Extracurricular | null>(null);

  const startFullEdit = (ec: Extracurricular) => {
    setFullEditId(ec.id);
    setFullEditData({ ...ec });
  };

  const saveFullEdit = () => {
    if (fullEditId && fullEditData) {
      updateEC(fullEditId, fullEditData);
      setFullEditId(null);
      setFullEditData(null);
    }
  };

  // Auto-save
  useEffect(() => {
    if (!loaded || loadFailed) return;
    const timer = setTimeout(() => { saveProfile(scored); }, 1500);
    return () => clearTimeout(timer);
  }, [profile, scored, loaded, loadFailed, saveProfile]);

  if (status !== 'authenticated') return null;

  const totalSAT = (parseInt(profile.satMath) || 0) + (parseInt(profile.satRW) || 0);
  const activeBuckets = EC_BUCKETS.filter(b => ecsByBucket[b.key]?.length);

  return (
    <DashboardLayout>
      <Head><title>My Profile | AdmitsOnly Dashboard</title></Head>
      {loadFailed && (
        <div role="alert" className="mb-4 rounded-xl border-[1.5px] border-red-pencil bg-white px-4 py-3 text-sm text-primary">
          We couldn&apos;t load your profile, so nothing here will be saved yet (that keeps your saved profile safe).{' '}
          <button onClick={() => window.location.reload()} className="font-semibold underline underline-offset-2">Try again</button>
        </div>
      )}

      <div className="space-y-8">
        <PageHeader
          eyebrow="Profile"
          title="My Profile"
          subtitle="Track your activities, build your profile, and get personalized guidance."
          actions={saving ? <span className="text-xs text-slate-400 animate-pulse">Saving…</span> : undefined}
        />

        <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          {/* ─── INPUT COLUMN ─── */}
          <div className="space-y-6">
            {/* Academic Stats */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6">
              <h3 className="text-lg font-bold font-display text-primary mb-5">Academic Stats</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-primary mb-1.5">GPA</label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <input type="number" step="0.01" min="0" max="4.0" value={profile.gpa} onChange={(e) => setProfile({ ...profile, gpa: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent" placeholder="e.g. 3.85" />
                      <p className="text-[11px] text-slate-400 mt-1">Unweighted (out of 4.0)</p>
                    </div>
                    <div>
                      <input type="number" step="0.01" min="0" max="5.0" value={profile.gpaWeighted} onChange={(e) => setProfile({ ...profile, gpaWeighted: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent" placeholder="e.g. 4.35" />
                      <p className="text-[11px] text-slate-400 mt-1">Weighted (out of 5.0)</p>
                    </div>
                  </div>
                  {parseFloat(profile.gpaWeighted) > parseFloat(profile.gpa) && parseFloat(profile.gpa) > 0 && (
                    <p className="text-[11px] text-accent font-semibold mt-2">Course rigor bonus applied for AP/Honors coursework</p>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <label className="block text-sm font-medium text-primary">SAT Scores</label>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">Optional</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <input type="number" min="200" max="800" value={profile.satMath} onChange={(e) => setProfile({ ...profile, satMath: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent" placeholder="Math (200-800)" />
                      <p className="text-[11px] text-slate-400 mt-1">Math</p>
                    </div>
                    <div>
                      <input type="number" min="200" max="800" value={profile.satRW} onChange={(e) => setProfile({ ...profile, satRW: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent" placeholder="R&W (200-800)" />
                      <p className="text-[11px] text-slate-400 mt-1">Reading & Writing</p>
                    </div>
                  </div>
                  {totalSAT > 0 && <p className="text-xs text-accent font-semibold mt-2">Total: {totalSAT} / 1600</p>}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <label className="block text-sm font-medium text-primary">ACT Composite</label>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">Optional</span>
                  </div>
                  <input type="number" min="1" max="36" value={profile.actScore} onChange={(e) => setProfile({ ...profile, actScore: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent" placeholder="1-36" />
                  {parseInt(profile.actScore) > 0 && totalSAT > 0 && (
                    <p className="text-[11px] text-slate-400 mt-1">Best score used for matching (SAT {totalSAT} vs ACT {profile.actScore})</p>
                  )}
                  {totalSAT === 0 && !(parseInt(profile.actScore) > 0) && (
                    <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                      Applying test-optional? Leave both blank. Your score will be weighted on GPA,
                      course rigor and activities instead. Skipping tests doesn't lower your score.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* ─── ACTIVITY TRACKER WITH BUCKETS ─── */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-2.5 whitespace-nowrap">
                  <h3 className="text-lg font-bold font-display text-primary">Activity Tracker</h3>
                  {profile.extracurriculars.length > 0 && (
                    <span className="px-2 py-0.5 bg-accent/10 text-accent text-[10px] font-bold rounded-full">
                      {profile.extracurriculars.length} {profile.extracurriculars.length === 1 ? 'activity' : 'activities'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setShowImport(true)} className="px-3 py-1.5 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                    Import from a doc
                  </button>
                  <button onClick={() => setShowAddEC(true)} className="px-3 py-1.5 text-xs font-semibold text-accent border border-accent/30 rounded-lg hover:bg-accent/5 transition-colors">
                    + Add Activity
                  </button>
                </div>
              </div>

              {/* Empty state */}
              {profile.extracurriculars.length === 0 && !showAddEC && (
                <div className="text-center py-8">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 flex items-center justify-center mb-3">
                    <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                  </div>
                  <p className="text-sm text-slate-500">Add your activities, clubs, sports, and volunteer work.</p>
                  <p className="text-xs text-slate-400 mt-1">Activities are grouped by category so you can track your profile balance.</p>
                  <button onClick={() => setShowImport(true)} className="mt-4 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                    Already have a list? Import it
                  </button>
                </div>
              )}

              {importNote && (
                <p role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
                  <span>{importNote}</span>
                  <button onClick={() => setImportNote('')} aria-label="Dismiss" className="text-emerald-700 hover:text-emerald-900">×</button>
                </p>
              )}
              {showImport && (
                <ImportActivities
                  existing={profile.extracurriculars}
                  onAdd={addImported}
                  onExtras={saveResumeExtras}
                  onClose={() => setShowImport(false)}
                />
              )}

              {/* Bucket-grouped EC display */}
              <div className="space-y-4">
                {activeBuckets.map(bucket => {
                  const ecs = ecsByBucket[bucket.key] || [];
                  return (
                    <div key={bucket.key} className="space-y-2">
                      {/* Bucket header */}
                      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${bucket.light} ${bucket.border} border`}>
                        <div className={`w-2 h-2 rounded-full`} style={{ backgroundColor: bucket.ring }} />
                        <span className={`text-xs font-bold ${bucket.text}`}>{bucket.label}</span>
                        <span className={`text-[10px] font-medium ${bucket.text} opacity-60`}>({ecs.length})</span>
                      </div>

                      {/* EC cards in this bucket */}
                      {ecs.map(ec => (
                        <div key={ec.id} className={`ml-2 p-4 rounded-xl bg-surface border ${bucket.border} group transition-all`}>
                          {fullEditId === ec.id && fullEditData ? (
                            /* ── Full Edit Form ── */
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input type="text" value={fullEditData.name} onChange={e => setFullEditData({ ...fullEditData, name: e.target.value })} placeholder="Activity name" className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                                <input type="text" value={fullEditData.role} onChange={e => setFullEditData({ ...fullEditData, role: e.target.value })} placeholder="Your role" className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                              </div>
                              <textarea
                                value={fullEditData.description}
                                onChange={e => setFullEditData({ ...fullEditData, description: e.target.value })}
                                rows={3}
                                placeholder="Describe your involvement..."
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-accent/30 resize-none"
                              />
                              <DescriptionSuggestions
                                description={fullEditData.description}
                                name={fullEditData.name}
                                role={fullEditData.role}
                                category={fullEditData.category}
                                onApply={d => setFullEditData({ ...fullEditData, description: d })}
                              />
                              <div className="grid grid-cols-3 gap-3">
                                <select value={fullEditData.category} onChange={e => setFullEditData({ ...fullEditData, category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-accent/30">
                                  {EC_BUCKETS.map(b => (<option key={b.key} value={b.key}>{b.label}</option>))}
                                </select>
                                <div>
                                  <input type="number" min="1" max="12" value={fullEditData.years || ''} onChange={e => setFullEditData({ ...fullEditData, years: e.target.value === '' ? 0 : Math.min(12, Math.max(0, parseInt(e.target.value) || 0)) })} placeholder="Years" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                                  <p className="text-[10px] text-slate-400 mt-0.5">Years</p>
                                </div>
                                <div>
                                  <input type="number" min="1" max="40" value={fullEditData.hoursPerWeek || ''} onChange={e => setFullEditData({ ...fullEditData, hoursPerWeek: e.target.value === '' ? 0 : Math.min(40, Math.max(0, parseInt(e.target.value) || 0)) })} placeholder="Hrs/wk" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                                  <p className="text-[10px] text-slate-400 mt-0.5">Hrs/week</p>
                                </div>
                              </div>
                              <div className="flex gap-2 justify-end">
                                <button onClick={() => { setFullEditId(null); setFullEditData(null); }} className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-700">Cancel</button>
                                <button onClick={saveFullEdit} className="px-3 py-1.5 text-xs font-semibold text-white bg-accent rounded-lg hover:bg-accent/90 transition-colors">Save Changes</button>
                              </div>
                            </div>
                          ) : (
                            /* ── Normal Display ── */
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <p className="text-sm font-semibold text-primary">{ec.name}</p>
                                </div>
                                <p className="text-xs text-slate-600 font-medium">{ec.role}</p>

                                {/* Description — inline edit mode */}
                                {editingEcId === ec.id ? (
                                  <div className="mt-2">
                                    <textarea
                                      value={editDescription}
                                      onChange={e => setEditDescription(e.target.value)}
                                      rows={3}
                                      className="w-full px-3 py-2 rounded-lg border border-accent/30 text-xs focus:outline-none focus:ring-2 focus:ring-accent/30 resize-none"
                                      autoFocus
                                    />
                                    <DescriptionSuggestions
                                      description={editDescription}
                                      name={ec.name}
                                      role={ec.role}
                                      category={ec.category}
                                      onApply={(d) => setEditDescription(d)}
                                    />
                                    <div className="flex gap-2 mt-2">
                                      <button onClick={() => setEditingEcId(null)} className="text-[11px] text-slate-400 hover:text-slate-600">Cancel</button>
                                      <button onClick={saveEditEC} className="text-[11px] text-accent font-semibold hover:text-accent/80">Save</button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{ec.description}</p>
                                )}

                                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                                  <p className="text-[11px] text-slate-400">{ec.years} yr{ec.years !== 1 ? 's' : ''} &middot; {ec.hoursPerWeek} hrs/wk</p>
                                  {editingEcId !== ec.id && (
                                    <button onClick={() => startEditEC(ec)} className="text-[10px] text-indigo-500 font-semibold hover:text-indigo-700 transition-opacity">
                                      Improve description
                                    </button>
                                  )}
                                </div>
                              </div>
                              {/* Always-visible action buttons */}
                              <div className="flex items-center gap-1 shrink-0">
                                <button onClick={() => startFullEdit(ec)} className="p-1.5 text-slate-400 hover:text-accent hover:bg-accent/10 rounded-lg transition-colors" title="Edit activity">
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                </button>
                                <button onClick={() => removeEC(ec.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Remove activity">
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

              {/* ─── ADD ACTIVITY FORM ─── */}
              {showAddEC && (
                <div className="mt-4 p-4 rounded-xl bg-accent/5 border border-accent/10 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <input type="text" value={newEC.name} onChange={e => setNewEC({ ...newEC, name: e.target.value })} placeholder="Activity name" className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                    <input type="text" value={newEC.role} onChange={e => setNewEC({ ...newEC, role: e.target.value })} placeholder="Your role (e.g. President)" className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                  </div>
                  <textarea
                    value={newEC.description}
                    onChange={e => setNewEC({ ...newEC, description: e.target.value })}
                    placeholder="Describe your involvement and impact..."
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 resize-none"
                  />

                  {/* Live description suggestions */}
                  <DescriptionSuggestions
                    description={newEC.description}
                    name={newEC.name}
                    role={newEC.role}
                    category={newEC.category}
                    onApply={d => setNewEC({ ...newEC, description: d })}
                  />

                  <div className="grid grid-cols-3 gap-3">
                    <select value={newEC.category} onChange={e => setNewEC({ ...newEC, category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-accent/30">
                      {EC_BUCKETS.map(b => (<option key={b.key} value={b.key}>{b.label}</option>))}
                    </select>
                    <div>
                      <input type="number" min="1" max="12" value={newEC.years || ''} onChange={e => setNewEC({ ...newEC, years: e.target.value === '' ? 0 : Math.min(12, Math.max(0, parseInt(e.target.value) || 0)) })} placeholder="1-12" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                      <p className="text-[10px] text-slate-400 mt-0.5">Years</p>
                    </div>
                    <div>
                      <input type="number" min="1" max="40" value={newEC.hoursPerWeek || ''} onChange={e => setNewEC({ ...newEC, hoursPerWeek: e.target.value === '' ? 0 : Math.min(40, Math.max(0, parseInt(e.target.value) || 0)) })} placeholder="1-40" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30" />
                      <p className="text-[10px] text-slate-400 mt-0.5">Hrs/week</p>
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setShowAddEC(false)} className="px-4 py-2 text-sm font-medium text-slate-500 hover:text-slate-700">Cancel</button>
                    <button onClick={addExtracurricular} className="px-4 py-2 text-sm font-semibold text-white bg-accent rounded-lg hover:bg-accent/90 transition-colors">Add Activity</button>
                  </div>
                </div>
              )}
            </div>

            {/* Evaluate button */}
            <button
              onClick={() => { setScored(true); saveProfile(true); }}
              disabled={!profile.gpa && !profile.satMath}
              className="btn-primary w-full text-base disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Evaluate My Profile
            </button>
          </div>

          {/* ─── RESULTS COLUMN ─── */}
          <div className="space-y-6">

            {/* ─── EC SCOREBOARD (always visible when there are ECs) ─── */}
            {profile.extracurriculars.length > 0 && (
              <div className="relative overflow-hidden bg-white border border-slate-200 rounded-2xl p-6">
                <h3 className="relative text-lg font-bold font-display text-slate-800 mb-5">Activity Scoreboard</h3>

                <div className="relative flex items-center justify-around gap-4 mb-6">
                  <ScoreRing score={diversity.score} label="Breadth" size={95} />
                  <ScoreRing score={depth.score} label="Depth" size={95} />
                  <ScoreRing score={results.ecScore} label="Overall EC" size={95} />
                </div>

                {/* Category coverage bar */}
                <div className="relative mb-4">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Category Coverage ({diversity.filledBuckets}/{diversity.totalBuckets})</p>
                  <div className="flex gap-1.5">
                    {EC_BUCKETS.map(b => {
                      const filled = ecsByBucket[b.key]?.length > 0;
                      return (
                        <div key={b.key} title={b.label} className={`flex-1 h-3 rounded-full transition-all ${filled ? '' : 'bg-slate-100'}`} style={filled ? { backgroundColor: b.ring } : undefined} />
                      );
                    })}
                  </div>
                  {/* Seven coloured segments meant nothing without hovering each
                      one (impossible on a phone). A visible legend says which is
                      which, and shows the gaps in place. */}
                  <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5">
                    {EC_BUCKETS.map(b => {
                      const filled = ecsByBucket[b.key]?.length > 0;
                      return (
                        <span key={b.key} className={`inline-flex items-center gap-1.5 text-[13px] ${filled ? 'text-slate-600' : 'text-amber-700'}`}>
                          {filled
                            ? <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.ring }} />
                            : <span className="w-2 h-2 rounded-full border border-amber-500" />}
                          {filled ? b.label : `${b.label} (none yet)`}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Feedback */}
                <div className="relative space-y-2">
                  <div className="p-3 rounded-xl bg-violet-50 border border-violet-200">
                    <p className="text-[10px] font-semibold text-violet-600 uppercase tracking-wider">Breadth</p>
                    <p className="text-xs text-violet-700 mt-0.5">{diversity.feedback}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200">
                    <p className="text-[10px] font-semibold text-cyan-600 uppercase tracking-wider">Depth</p>
                    <p className="text-xs text-cyan-700 mt-0.5">{depth.feedback}</p>
                  </div>
                </div>

              </div>
            )}

            {/* ─── ADVICE ─── */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6">
              <h3 className="text-lg font-bold font-display text-primary">What to work on</h3>
              <p className="mt-1 text-sm text-slate-500">Based on what you&apos;ve filled in. It updates as you type.</p>
              <dl className="mt-4 divide-y divide-slate-100">
                {advice.map((a) => (
                  <div key={a.id} className="py-3.5 first:pt-0 last:pb-0">
                    <dt className="text-[15px] font-semibold text-primary">{a.title}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-slate-600">{a.text}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* ─── HOLISTIC EVALUATION ─── */}
            {!scored ? (
              <div className="relative overflow-hidden bg-white border border-slate-200 rounded-2xl p-8 text-center">
                <div className="relative">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-50 border border-violet-200 flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 text-violet-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                  <h3 className="text-lg font-bold font-display text-slate-800">Your score will show here</h3>
                  <p className="text-sm text-slate-500 mt-2 max-w-xs mx-auto">Fill in your GPA and activities, then choose &ldquo;Evaluate My Profile&rdquo;. Test scores are optional.</p>
                </div>
              </div>
            ) : (
              <>
                <div className="relative overflow-hidden bg-white border border-slate-200 rounded-2xl p-6">
                  <h3 className="relative text-lg font-bold font-display text-slate-800">Your profile score</h3>
                  <p className="mt-1 mb-5 text-sm text-slate-500">Our own score, for tracking your progress. Colleges don&apos;t use it or see it.</p>
                  <div className="relative flex items-center justify-around gap-4">
                    <ScoreRing score={results.holistic} label="Overall Score" size={115} />
                  </div>

                  <div className="relative mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Score Breakdown</p>
                    <div className="space-y-3">
                      {[
                        { label: 'GPA', score: results.gpaScore, weight: results.weights.gpa, color: 'fam-1' },
                        { label: 'Test scores', score: results.satScore, weight: results.weights.test, color: 'fam-2' },
                        { label: 'Activities', score: results.ecScore, weight: results.weights.ec, color: 'fam-3' },
                      ].filter((item) => item.weight > 0).map(item => (
                        <div key={item.label}>
                          <div className="flex justify-between text-sm mb-1.5">
                            <span className="font-medium text-slate-700">{item.label} <span className="text-slate-400 text-xs">({item.weight}%)</span></span>
                            <span className="font-bold text-slate-800">{item.score}<span className="text-slate-400 text-xs">/100</span></span>
                          </div>
                          <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                            <div className={`h-full ${item.color} rounded-full transition-all duration-700`} style={{ width: `${item.score}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {(results.rigorBonus > 0 || results.actEquivalent > 0) && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {results.rigorBonus > 0 && (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-violet-50 text-violet-600 border border-violet-200">
                          +{results.rigorBonus} rigor bonus
                        </span>
                      )}
                      {results.actEquivalent > 0 && (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-200">
                          ACT {results.actEquivalent} equivalent
                        </span>
                      )}
                      {results.bestTestScore > 0 && results.bestTestScore !== results.totalSAT && (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-50 text-cyan-600 border border-cyan-200">
                          Best: {results.bestTestScore} SAT-eq
                        </span>
                      )}
                    </div>
                  )}

                  {results.ecFeedback && (
                    <div className="relative mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                      <p className="text-xs font-semibold text-emerald-600 uppercase tracking-wider mb-1">What your activities show</p>
                      <p className="text-sm text-emerald-700">{results.ecFeedback.split(' | ').join('. ')}</p>
                    </div>
                  )}
                </div>

                <Standing gpa={results.normalizedGpa} sat={results.bestTestScore} fromAct={results.bestTestScore !== results.totalSAT} />
              </>
            )}
          </div>
        </div>

        {/* The connection code and connected people live in Settings; this
            page used to repeat the whole block. One line points there. */}
        <Link href="/dashboard/settings#share" className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-5 py-4 text-sm text-slate-600 hover:text-primary hover:bg-slate-50 transition-colors">
          <span>Share your progress with a parent or tutor, or see who you&apos;re connected to.</span>
          <span className="font-semibold text-accent whitespace-nowrap">Settings →</span>
        </Link>
      </div>
    </DashboardLayout>
  );
}
