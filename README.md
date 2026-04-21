# Autox-Mail

Self-hosted email marketing automation with real-time IMAP contact mining, smart dynamic message generation, and bulk campaigns.

## Requirements

- Windows VPS with XAMPP (MySQL)
- Node.js 20+
- Yarn or npm

## Setup

```bash
# 1) install dependencies
npm install

# 2) configure env
cp .env.example .env
# edit DATABASE_URL, JWT_SECRET, ADMIN_* vars

# 3) create DB in phpMyAdmin (autox_mail) then push schema
npm run db:generate
npm run db:push

# 4) seed admin user (reads ADMIN_USERNAME / ADMIN_PASSWORD from .env)
npm run db:seed

# 5) dev mode (two terminals)
npm run dev          # web on :3000
npm run worker:dev   # worker on :4001 / socket on :4002
```

## Production (VPS)

```bash
npm install --omit=dev=false
npm run build
npm install -g pm2
npm run pm2:start
pm2 save
pm2 startup   # follow output
```

## Features

- Unlimited IMAP accounts (Windstream, Comcast, Cox, Gmail, Outlook, etc.)
- Real-time IMAP IDLE watchers with auto-reconnect
- Full-folder contact extraction with Spam skip by default
- Advanced contact filters + CSV/TXT/XLSX export
- Monaco-based message editor with HTML import, attachments up to 100 MB
- **Smart Dynamic Messaging**: Spintax, subject variants, HTML noise injection, header fingerprint rotation, per-message message-id
- Spam score checker before send
- Bulk campaigns with round-robin / random / least-used / single strategies
- Per-account hourly + daily caps, warm-up mode, rate limiter
- Bounce handling via IMAP
- Full audit log, multi-user RBAC
- Live dashboard via Socket.IO
- Full DB backup/restore (JSON)
- Dark / light mode, mobile responsive

## Security notes

- Passwords are stored plain-text for testing per current requirements. Enable AES-256 at rest before production use.
- Uses App Passwords only; no OAuth2.

## Default login

`admin / admin123` (change via `.env`).
