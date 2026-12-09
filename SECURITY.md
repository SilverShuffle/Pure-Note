# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue. Use GitHub's private
[Security Advisories](https://github.com/priyaanshu101/Pure-Note/security/advisories/new) ("Report a vulnerability") instead. Include steps to reproduce and the impact. You can expect an acknowledgement within a few days.

## Secrets

Never commit `.env` files. If a secret was committed, rotate it immediately (JWT secret, SMTP app password, MongoDB credentials), because removing it from git history is not enough.
