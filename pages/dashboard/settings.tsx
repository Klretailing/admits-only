import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useEffect, useState, useCallback } from 'react';
import Head from 'next/head';
import DashboardLayout from '../../components/DashboardLayout';
import PageHeader from '../../components/PageHeader';
import ChangePasswordForm from '../../components/ChangePasswordForm';
import EmailPreferences from '../../components/EmailPreferences';
import BirthDateCard from '../../components/BirthDateCard';
import { Ico, Key, ShieldCheck, User, UsersThree } from '../../components/icons';

interface Connection {
  id: string;
  studentId?: string;
  connectedUserId?: string;
  role: string;
  createdAt: string;
  studentName?: string;
  studentEmail?: string;
  connectedName?: string;
  connectedEmail?: string;
}

export default function StudentSettings() {
  const { data: session, status } = useSession();
  const router = useRouter();
  useEffect(() => { if (status === 'unauthenticated') router.push('/auth/login'); }, [status, router]);

  const [myCode, setMyCode] = useState('');
  const [connectionsAsStudent, setConnectionsAsStudent] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [removeConfirm, setRemoveConfirm] = useState<string | null>(null);

  const fetchData = useCallback(() => {
    fetch('/api/connection-code')
      .then(r => r.json())
      .then(data => {
        setMyCode(data.code || '');
        setConnectionsAsStudent(data.connectionsAsStudent || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (status === 'authenticated') fetchData();
  }, [status, fetchData]);

  const handleCopy = () => {
    navigator.clipboard.writeText(myCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleRemoveConnection = async (connectionId: string) => {
    try {
      await fetch('/api/connection-code', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionId }),
      });
      fetchData();
    } catch {}
    setRemoveConfirm(null);
  };

  if (status !== 'authenticated') return null;

  if (loading) {
    return (
      <DashboardLayout>
        <Head><title>Settings | AdmitsOnly Dashboard</title></Head>
        <div className="flex items-center justify-center min-h-[60vh]">
          <svg className="w-6 h-6 animate-spin text-accent" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Head><title>Settings | AdmitsOnly Dashboard</title></Head>

      <div className="max-w-3xl mx-auto space-y-6">
        <PageHeader
          eyebrow="Account"
          title="Settings"
          subtitle="Manage your connection code and account."
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>}
        />

        <BirthDateCard />

        <EmailPreferences />

        {/* Your Connection Code (the homepage's "Parents & tutors" link lands here) */}
        <div id="share" className="bg-white rounded-2xl border border-slate-100 p-5 scroll-mt-24">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
              <Ico icon={Key} size={22} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary">Your Connection Code</h2>
              <p className="text-xs text-slate-400">Share this code with parents or tutors to connect</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 bg-slate-50 rounded-xl border border-slate-200 px-5 py-4 text-center">
              <p className="text-2xl font-mono font-bold text-primary tracking-[0.3em]">{myCode}</p>
            </div>
            <button
              onClick={handleCopy}
              className={`px-5 py-4 rounded-xl text-sm font-semibold transition-all ${
                copied
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : 'bg-accent text-white hover:bg-accent/90'
              }`}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>

          <div className="mt-4 p-3 bg-accent/5 rounded-xl border border-accent/10">
            <p className="text-xs text-slate-600">
              <span className="font-bold text-accent">How it works:</span> Share your connection code with a parent or tutor.
              A parent sees your list, deadlines and progress, never your essays. A tutor can read the essays too, to give you feedback.
            </p>
          </div>
        </div>

        {/* Connected People */}
        <div id="people" className="scroll-mt-24 bg-white rounded-2xl border border-slate-100 p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center">
              <Ico icon={UsersThree} size={22} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary">Connected People</h2>
              <p className="text-xs text-slate-400">Parents and tutors who can view your progress</p>
            </div>
          </div>

          {connectionsAsStudent.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-50 flex items-center justify-center mb-3">
                <svg className="w-7 h-7 text-slate-300" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-primary mb-1">No one connected yet</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">Share your connection code above with a parent or tutor to give them read-only access to your progress.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {connectionsAsStudent.map(conn => (
                <div key={conn.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                      conn.role === 'parent'
                        ? 'bg-teal-500'
                        : 'bg-emerald-500'
                    }`}>
                      {(conn.connectedName || 'P')[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-primary">{conn.connectedName}</p>
                      <p className="text-xs text-slate-400">
                        {conn.role === 'parent' ? 'Parent' : 'Tutor'} &middot; Connected {new Date(conn.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  {removeConfirm === conn.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">Remove?</span>
                      <button
                        onClick={() => handleRemoveConnection(conn.id)}
                        className="text-xs font-semibold text-red-500 hover:text-red-600"
                      >
                        Yes
                      </button>
                      <button
                        onClick={() => setRemoveConfirm(null)}
                        className="text-xs font-semibold text-slate-400 hover:text-slate-600"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setRemoveConfirm(conn.id)}
                      className="text-xs text-slate-400 hover:text-red-500 transition-colors"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Account Info */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-slate-500 flex items-center justify-center">
              <Ico icon={User} size={22} className="text-white" />
            </div>
            <h2 className="text-lg font-bold text-primary">Account</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Name</label>
              <p className="text-sm font-medium text-primary bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
                {session?.user?.name || 'Student'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Email</label>
              <p className="text-sm font-medium text-primary bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
                {session?.user?.email || '—'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Role</label>
              <p className="text-sm font-medium text-primary bg-slate-50 rounded-xl px-4 py-3 border border-slate-100 capitalize">
                {(session?.user as any)?.role || 'student'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-5">
          <h2 className="mb-4 text-lg font-bold text-primary">Password</h2>
          <ChangePasswordForm />
        </div>

        {/* Privacy Info */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center">
              <Ico icon={ShieldCheck} size={22} className="text-white" />
            </div>
            <h2 className="text-lg font-bold text-primary">Privacy &amp; Sharing</h2>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-100">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full bg-teal-500" />
                <p className="text-sm font-semibold text-primary">Parents can see:</p>
              </div>
              <p className="text-xs text-slate-500 ml-4">Your college list, deadlines and checklists, where each application stands (decisions included), and essay titles with whether each is finished. They get a short email on Sundays about what&apos;s due. They never see what an essay says, scores, tutor feedback or your private notes.</p>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <p className="text-sm font-semibold text-primary">Tutors can see:</p>
              </div>
              <p className="text-xs text-slate-500 ml-4">Your essays and their scores, your GPA and test scores, your college list with deadlines and where each stands (decisions included), and your sessions together. They never see your private notes about a school.</p>
            </div>
            <p className="text-xs text-slate-400 italic">Connected people have read-only access. They cannot edit your essays or profile.</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
