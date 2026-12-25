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

---

# Multiple brains per account – apply steps

Brains used to be one share link per user. Now a user has many brains, each with its own content, collections, search index, chat and sharing, and the same link or note can't be saved twice in a brain.

1. **Before starting the new backend**, run the migration once (it is safe to repeat):
   ```bash
   npm run migrate:brains -w backend
   ```
   It replaces the old unique indexes (they allow only one share link per user and collection names unique per user; creating a second brain fails without this), gives each user a default brain, and moves their content, search chunks and collections into it.
   An existing share link becomes that user's default brain: same link, chat and recipients. Users without a link get a private "My Brain".
   Existing duplicates are never deleted; the script reports them and the new check applies from now on.
2. **Atlas Search:** edit the `chunk_vector` vector index on `contentchunks` and add `brainId` as a second `filter` field next to `userId`. Search and Ask AI filter on it and return nothing useful until the index is updated (re-indexing takes a moment).
3. Deploy backend and frontend together: the old `/brain/share`, `/brain/unshare` and `/brain/public_OR_private` endpoints are gone (sharing is per brain under `/brains/:id/share`).
4. Private brains have no link, and old links keep working: a link without a stored visibility still reads as public.
