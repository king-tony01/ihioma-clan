# Community Digital Platform (Ihioma Clan Community Archive & News)

A community-sponsored digital platform that preserves annual carnival media and local history, publishes community news and educational blog content, and gives diaspora members reliable, low-bandwidth access to archives.

> **Framing:** Community sponsorship is the primary funding model (covering hosting, storage, domain, backups, and maintenance). Advertising is strictly secondary, clearly labeled, non-intrusive, and never appears inside private archives.

---

## Tech Stack

- **Frontend:** Next.js (App Router) + TypeScript + Vanilla CSS design system (`Newsreader` & `Plus Jakarta Sans`)
- **Backend:** Node.js + Express + TypeScript + PostgreSQL (`pg`) + Multer 2 (file uploads) + Sharp (automatic low-bandwidth JPEG preview thumbnails)
- **Database:** PostgreSQL 16 (via Docker Compose or managed Postgres)

---

## Project Structure

```text
community-platform/
├── docker-compose.yml        # PostgreSQL 16 local service
├── backend/
│   ├── src/
│   │   ├── config/           # env & pg pool
│   │   ├── db/               # schema.sql, migrate.ts, seed.ts
│   │   ├── middleware/       # JWT auth, RBAC, Multer + Sharp upload, errorHandler
│   │   ├── routes/           # auth, public, news, blog, archives, submissions, admin
│   │   ├── utils/            # slugify, tag normalizers, helpers
│   │   └── server.ts
│   └── uploads/              # seed photos, Multer media, auto-generated thumbs
└── frontend/
    └── src/
        ├── app/              # /, /news, /news/[slug], /blog, /blog/[slug],
        │                     # /archives, /archives/[slug], /submit,
        │                     # /sponsorship, /search, /admin
        ├── components/       # SiteHeader, SiteFooter, SmartImage, AdPlacementCard, ShareButtons
        └── lib/              # api.ts, context.tsx (Data Saver + Auth)
```

---

## Quick Start (Local Development)

### 1. Start PostgreSQL
```bash
cd community-platform
docker compose up -d
```

### 2. Backend Setup (Migrate, Seed & Start API)
```bash
cd backend
cp .env.example .env   # (or use pre-created .env for local Docker)
npm install
npm run db:setup       # runs schema.sql migration + realistic seed data
npm run dev            # http://localhost:4000 (health: /api/health)
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev            # http://localhost:3000
```

---

## Deploy on Coolify (Single Docker Compose Stack)

1. In Coolify, create **+ New → Resource → Git Repository** and select `king-tony01/ihioma-clan` (`main` branch).
2. Choose **Build Pack:** `Docker Compose`.
3. Set **Docker Compose Location:** `/docker-compose.coolify.yml`.
4. Add these environment variables in Coolify:
   - `POSTGRES_PASSWORD` (required — strong random password)
   - `JWT_SECRET` (required — strong random secret)
   - `NEXT_PUBLIC_SITE_URL` (e.g. `https://your-community-domain.org`)
   - `CORS_ORIGIN` (defaults to `NEXT_PUBLIC_SITE_URL`)
   - Optional: `POSTGRES_DB`, `POSTGRES_USER`, `MAX_UPLOAD_MB`, `PUBLIC_MEDIA_BASE`
5. Attach your domain to the **`frontend`** service (port `3000`). Leave `postgres` and `backend` internal.
6. Deploy — PostgreSQL starts, `backend` automatically runs `node dist/db/migrate.js` on boot, and `frontend` proxies `/api/*` and `/uploads/*` to `http://backend:4000`.
7. *(Optional, one-time)* To load starter content & demo accounts, open the `backend` container terminal in Coolify and run:
   ```bash
   npm run db:seed:prod
   ```
   Change the default demo admin password immediately after seeding.

> **Persistent volumes:** `docker-compose.coolify.yml` mounts `uploads_media` and `uploads_thumbs` separately so the committed `uploads/seed/` images remain intact across redeploys.

---

## Demo Admin Accounts (Seeded Locally)

| Role | Email | Password |
| :--- | :--- | :--- |
| Super Admin | `admin@ihiomaclan-archive.org` | `AdminPass2026!` |
| Editor | `editor@ihiomaclan-archive.org` | `EditorPass2026!` |
| Archive Manager | `archive@ihiomaclan-archive.org` | `ArchivePass2026!` |

---

## MVP Features Implemented

1. **Public Homepage (`/`)** — breaking/update strip, global search, featured carnival archive hero, latest news, upcoming events, heritage collections, educational blog essays, community sponsor coverage bar, and one clearly separated secondary ad placement.
2. **News Module (`/news`, `/news/[slug]`)** — categories, tags, breaking flag, draft/scheduled/published/archived states, author/editor attribution, WhatsApp & copy-link sharing, inline labeled ad slot.
3. **Blog & Education Module (`/blog`, `/blog/[slug]`)** — curated series (e.g., *Community History 101*), contributor profiles, read times, related essays.
4. **Archive Module (`/archives`, `/archives/[slug]`)** — curated collections, multi-facet search/filter by year/event/media type/keyword, metadata modal with rights/permission notes, public vs private flags, external video link support for bandwidth savings, **Data Saver Mode** toggle serving ~96% smaller Sharp thumbnails (~35–52KB vs ~1MB).
5. **Community Submissions (`/submit`)** — public form with Multer media upload + rights confirmation checkbox, routed to admin moderation queue.
6. **Admin & Moderation Dashboard (`/admin`)** — protected JWT login, RBAC role guards, basic analytics (views, diaspora vs home traffic share, region bars, top content), News/Blog/Archive CRUD with Multer uploads, Submissions Approve-and-Publish workflow, separate Sponsors vs Labeled Ads management, Users & future expansion `sections`.
7. **Sponsorship & Transparency Page (`/sponsorship`)** — annual hosting budget progress bar, active sponsor pledges, ownership/backup/editorial governance summary, and public disclosure of active secondary ads.

---

## Future Multi-Community / LGA / State Expansion

The PostgreSQL schema already includes:
- A `sections` table (`community`, `lga`, `state`) linked via `section_id` on users, news, blog posts, archive collections, archive items, events, and submissions.
- The full `user_role` enum (`super_admin`, `community_admin`, `editor`, `contributor`, `moderator`, `archive_manager`, `sponsor_manager`, `member`).
- `is_public` flags on both `archive_collections` and `archive_items` (so Phase 2 private archives and Phase 3 LGA/state rollouts require no schema rewrite).
