import '../styles/globals.css'
import '../styles/theme-tokens.css'
import '../styles/theme-dark.css'
// Self-hosted type (no request to Google at runtime). Shantell's "full" build
// carries the informality and bounce axes the headings use.
import '@fontsource-variable/shantell-sans/full.css'
import '@fontsource-variable/inter'
import '@fontsource-variable/caveat'
import '@fontsource-variable/literata'
// Last, so the notebook design layer is the final word (see the file header).
import '../styles/notebook.css'
// The homepage's colour and motion (home-* classes only).
import '../styles/home.css'
import type { AppProps } from 'next/app'
import Head from 'next/head'
import { SessionProvider, useSession } from 'next-auth/react'
import { useRouter } from 'next/router'
import { useEffect, Component as ReactComponent, type ErrorInfo, type ReactNode } from 'react'
import Layout from '../components/Layout'
import { setAuthHint } from '../lib/authHint'
import ErrorScreen from '../components/ErrorScreen';
import { rememberSource } from '../lib/signupSource';
import { tracker } from '../lib/analytics'
import { ThemeProvider } from '../lib/themeContext'

// Pages that use their own layout (no Layout wrapper)
const customLayoutPrefixes = ['/dashboard', '/educator', '/parent', '/admin', '/auth/', '/room/'];

class ErrorBoundary extends ReactComponent<{ children: ReactNode }, { error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }
  render() {
    if (this.state.error) return <ErrorScreen />;
    return this.props.children;
  }
}

function AnalyticsInit() {
  const router = useRouter();
  const { data: session } = useSession();

  useEffect(() => {
    tracker.init();
    rememberSource();
    const handleRoute = (url: string) => tracker.pageview(url);
    router.events.on('routeChangeComplete', handleRoute);
    return () => {
      router.events.off('routeChangeComplete', handleRoute);
      tracker.destroy();
    };
  }, [router.events]);

  useEffect(() => {
    tracker.setUserId((session?.user as any)?.id || undefined);
  }, [session]);

  // Keep the signed-in hint true to the real session (lib/authHint.ts).
  const { status } = useSession();
  useEffect(() => {
    if (status !== 'loading') setAuthHint(status === 'authenticated');
  }, [status]);

  return null;
}

export default function MyApp({ Component, pageProps: { session, ...pageProps } }: AppProps) {
  const router = useRouter();
  const usesCustomLayout = customLayoutPrefixes.some((p) => router.pathname.startsWith(p));

  // Lock the mobile viewport at 1:1 scale. Without initial-scale, any
  // overflowing element makes phones zoom the whole page out to fit — the
  // "everything tiny and misaligned" failure mode. (Viewport meta belongs in
  // _app per Next.js docs, not _document.)
  const viewportMeta = (
    <Head>
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    </Head>
  );

  if (!usesCustomLayout) {
    return (
      <ThemeProvider>
        <SessionProvider session={session}>
          {viewportMeta}
          <AnalyticsInit />
          <Layout>
            <ErrorBoundary key={router.pathname}><Component {...pageProps} /></ErrorBoundary>
          </Layout>
        </SessionProvider>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <SessionProvider session={session}>
        {viewportMeta}
        <AnalyticsInit />
        <ErrorBoundary key={router.pathname}><Component {...pageProps} /></ErrorBoundary>
      </SessionProvider>
    </ThemeProvider>
  );
}
