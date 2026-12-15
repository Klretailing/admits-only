import { Html, Head, Main, NextScript } from 'next/document';

/* Applies the saved theme BEFORE first paint so there is never a flash of the
   wrong theme on load — the same trick Claude/Notion/Linear use. Must stay a
   tiny inline script (no async/defer) so it runs before the body renders. */
const themeInitScript = `
(function () {
  try {
    var t = localStorage.getItem('admitsonly_theme');
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
    // Signed-in hint for the header (see lib/authHint.ts).
    if (localStorage.getItem('ao_auth') === 'in') {
      document.documentElement.classList.add('ao-auth-in');
    }
  } catch (e) {}
})();
`;

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* Fonts are self-hosted via @fontsource (imported in _app.tsx). */}
        <meta name="theme-color" content="#ffffff" />
        {/* Here, not in Layout: the sign-in pages render without Layout, and
            with no icon tag the browser asks for /favicon.ico, which 404s. */}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {/* PNG fallbacks for browsers without SVG favicons, and the home
            screen icon on iPhone. All rendered by `npm run brand`. */}
        <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
