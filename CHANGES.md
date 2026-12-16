# Pure Note UI refresh (Google-style, light + dark)

Only UI changed. All API calls, routing, validation and state logic are the same as before.

## How to apply

1. Copy everything inside `frontend/` over your repo's `frontend/` (same paths).
2. Tailwind config: **replace your existing one** with `frontend/tailwind.config.ts`.
   (It wasn't in the repomix dump. If yours is `tailwind.config.js`/`.mjs`, delete it so only the new file remains.)
3. No new dependencies. Uses `lucide-react` (already installed) and `next/font/google` (DM Sans).
4. `npm run dev`

## Theme system

- Colors are CSS variables in `globals.css` (`:root` = light, `.dark` = dark), exposed as Tailwind tokens:
  `bg-page`, `bg-surface`, `bg-tonal`, `border-line`, `text-ink`, `text-ink-soft`, `bg-brand`, `bg-brand-tonal` ...
  Use these instead of `gray-*` / `white` and new screens get both themes for free.
- Toggle in the navbar and dashboard header. Remembers the choice, otherwise follows the OS setting.
  A tiny inline script in `layout.tsx` applies it before first paint (no flash).

## New files

`components/theme/{ThemeProvider,ThemeToggle}.tsx`, `components/ui/{Field,Modal}.tsx`,
`components/layout/AuthShell.tsx`, `components/board/BoardLayout.tsx`, `lib/cn.ts`

## Notable behavior changes

- Sidebar now collapses fully on desktop (before it left an empty 256px gap) and highlights the active category.
- "Ask AI" opens a dialog instead of expanding inline in the header.
- Cards: working "open original" link (http/https only), notes/links show description + domain.
- Auth forms submit on Enter and have autocomplete hints; OTP boxes accept one-time-code autofill.
- Home page search pill now links into the app (the old input did nothing).

## Safe to delete (no longer imported)

`CaptureIcon`, `SearchIcon`, `ConnectedIcon`, `RedirectIcon`, `CrossIcon`, `DeleteIcon`, `PlusIcon`, `ShareIcon`, `EyeIcon`, `EyeHideIcon`
