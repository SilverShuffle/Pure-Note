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

### Your account

| Method | Path           | Auth | Body                         | Success response                                                                                   |
| ------ | -------------- | ---- | ---------------------------- | -------------------------------------------------------------------------------------------------- |
| GET    | `/me`          | yes  | —                            | `{ username, usernameConfirmed, email, displayName, avatarUrl }`                                   |
| PATCH  | `/me/username` | yes  | `{ username }`               | `{ username }`. One-time claim for generated usernames (Google / GitHub sign-up)                   |
| DELETE | `/me`          | yes  | `{ confirmation: "delete" }` | `{ message }`. Permanently deletes the account and all its data, see below. `400` without the word |

Deleting an account removes its brains with all content, search data, collections, chat, likes and comments; what the user wrote or liked in other people's brains; their place in other brains' "shared with" lists; and every sign-in method (linked Google / GitHub accounts, passkeys). Their username becomes available again. Existing login tokens are not revoked server-side: they stop working for anything that needs the account but stay valid until they expire.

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

| Method | Path             | Body / Query                                                | Response                   |
| ------ | ---------------- | ----------------------------------------------------------- | -------------------------- |
| POST   | `/content`       | `{ title?, link?, description?, collectionIds?, brainId? }` | `201 { message, id }`      |
| PUT    | `/content/:id`   | same body (`brainId` is ignored: items stay in their brain) | `{ message, content }`     |
| GET    | `/contents`      | `?brainId=` (default brain when omitted)                    | array of the brain's items |
| DELETE | `/deleteContent` | `?id=<contentId>`                                           | `{ message }`              |

The type comes from the link (no link = a note). `brainId` must be one of your brains (`404` otherwise, `400` if malformed).

**No duplicates:** a brain never holds the same thing twice. Links are compared in canonical form (tracking parameters, `#fragment`, `www.`/`m.`, trailing slash and query order are ignored; every form of one YouTube video counts as the same), notes by title and text (ignoring case and extra spaces). A repeat gets `409 { message }`, on create and on edit. The same link or note may exist in two different brains.

## Collections (private)

Collections belong to one brain; names are unique per brain.

| Method | Path               | Body / Query         | Response             |
| ------ | ------------------ | -------------------- | -------------------- |
| GET    | `/collections`     | `?brainId=`          | `[{ _id, name }]`    |
| POST   | `/collections`     | `{ name, brainId? }` | `201 { collection }` |
| PUT    | `/collections/:id` | `{ name }`           | `{ collection }`     |
| DELETE | `/collections/:id` | —                    | `{ message }`        |

## Brains (private)

An account has up to 20 brains. Each has its own content, collections, search, chat and sharing. One is the default (used when a request names no brain); a new account, or an account from before brains existed, gets one automatically. Brains start private.

