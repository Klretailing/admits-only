# AdmitsOnly: notes for Claude

- **Marketing videos and ads:** read `marketing/README.md` first. It has the
  owner's style preference (Soft Studio first, then Keynote Night; Daylight
  Pop least preferred), the production process, and the rules (real
  features and real numbers only).
- **Admin sign-in:** the password comes from the `ADMIN_PASSWORD` environment
  variable (10+ characters) and always works for the admin account. The old
  published password is refused on purpose. See `lib/auth.ts`.
- **Tests:** `npm run test:security` (needs a running server and
  `DATABASE_URL`), `npm run test:essays` (essay scoring calibration).
- **Layout check, before finishing any UI change:** build, start the site, then
  `SITE_URL=http://localhost:3111 npm run test:layout` (add page paths after
  `--` to check only those). It drags a window through ten widths on every
  page, and again with larger text, looking for overlaps, cut-off text and
  progress rings that collide with their number. Fix what it finds; don't
  silence it. Checking one desktop and one phone width is not enough.
- **Progress rings:** use `components/ProgressRing.tsx`. Ring and number are
  one drawing, so they scale together. Never lay a number over a fixed-size
  circle.
