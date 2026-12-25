# Backend tests

Run from the repo root: `npm test` (backend + frontend) or `npm test -w backend`.

| Folder        | What it covers                                                  | Needs DB/network?   |
| ------------- | --------------------------------------------------------------- | ------------------- |
| `unit/`       | Pure functions: chunking, prompt guard, prompt builder          | No                  |
| `middleware/` | JWT auth (forged/expired/`alg: none`), error handler            | No                  |
| `services/`   | OTP lifecycle, search merge + tenant scoping                    | No (models stubbed) |
| `api/`        | Real HTTP through Express via supertest                         | No (models stubbed) |
| `helpers/`    | Env setup, fake embedding/email/library/brains, request helpers | -                   |

Rules of thumb

- First line of every file touching `src/`: `import "../helpers/env";`
- Routes that act on "the user's brain" call `BrainModel.findOne`. Use `stubBrains([brainDoc({ userId, isDefault: true }), ...])` from `helpers/fakeBrains` so the default brain (and `brainId` ownership checks) resolve without a database.
- Anything that would load the ML model or send email: import its fake **above** the `src` imports.
- `/ai/ask` allows 10 requests/minute per process, so keep each `api/ai.*.test.ts` under 10 requests.
- `{ todo: true }` tests document known bugs; delete the flag once the bug is fixed.
