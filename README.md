# Pure-Note

Save links, videos, tweets and notes in one place, then find them again with **semantic search**.
You can also share your collection ("brain") through a public link.

[![CI](https://github.com/priyaanshu101/Pure-Note/actions/workflows/ci.yml/badge.svg)](https://github.com/priyaanshu101/Pure-Note/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## Features

- Email + OTP signup, JWT login, OTP-based password reset
- Save content by type: YouTube, Twitter, Instagram, Notes, Links, Music
- Hybrid search: vector similarity (MiniLM embeddings) merged with keyword matching
- Public share links and a public vault of shared brains

## Tech stack

| Layer    | Tools                                                                      |
| -------- | -------------------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, React Router, Zod, Framer Motion |
| Backend  | Node.js, Express 5, TypeScript, Mongoose                                   |
| Data     | MongoDB Atlas (Atlas Search for vectors)                                   |
| Search   | `@xenova/transformers` (`all-MiniLM-L6-v2`, 384 dimensions, runs locally)  |
| Auth     | JWT, bcrypt, Nodemailer (Gmail SMTP) for OTP emails                        |

## Repository layout

```
Pure-Note/
├── backend/            Express API (layered: routes → controllers → services → models)
├── frontend/           React SPA (pages, components, lib)
├── docs/               ARCHITECTURE.md, API.md, ROADMAP.md
├── .github/            CI workflow, issue + PR templates
├── docker-compose.yml
└── package.json        npm workspaces + shared scripts
```

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · API reference: [docs/API.md](docs/API.md) · Where to start: [docs/ROADMAP.md](docs/ROADMAP.md)

## Quick start

**Prerequisites:** Node.js 20+ (see `.nvmrc`), a MongoDB Atlas cluster, a Gmail account with an [App Password](https://support.google.com/accounts/answer/185833).

```bash
git clone https://github.com/priyaanshu101/Pure-Note.git
cd Pure-Note
npm install                       # installs both workspaces

cp backend/.env.example  backend/.env     # then fill in values
cp frontend/.env.example frontend/.env

npm run dev                       # API on :3000, web on :5173
```

The first backend start downloads the embedding model (~25 MB) and can take a minute.

### Enable semantic search (one-time)

Create an Atlas Search index named `default` on the `contents` collection:

```json
{
  "mappings": {
    "dynamic": true,
    "fields": {
      "embedding": { "type": "knnVector", "dimensions": 384, "similarity": "cosine" }
    }
  }
}
```

Without it, search still returns keyword matches; the vector part will error.

## Scripts (run from the repo root)

| Command             | What it does                         |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Run API and web together with reload |
| `npm run build`     | Production build of both             |
| `npm run lint`      | ESLint on both                       |
| `npm run typecheck` | TypeScript check on both             |
| `npm run format`    | Prettier write                       |

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; it covers the workflow, code conventions and how to add an endpoint or page.

## Security

Please report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
