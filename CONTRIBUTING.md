# Contributing to Pure-Note

Thanks for helping out. This guide gets you from clone to merged PR.

## 1. Set up

Follow the [Quick start](README.md#quick-start). Confirm `npm run lint && npm run typecheck && npm run build` pass **before** you change anything, so you know the baseline is green.

## 2. Workflow

1. Pick or open an issue. Comment so nobody duplicates work. Good starting points are in [docs/ROADMAP.md](docs/ROADMAP.md).
2. Fork, then branch from `main`: `feat/short-description`, `fix/short-description`, `docs/...`, `chore/...`.
3. Make small, focused commits using [Conventional Commits](https://www.conventionalcommits.org/):
   `feat(search): add tag filter`, `fix(auth): reject expired reset token`.
4. Before pushing: `npm run format && npm run lint && npm run typecheck && npm run build`.
5. Open a PR using the template. Link the issue (`Closes #n`), add screenshots for UI changes.
6. CI must pass. Address review comments with new commits; maintainers squash-merge.

One PR = one concern. Unrelated refactors go in a separate PR.

## 3. Backend conventions (`backend/src`)

Request flow: **route → (middleware) → controller → service → model**.

| Folder         | Responsibility                                                    | Must not                           |
| -------------- | ----------------------------------------------------------------- | ---------------------------------- |
| `routes/`      | Map HTTP verb + path to a controller; attach middleware           | contain logic                      |
| `controllers/` | Parse/validate input, call services/models, shape the response    | send emails, talk to external APIs |
| `services/`    | Reusable business logic and integrations (email, OTP, embeddings) | touch `req`/`res`                  |
| `models/`      | Mongoose schemas                                                  | import controllers                 |
| `middleware/`  | Cross-cutting concerns (auth, error handling)                     |                                    |
| `config/`      | Environment + DB connection                                       |                                    |
| `utils/`       | Small pure helpers                                                |                                    |

Rules:

- Read configuration only through `config/env.ts`, never `process.env` directly.
- Controllers are `async` functions wrapped with `asyncHandler` in the route file. **Do not write `try/catch` just to return a 500**; throw `new AppError(status, message)` and the error middleware responds.
- Every route that touches user data uses the `auth` middleware and filters by `req.userId`.
- Never put raw user input in a `RegExp` or Mongo operator; use `escapeRegex` and cast query params with `String(...)`.
- No `@ts-ignore`. Extend types in `src/types/` instead.
- Never return password hashes or embedding vectors (`.select("-embedding")`).

### Add an endpoint

1. Add the handler in `controllers/<area>.controller.ts`.
2. Register it in `routes/<area>.routes.ts` (use `auth` if private).
3. Document it in [docs/API.md](docs/API.md).
4. If it needs new logic shared elsewhere, put that logic in `services/`.

## 4. Frontend conventions (`frontend/src`)

| Folder                | Contents                                                              |
| --------------------- | --------------------------------------------------------------------- |
| `app/`                | `App.tsx`: router and top-level layout                                |
| `pages/`              | One file per route (`Login.tsx`, `UserBoard.tsx`, …)                  |
| `components/ui/`      | Generic, reusable primitives (`Button`, `Card`)                       |
| `components/layout/`  | App chrome (`Navbar`, `Sidebar`)                                      |
| `components/content/` | Feature components for saving/sharing content                         |
| `components/search/`  | Search bars                                                           |
| `components/home/`    | Landing-page-only components                                          |
| `icons/`              | SVG icon components                                                   |
| `lib/`                | Non-UI helpers: `config.ts` (env), `auth.ts` (token), `validation.ts` |

Rules:

- Components: `PascalCase.tsx`, one component per file, named export (pages use `export default`).
- Props are typed with an `interface <Name>Props`.
- Read the token only through `lib/auth.ts`, and env vars only through `lib/config.ts`.
- Style with Tailwind utility classes and the `primary` palette in `tailwind.config.js`; avoid inline styles.
- Validate forms with Zod schemas in `lib/validation.ts`.
- No new `any` or `@ts-ignore`. Existing ones show up as lint warnings; fixing them is welcome.

## 5. Code style

Prettier and ESLint are the source of truth; don't argue with the formatter, run `npm run format`. Prefer clear names over comments; comment the _why_, not the _what_.

## 6. Testing

There is no automated test suite yet (see the roadmap, and it is a great first contribution). Until then, describe in your PR how you verified the change manually. When tests are added: Vitest for unit tests, Supertest for API tests.

## 7. Security

Never commit `.env` files or secrets. Report vulnerabilities privately per [SECURITY.md](SECURITY.md), not in public issues.

## 8. Code of conduct

Be respectful and constructive; see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
