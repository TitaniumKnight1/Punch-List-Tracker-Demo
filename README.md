# Punch List Tracker (Demo)

A small **Next.js** app for tracking construction-style **punch lists**: create **projects** (site + address), add **items** with location, description, priority, optional assignee and photo, then move items **open → in progress → complete** and close the project when everything is done. Includes a **dashboard** tab with completion percentage and breakdowns by location, priority, and assignee.

**Live stack:** [Next.js 15](https://nextjs.org/) (App Router) · [React 19](https://react.dev/) · [Prisma](https://www.prisma.io/) + **PostgreSQL** (designed for [Supabase](https://supabase.com/) pooler URLs) · [Supabase Storage](https://supabase.com/docs/guides/storage) for optional item photos · UI from [shadcn/ui](https://ui.shadcn.com/) patterns.

Repository: [https://github.com/TitaniumKnight1/Punch-List-Tracker-Demo](https://github.com/TitaniumKnight1/Punch-List-Tracker-Demo)

---

## Features

| Area | What you get |
|------|----------------|
| **Projects** | List view with completion progress; create projects with name and address; project status `active` or `complete`. |
| **Punch items** | Location, description, priority (`low` / `normal` / `high`), optional **assigned to**, optional **photo**; workflow `open` → `in_progress` → `complete`. |
| **Dashboard** | Overall completion %, aggregates by **location**, **priority**, and **assignee**; **Mark project complete** (enabled only when every item is complete). |
| **Uploads** | `POST /api/upload` stores images in Supabase bucket **`punch-photos`** and saves the public URL on the item. |

---

## Prerequisites

- **Node.js** 20+ (matches typical Next 15 setups)
- A **PostgreSQL** database (Supabase recommended for pooler + Storage in one place)
- A **Supabase** project if you use photo uploads (Storage + keys)

---

## Environment variables

Copy `.env.example` to `.env.local` and fill in values.

| Variable | Required | Purpose |
|----------|----------|---------|
| `DATABASE_URL` | Yes | Prisma connection string. For Supabase **transaction pooler** (port `6543`), include `pgbouncer=true` (the app can append this for common Supabase pooler URLs—see `lib/prisma.ts`). |
| `DIRECT_URL` | Yes | Direct Postgres URL for **migrations** (`prisma migrate` / `db push`). Use Supabase **session/direct** connection (often port `5432`). |
| `NEXT_PUBLIC_SUPABASE_URL` | For uploads | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For uploads | Supabase anon key (exposed to the browser if you add client-side Supabase later; currently mainly for consistency with `lib/supabase.ts`). |
| `SUPABASE_SERVICE_ROLE_KEY` | For uploads | **Server only.** Used by `lib/storage.ts` to upload to Storage—never commit this or expose it to the client. |

---

## Supabase setup (database + photos)

1. **Create a project** at [supabase.com](https://supabase.com/).
2. **Database URLs** (Project Settings → Database):
   - Use the **pooled / transaction** connection string for `DATABASE_URL` (Prisma at runtime).
   - Use the **direct** connection string for `DIRECT_URL` (migrations).
3. **Prisma schema** (`prisma/schema.prisma`): run migrations or `db push` against `DIRECT_URL` (see scripts below).
4. **Storage** (for punch photos):
   - Create a bucket named **`punch-photos`**.
   - For this demo, the app uses **`getPublicUrl`**—configure the bucket as **public** for reads, or change `lib/storage.ts` to use signed URLs for production hardening.
5. **Keys** (Project Settings → API): set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

---

## Local development

```bash
npm install
cp .env.example .env.local
# Edit .env.local with your DATABASE_URL, DIRECT_URL, and Supabase vars.

# Generate Prisma client (loads env from .env.local via dotenv-cli)
npm run db:generate

# Apply schema to the database (dev-friendly; for production prefer migrate)
npm run db:push

npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Useful scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Next dev server (Turbopack). |
| `npm run build` | Production build. |
| `npm run start` | Start production server after `build`. |
| `npm run lint` | ESLint. |
| `npm run db:generate` | `prisma generate` with `.env.local`. |
| `npm run db:migrate` | `prisma migrate dev` with `.env.local`. |
| `npm run db:push` | `prisma db push` with `.env.local`. |

---

## Deploying (Vercel)

`vercel.json` sets:

- `buildCommand`: `prisma generate && next build`
- `installCommand`: `npm install`

In the Vercel project, add the same environment variables as in `.env.example` (use **Production** and **Preview** as needed). Ensure `DATABASE_URL` / `DIRECT_URL` point at your hosted Postgres (Supabase works well).

---

## API routes (overview)

| Method | Path | Role |
|--------|------|------|
| `GET` / `POST` | `/api/projects` | List projects (with item counts) / create project. |
| `GET` / `PATCH` | `/api/projects/[id]` | Project detail with items / update project (e.g. status). |
| `POST` | `/api/projects/[id]/items` | Create punch item (optional `photo` URL after upload). |
| `PATCH` | `/api/projects/[id]/items/[itemId]` | Update item (e.g. `status`). |
| `POST` | `/api/upload` | Multipart field `file` → returns `{ url }` for Supabase public URL. |

This demo does **not** ship authentication; treat deployments as **internal / demo** unless you add auth and tighten Storage policies.

---

## Project layout (high level)

```
app/
  page.tsx                 # Project list + “New project”
  projects/[id]/page.tsx   # Items + dashboard tabs
  api/                     # Route handlers for projects, items, upload
components/ui/             # shadcn-style primitives
lib/
  prisma.ts                # Prisma singleton + Supabase pooler URL helper
  storage.ts               # Service-role upload to `punch-photos`
  supabase.ts              # Anon client factory (optional client usage)
prisma/schema.prisma       # Project + PunchItem models
```

---

## Data model

- **Project**: `id`, `name`, `address`, `status` (`active` | `complete` in the UI flow), `createdAt`, relation to items.
- **PunchItem**: `id`, `projectId`, `location`, `description`, `status` (`open` | `in_progress` | `complete`), `priority`, optional `assignedTo`, optional `photo` (URL string), `createdAt`.

---

## Credits

UI shell and branding hooks reference **RestoreFast** in `app/layout.tsx` (footer and metadata)—adjust for your own deployment if needed.

---

## License

This repository is provided as a **demo** for evaluation and learning. Add a license file if you redistribute or open-source it under specific terms.
