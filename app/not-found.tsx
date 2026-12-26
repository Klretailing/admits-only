import Link from 'next/link';
import LogoMark from '../components/LogoMark';

export const metadata = {
  title: 'Page not found | AdmitsOnly',
  robots: { index: false },
};

const PLACES = [
  { href: '/essay-checker', title: 'Free essay checker', text: 'Paste a draft and see what to fix. No account.', tone: 'butter' },
  { href: '/consulting', title: 'College consulting', text: 'Work one to one with a counselor.', tone: 'lavender' },
  { href: '/faq', title: 'Questions and answers', text: 'How AdmitsOnly works and what it costs.', tone: 'mint' },
];

/* Every broken or outdated link lands here. It used to be Next's bare default
   (white page, someone else's title, no way back), which loses the visitor. */
export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-surface px-6 py-16">
      <div className="w-full max-w-xl text-center">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl logo-tile flex items-center justify-center"><LogoMark size={20} /></span>
          <span className="text-xl wordmark text-primary">AdmitsOnly</span>
        </Link>
        <h1 className="mt-9 text-4xl font-semibold text-primary">We couldn&apos;t find that page</h1>
        <p className="mt-3 text-lg text-slate-600">The link may be old, or the page may have moved.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary">Go to the home page</Link>
          <Link href="/auth/login" className="btn-secondary">Sign in</Link>
        </div>
        <ul className="mt-10 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {PLACES.map((p) => (
            <li key={p.href}><Link href={p.href} className={`home-tint tone-${p.tone} block h-full rounded-[20px] p-4`}><span className="block font-semibold text-primary">{p.title}</span><span className="mt-1 block text-sm leading-relaxed text-slate-700">{p.text}</span></Link></li>
          ))}
        </ul>
      </div>
    </main>
  );
}
