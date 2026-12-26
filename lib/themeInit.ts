/* Applies the saved theme BEFORE first paint so there is never a flash of the
   wrong theme on load — the same trick Claude/Notion/Linear use. Must stay a
   tiny inline script (no async/defer) so it runs before the body renders. */
export const themeInitScript = `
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
