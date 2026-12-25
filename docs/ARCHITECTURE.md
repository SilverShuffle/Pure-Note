# Architecture

## Overview

```mermaid
flowchart LR
  Browser["React SPA (Vite)"] -->|"HTTPS + JSON, Authorization: JWT"| API["Express API /api/v1"]
  API --> Mongo[("MongoDB Atlas")]
  API --> Embed["Embedding model (MiniLM, in-process)"]
  API --> SMTP["Gmail SMTP (OTP emails)"]
  Mongo -. "Atlas Search kNN index" .-> API
```

A single-page React app talks to a stateless REST API. The API stores data in MongoDB and computes text embeddings **in-process** (no external AI service), which keeps search free but means the server loads the model at startup.

## Backend (`backend/src`)

```
server.ts            bootstrap: connect DB → load embedding model → listen
app.ts               builds the Express app (middleware + routes + error handling)
config/              env.ts (validated config), database.ts
routes/              URL → controller mapping           (auth, content, brain, search)
controllers/         HTTP layer: validate input, shape responses
services/            email.service, otp.service, embedding.service
models/              Mongoose schemas                   (user, content, link, emailVerification)
middleware/          auth (JWT), errorHandler
utils/               AppError, asyncHandler, escapeRegex
types/               Express type augmentation (req.userId)
```

**Request lifecycle:** `app.ts` → `routes/*` → optional `auth` → controller (wrapped by `asyncHandler`) → service/model → JSON. Any thrown `AppError` (or unexpected error) is converted to a JSON response by `middleware/errorHandler.ts`.

### Data model

| Collection           | Key fields                                                                                        | Notes                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `users`              | `username` (unique), `email` (unique), `password` (bcrypt)                                        |                                                                            |
| `contents`           | `title`, `link`, `type`, `description`, `userId`, `brainId`, `dedupeKey`                          | `dedupeKey` (canonical link, or hash of a note's text) is unique per brain |
| `links` (`Brain`)    | `userId`, `brainName`, `visibility`, `hash` (unique, only when shared), `sharedWith`, `isDefault` | A brain. Many per user; one is the default. Private brains have no hash    |
| `collections`        | `name`, `nameKey`, `userId`, `brainId`                                                            | Unique per brain (`brainId` + `nameKey`)                                   |
| `contentchunks`      | `contentId`, `userId`, `brainId`, `text`, `embedding`                                             | Search chunks. Vector search filters on `userId` and `brainId`             |
| `chatmessages`       | `brainId`, `audience`, `userId`, `text`                                                           | Brain chat. `chatEnabled` switches it on per brain                         |
| `contentcomments`    | `brainId`, `contentId`, `audience`, `userId`, `text`                                              | Comments on items of a brain. Same switch and audience rules               |
| `contentlikes`       | `brainId`, `contentId`, `audience`, `userId`                                                      | One like per person per item (unique index)                                |
| `emailverifications` | `email`, `otp`, `purpose`, `expiresAt`                                                            | TTL index deletes expired codes automatically                              |

### Authentication & verification flows

**Login:** `POST /login` → bcrypt compare → JWT (`{ id }`, expires per `JWT_EXPIRES_IN`) → client stores it and sends it raw in the `Authorization` header.

**Signup & password reset (OTP):**

```mermaid
sequenceDiagram
  participant W as Web
  participant A as API
  W->>A: POST /send-otp {email, purpose}
  A-->>W: 200 (code emailed, valid 5 min)
  W->>A: POST /verify-otp {email, otp, purpose}
  A-->>W: {verificationToken} (JWT, 15 min, bound to email+purpose)
  W->>A: POST /signup or /forgot-password {..., verificationToken}
  A-->>W: 200
```

The `verificationToken` is what proves the email was verified; `signup` and `forgot-password` reject requests without a valid one.

### Search

`GET /search?q=...` (authenticated: `&brainId=` for one of your brains, default brain without it; or `&hash=` for a shared brain). Search never leaves one brain:

1. Embed the query.
2. Vector search via Atlas Search `knnBeta` on `contents.embedding`.
3. Keyword search with a case-insensitive regex on title/description (input escaped).
4. Merge by `_id` (vector result wins), sort by score, return up to `limit`.

## Frontend (`frontend/src`)

```
main.tsx             entry point
app/App.tsx          router
pages/               route-level screens
components/{ui,layout,content,search,home}/   reusable pieces grouped by purpose
icons/               SVG components
lib/                 config.ts (env), auth.ts (token helpers), validation.ts (Zod)
```

| Route             | Page             | Auth                        |
| ----------------- | ---------------- | --------------------------- |
| `/`               | `Home`           | public                      |
| `/login`          | `Login`          | public                      |
| `/signup`         | `SignUp`         | public                      |
| `/otp`            | `OtpPage`        | public (needs router state) |
| `/forgotPass`     | `ForgotPassword` | public                      |
| `/reset-password` | `ResetPassword`  | public (needs router state) |
| `/userPage`       | `UserBoard`      | token                       |
| `/public/vault`   | `PublicVault`    | public                      |
| `/brain/:hash`    | `PublicBoard`    | public                      |

State is local (`useState`) per page; there is no global store. The JWT lives in `localStorage` via `lib/auth.ts`.

## Configuration

All variables are listed in `backend/.env.example` and `frontend/.env.example`. The backend fails fast at startup if a required one is missing.