| Method | Path                | Body                                                            | Response                                                                                                                                                                |
| ------ | ------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/brains`           | —                                                               | `[{ _id, brainName, type, hash, chatEnabled, isDefault, itemCount }]`, default first                                                                                    |
| POST   | `/brains`           | `{ brainName }` (1-80 chars)                                    | `201 { brain }` (private, empty)                                                                                                                                        |
| PUT    | `/brains/:id`       | `{ brainName }`                                                 | `{ brain }`                                                                                                                                                             |
| DELETE | `/brains/:id`       | —                                                               | Deletes the brain and all its content, collections, chat, likes, comments. The last brain can't be deleted; deleting the default hands the role to the oldest other one |
| GET    | `/brains/:id/share` | —                                                               | `{ _id, brainName, type, hash, sharedWith, chatEnabled, isDefault }`                                                                                                    |
| POST   | `/brains/:id/share` | `{ visibility: "public"\|"shared", sharedWith?, chatEnabled? }` | same as above                                                                                                                                                           |
| DELETE | `/brains/:id/share` | —                                                               | Makes it private: its link stops working and its chat, likes and comments are deleted. Same shape as above                                                              |

Someone else's brain id is `404`.

## Brain sharing

Owners manage sharing per brain under `/brains/:id/share` (above). These are the viewer-side routes:

| Method | Path                     | Auth            | Query        | Response                                                                                  |
| ------ | ------------------------ | --------------- | ------------ | ----------------------------------------------------------------------------------------- |
| GET    | `/brain/shareable-users` | yes             | `?q=&limit=` | `[{ _id, username, displayName, avatarUrl }]`                                             |
| GET    | `/brain/public`          | no              | —            | public brains only (`hash`, `brainName`, `userId`); `?name=` partial match, `?id=` prefix |
| GET    | `/brain/:hash`           | token if shared | —            | `{ content, brainName, visibility, chatEnabled }` (that brain's items only)               |

A private brain has no link, so `/brain/:hash/*` never opens one.

### Brain chat

Every shared or public brain can have a chat room, switched on by the owner (`chatEnabled`, off by default for brains created before chat existed). Reading follows the brain's own access rules (public: anyone; shared: owner and invited users). Writing needs a login. Messages written while a brain was "shared" are never shown once it is made "public", and the other way round.

| Method | Path                           | Auth               | Body / Query                                                     | Response                                                               |
| ------ | ------------------------------ | ------------------ | ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| GET    | `/brain/:hash/chat`            | token if shared    | `?after=<id>` or `?before=<id>`, `?limit=` (default 50, max 100) | `{ enabled, canPost, viewerIsOwner, messages, hasMore }`, oldest first |
| POST   | `/brain/:hash/chat`            | yes (and can view) | `{ text, replyTo? }` (text 1-1000 chars)                         | `201` the new message                                                  |
| DELETE | `/brain/:hash/chat/:messageId` | yes (and can view) | —                                                                | `{ message }` (authors: own messages; brain owner: any)                |

A message is `{ _id, text, createdAt, user: { _id, username, displayName, avatarUrl } | null, fromOwner, mine }`. A reply also has `replyTo: { _id, text, username, displayName }`, or `null` once the original is deleted; `replyTo` must name a message of the same room (`404` otherwise). Without a cursor `GET` returns the latest page. The web client polls that latest page and reconciles it with what is on screen, so messages deleted by someone else disappear too (`?after=<last id>` only ever returns new messages). Posting is limited to 20 messages per minute per account. Status codes: `400` bad text or cursor · `401`/`403` no access · `403` chat turned off · `404` unknown brain or message.

### Likes and comments

Items of a shared or public brain can be liked and commented on. They follow the same access rules and the same owner switch as the chat (`chatEnabled`). Reading needs no login; liking and commenting do. Likes and comments written while a brain was "shared" are never shown once it is made "public", and the other way round. Deleting an item removes its likes and comments. Replies are one level deep (a reply to a reply joins the same thread), come oldest first, and are deleted with their comment.

| Method | Path                                           | Auth               | Body / Query                                   | Response                                                                                                                     |
| ------ | ---------------------------------------------- | ------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/brain/:hash/engagement`                      | token if shared    | —                                              | `{ enabled, canInteract, viewerIsOwner, items: { [contentId]: { likes, liked, comments } } }` (untouched items are left out) |
| PUT    | `/brain/:hash/content/:id/like`                | yes (and can view) | —                                              | `{ liked: true, likes }`. Safe to repeat. `403` when switched off                                                            |
| DELETE | `/brain/:hash/content/:id/like`                | yes (and can view) | —                                              | `{ liked: false, likes }`                                                                                                    |
| GET    | `/brain/:hash/content/:id/comments`            | token if shared    | `?before=<id>`, `?limit=` (default 20, max 50) | `{ enabled, canPost, viewerIsOwner, comments, hasMore }`, newest first, each with `replies`                                  |
| POST   | `/brain/:hash/content/:id/comments`            | yes (and can view) | `{ text, parentId? }` (text 1-500 chars)       | `201` the new comment (same shape as a chat message)                                                                         |
| DELETE | `/brain/:hash/content/:id/comments/:commentId` | yes (and can view) | —                                              | `{ message }` (authors: own comments; brain owner: any)                                                                      |

`:id` is the content item's id; it must belong to the brain's owner (`404` otherwise). Posting comments shares the chat's limit (20 per minute per account); likes are limited to 60 per minute. Status codes: `400` bad text, id or cursor · `401`/`403` no access · `403` switched off · `404` unknown brain, item or comment.

Cleanup: making a brain "shared" again after it was public starts a clean slate for the shared audience, and unsharing a brain deletes its chat, comments and likes.

## Search

| Method | Path      | Auth                  | Query                                                         | Response                      |
| ------ | --------- | --------------------- | ------------------------------------------------------------- | ----------------------------- |
| GET    | `/search` | token **or** `?hash=` | `q` (text), `limit` (default 10, max 50), `hash` or `brainId` | array of items with a `score` |

Search and `POST /ai/ask` (body `{ query, hash?, brainId?, ... }`) read exactly one brain: the shared one named by `hash`, else your brain `brainId`, else your default brain.

## Utility

| Method | Path      | Notes                                  |
| ------ | --------- | -------------------------------------- |
| GET    | `/health` | (outside `/api/v1`) returns `{status}` |
