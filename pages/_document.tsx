import { Html, Head, Main, NextScript } from 'next/document';
import { themeInitScript } from '../lib/themeInit';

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
