# React (Vite) → Next.js migration – apply steps

1. From the repo root, replace the old frontend with the new one:
   ```bash
   git rm -r frontend
   unzip pure-note-frontend-nextjs.zip     # creates ./frontend, overwrites ./docker-compose.yml
   npm install                             # root workspace install; regenerates package-lock.json
   ```
2. `cp frontend/.env.example frontend/.env.local`
3. In `backend/.env` set `CORS_ORIGIN=http://localhost:5173` (it currently defaults to `*`).
4. Make sure `.nvmrc` is Node 20.9+ (Next 16 requirement). CI (`.github/workflows/ci.yml`) needs no changes.
5. `npm run dev` from the root → http://localhost:5173

## Removed (legacy / duplicate / Vite-only)

`src/App.tsx`, `src/main.tsx`, `src/app/App.tsx`, `src/routes/*`,
`src/components/UI/{AIsearch,CreateContentModal,CreateShareModal,OTP,SearchComponent,Sidebar}.tsx`,
`src/validation/`, `validation/`, `src/config/`, `index.html`, `vite.config.ts`, `src/vite-env.d.ts`,
`tsconfig.app.json`, `tsconfig.node.json`, `src/assets/react.svg`, `public/vite.svg`.
These were unused duplicates of `pages/`, `components/{content,layout,search}` and `lib/`.
`components/UI/` was renamed to `components/ui/` (code already imported it in lowercase, which breaks on Linux).

## Behaviour changes

- `useNavigate` / `<Link to>` → `useRouter().push` / `<Link href>`; `import.meta.env.VITE_*` → `process.env.NEXT_PUBLIC_*`.
- Router `state` replaced by `src/lib/flowState.ts` (sessionStorage) for signup / forgot-password → OTP → reset-password.
- `/brain/:hash` is now a server page; the board name from the Public Vault arrives as `?name=`.
- `Navbar` reads the token after mount (localStorage is unavailable during server rendering).
- `Button`: `size` optional (default `md`) and accepts `disabled` (OtpPage passed it behind `@ts-ignore`).
- Twitter widgets script moved from `index.html` to `app/layout.tsx` (`next/script`).
- ESLint: `eslint-config-next`; a few stricter new rules are `warn` so existing code doesn't fail CI.
- Docker: nginx static image → Next standalone Node server (container port 3000, mapped to 5173).
