# Roadmap & good first issues

## Changes made in the structural refactor

These were fixed while reorganising the code. Knowing them helps when reading old issues or forks.

- `forgot-password` never saved the new password. It does now.
- Signup and password reset did not require proof of a verified OTP on the server. They now need the `verificationToken` from `/verify-otp`.
- The OTP email always used the signup template, and the purpose names (`reset-password` vs `forgot-password`) did not match. Both fixed.
- `auth` middleware crashed on an invalid token; now returns 403. JWTs now expire (`JWT_EXPIRES_IN`).
- Search built a `RegExp` from raw user input (regex injection). Input is now escaped.
- OTP generation uses `crypto.randomInt` instead of `Math.random`.
- The server called `listen` twice; embeddings were leaking in API responses. Both fixed.
- Environment variables were renamed: `mongodbURL` → `MONGODB_URL`, `JWT_PASSWORD` → `JWT_SECRET`, `USER` → `SMTP_USER`, `PASS` → `SMTP_PASS` (plain `USER` collides with the OS variable). **Update your existing `.env`.**
- Removed dead files and unused dependencies (`frontend/validation/validation.ts`, `crypto`, `dotenv` in the frontend, committed `tsbuildinfo`).

## Good first issues

- [ ] Add a `services/` API layer in the frontend (axios instance with base URL + auth header) instead of calling `axios` inside components
- [ ] Remove the `any` / `@ts-ignore` lint warnings (run `npm run lint -w frontend`)
- [ ] Replace `alert()` with a toast component
- [ ] Add `README` screenshots / GIF demo
- [ ] Add backend input validation with Zod (password strength is only checked in the browser today)
- [ ] Lowercase/trim emails on signup and login

## Larger tasks

- [ ] **Tests:** Vitest + Supertest for the API; React Testing Library for key pages; run in CI
- [ ] **Rate limiting** on `/login`, `/send-otp`, `/verify-otp` (`express-rate-limit`) and a max-attempts limit per OTP (6 digits is brute-forceable)
- [ ] **Avoid account enumeration:** `/login` says "User do not exist" and `/check-email` reveals registered emails
- [ ] **Public vault leaks `userId`:** `GET /brain/public` returns raw link documents; project only `hash` and `brainName`
- [ ] **Vector search filtering:** the `userId` filter runs _after_ `knnBeta` with `k: 3`, so results can be missing; move the filter into the search stage (or use `$vectorSearch` with a filter)
- [ ] Invalid ids on `DELETE /deleteContent` cause a 500 (Mongoose cast error); return 400
- [ ] Pagination for `/contents`
- [ ] Move the JWT from `localStorage` to an httpOnly cookie
- [ ] Implement `tags` (field exists in the schema but is unused)
- [ ] Edit content (README promises editing; there is no update endpoint)
- [ ] Verify the Docker setup end to end (the Dockerfiles were written but not run)
