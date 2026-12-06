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
