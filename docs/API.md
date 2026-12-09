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

## Content (private)

| Method | Path             | Body / Query                         | Response               |
| ------ | ---------------- | ------------------------------------ | ---------------------- |
| POST   | `/content`       | `{ title, link, type, description }` | `{ message }`          |
| GET    | `/contents`      | —                                    | array of content items |
| DELETE | `/deleteContent` | `?id=<contentId>`                    | `{ message }`          |

`type` is one of `Youtube`, `Twitter`, `Instagram`, `Notes`, `Link`, `Music`.

## Brain sharing

| Method | Path                       | Auth | Body            | Response                              |
| ------ | -------------------------- | ---- | --------------- | ------------------------------------- |
| GET    | `/brain/public_OR_private` | yes  | —               | `{ type: "public"\|"private", hash }` |
| POST   | `/brain/share`             | yes  | `{ brainName }` | `{ hash }`                            |
| DELETE | `/brain/unshare`           | yes  | —               | `{ message }`                         |
| GET    | `/brain/public`            | no   | —               | array of public links                 |
| GET    | `/brain/:hash`             | no   | —               | `{ content: [...] }`                  |

## Search

| Method | Path      | Auth                  | Query                                            | Response                      |
| ------ | --------- | --------------------- | ------------------------------------------------ | ----------------------------- |
| GET    | `/search` | token **or** `?hash=` | `q` (text), `limit` (default 10, max 50), `hash` | array of items with a `score` |

## Utility

| Method | Path      | Notes                                  |
| ------ | --------- | -------------------------------------- |
| GET    | `/health` | (outside `/api/v1`) returns `{status}` |
