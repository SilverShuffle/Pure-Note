/**
 * Import this FIRST in every test file that touches `src/` code.
 * `src/config/env.ts` throws at import time when these variables are missing,
 * and dotenv never overrides values that are already set, so tests ignore your local .env.
 */
process.env.NODE_ENV = "test";
process.env.MONGODB_URL = "mongodb://localhost:27017/pure-note-test";
process.env.JWT_SECRET = "test-secret";
process.env.SMTP_USER = "test";
process.env.SMTP_PASS = "test";
process.env.FROM_EMAIL = "test@example.com";
process.env.GROQ_API_KEY = "";
