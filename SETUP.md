# Autox-Mail — Windows VPS Setup Guide

## Step 1 — Create the database

1. Open phpMyAdmin (XAMPP).
2. Create a new database `autox_mail` with utf8mb4 collation.

## Step 2 — Configure environment

Edit `.env`:

```
DATABASE_URL="mysql://root:@localhost:3306/autox_mail"
JWT_SECRET="<long random string>"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="<strong password>"
```

## Step 3 — Install and initialize

```bash
npm install
npm run db:generate
npm run db:push
npm run db:seed
```

## Step 4 — Run

### Dev (two terminals)

```
npm run dev
npm run worker:dev
```

### Production

```
npm run build
npm install -g pm2
npm run pm2:start
pm2 save
```

Then open: `http://<vps-ip>:3000` and login with your admin credentials.

## Step 5 — First account

1. Go to **Email Accounts → Add Account**.
2. Enter email + app password. IMAP/SMTP auto-detected for common providers.
3. On save the system runs a health check (SPF/DMARC/blacklist) and starts IMAP IDLE.
4. Within minutes contacts begin appearing under **Contacts**.

## Architecture

- **Web** (Next.js, port 3000) — UI + REST API
- **Worker** (Node process, port 4001) — IMAP IDLE watchers + campaign send queue
- **Socket.IO** (port 4002) — live dashboard events
- **MySQL** — persistence
- Uploaded attachments → `storage/uploads/`
