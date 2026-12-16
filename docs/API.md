# API Reference

Base URL: `http://localhost:3000/api/v1`
Format: JSON. Private endpoints need the header `Authorization: <jwt>` (no `Bearer ` prefix).
Errors look like `{ "message": "..." }`.

## Auth

| Method | Path               | Auth | Body / Query                                                    | Success response                 |
| ------ | ------------------ | ---- | --------------------------------------------------------------- | -------------------------------- |
| GET    | `/check-username`  | no   | `?username=`                                                    | `{ available: boolean }`         |
| GET    | `/check-email`     | no   | `?email=`                                                       | `{ available: boolean }`         |
| POST   | `/send-otp`        | no   | `{ email, purpose }` — `purpose`: `signup` \| `forgot-password` | `{ message }`                    |
| POST   | `/verify-otp`      | no   | `{ email, otp, purpose }`                                       | `{ message, verificationToken }` |
| POST   | `/signup`          | no   | `{ username, email, password, verificationToken }`              | `{ message }`                    |
| POST   | `/forgot-password` | no   | `{ email, password, verificationToken }`                        | `{ message }`                    |
| POST   | `/login`           | no   | `{ credential, password }` — credential = username or email     | `{ token }`                      |

Status codes: `400` bad input · `403` wrong credentials / missing verification · `404` unknown user · `409` duplicate user.

### Google, GitHub and passkeys

All paths are under `/api/v1/auth`. "Auth" means the usual `Authorization: <jwt>` header.

| Method | Path                                   | Auth | Notes                                                                                |
| ------ | -------------------------------------- | ---- | ------------------------------------------------------------------------------------ |
| GET    | `/providers`                           | no   | `{ google, github, passkey }` booleans: which methods are enabled                    |
| GET    | `/google`, `/github`                   | no   | Browser redirect to the provider. `?link=<ticket>` connects to a logged-in account   |
| GET    | `/google/callback`, `/github/callback` | no   | Provider redirect target; ends with a redirect to `FRONTEND_URL/auth/callback?code=` |
| POST   | `/exchange`                            | no   | `{ code }` (one-time, 60s) -> `{ token }`                                            |
| GET    | `/methods`                             | yes  | Password / linked providers / passkeys of the current user                           |
| POST   | `/link-ticket`                         | yes  | `{ ticket }` used as `?link=` to start "connect account"                             |
| DELETE | `/identities/:provider`                | yes  | Unlink `google` or `github` (refused if it is the last sign-in method)               |
| POST   | `/passkey/register/options`            | yes  | WebAuthn creation options                                                            |
| POST   | `/passkey/register/verify`             | yes  | `{ response, name? }`                                                                |
| POST   | `/passkey/login/options`               | no   | `{ options, challengeId }`                                                           |
| POST   | `/passkey/login/verify`                | no   | `{ challengeId, response }` -> `{ token }`                                           |
| PATCH  | `/passkeys/:id`                        | yes  | `{ name }`                                                                           |
| DELETE | `/passkeys/:id`                        | yes  | Remove a passkey (refused if it is the last sign-in method)                          |

## Content (private)

| Method | Path             | Body / Query                          | Response               |
| ------ | ---------------- | ------------------------------------- | ---------------------- |
| POST   | `/content`       | `{ title?, link, type, description }` | `{ message }`          |
| GET    | `/contents`      | —                                     | array of content items |
| DELETE | `/deleteContent` | `?id=<contentId>`                     | `{ message }`          |

`type` is one of `Youtube`, `Twitter`, `Instagram`, `Notes`, `Link`, `Music`.

## Brain sharing

| Method | Path                       | Auth            | Body                                    | Response                                                               |
| ------ | -------------------------- | --------------- | --------------------------------------- | ---------------------------------------------------------------------- |
| GET    | `/brain/public_OR_private` | yes             | —                                       | `{ type: "private"\|"shared"\|"public", hash, brainName, sharedWith }` |
| POST   | `/brain/share`             | yes             | `{ brainName, visibility, sharedWith }` | same as above                                                          |
| GET    | `/brain/shareable-users`   | yes             | `?q=&limit=`                            | `[{ _id, username, displayName, avatarUrl }]`                          |
| DELETE | `/brain/unshare`           | yes             | —                                       | `{ message }`                                                          |
| GET    | `/brain/public`            | no              | —                                       | public links only (`hash`, `brainName`, `userId`)                      |
| GET    | `/brain/:hash`             | token if shared | —                                       | `{ content, brainName, visibility }`                                   |

## Search

| Method | Path      | Auth                  | Query                                            | Response                      |
| ------ | --------- | --------------------- | ------------------------------------------------ | ----------------------------- |
| GET    | `/search` | token **or** `?hash=` | `q` (text), `limit` (default 10, max 50), `hash` | array of items with a `score` |

## Utility

| Method | Path      | Notes                                  |
| ------ | --------- | -------------------------------------- |
| GET    | `/health` | (outside `/api/v1`) returns `{status}` |
