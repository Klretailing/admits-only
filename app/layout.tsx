/* Root layout for the few App Router routes (the newsletter and the site-wide
   "not found" page). Everything else is the Pages Router.

   This used to carry the newsletter's title, and Next.js uses the root
   layout for its 404, so every broken link on admitsonly.com showed a bare
   page titled "Join Learner's Edge Weekly". The newsletter's title now lives
   in app/newsletter/layout.tsx; the root carries the site's own.

   The stylesheets are the same ones, in the same order, as pages/_app.tsx.
   Without notebook.css the 404 page lost its logo tile and button colours. */
import '../styles/globals.css';
import '../styles/theme-tokens.css';
import '../styles/theme-dark.css';
// Same self-hosted type as the rest of the site (no Google Fonts request).
import '@fontsource-variable/shantell-sans/full.css';
import '../styles/notebook.css';
import '../styles/home.css';
import { themeInitScript } from '../lib/themeInit';

export const metadata = {
  title: 'AdmitsOnly',
  metadataBase: new URL('https://www.admitsonly.com'),
  // Without an icon the browser asked for /favicon.ico, which 404s.
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
