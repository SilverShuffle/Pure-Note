# Pure Note – frontend (Next.js)

Next.js (App Router) + React 19 + Tailwind 3. Talks to the Express API in `../backend`.

## Develop

```bash
cp .env.example .env.local     # set NEXT_PUBLIC_API_BASE / NEXT_PUBLIC_SHARE_URL
npm run dev                    # http://localhost:5173  (port kept so CORS_ORIGIN / share links don't change)
```

From the repo root `npm run dev` starts backend (3000) and frontend (5173) together.

## Scripts

| Script              | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm run dev`       | Next dev server on :5173                     |
| `npm run build`     | Production build (`.next/standalone` output) |
| `npm run start`     | Serve the production build on :5173          |
| `npm run lint`      | ESLint (`eslint-config-next`)                |
| `npm run typecheck` | `tsc --noEmit`                               |

## Layout

```
src/app/            routes (App Router) – folder name = URL
  page.tsx            /
  login, signup, otp, forgotPass, reset-password, userPage, public/vault
  brain/[hash]        /brain/:hash   (server page -> components/board/PublicBoard)
  layout.tsx          root layout (replaces index.html + main.tsx + App.tsx)
src/components/     UI building blocks (content, home, layout, search, ui, board)
src/lib/            auth (token storage), config (env), validation, flowState
src/icons/          SVG icon components
```

## Things to know

- All pages are client components: the JWT lives in `localStorage` (`src/lib/auth.ts`), which only exists in the browser.
- Next has no router `state`. Multi-step flows (signup → otp, forgot-password → otp → reset-password) pass data through `src/lib/flowState.ts` (sessionStorage). The Public Vault passes the board name as `?name=`.
- `NEXT_PUBLIC_*` variables are inlined at **build** time (Docker build args).
