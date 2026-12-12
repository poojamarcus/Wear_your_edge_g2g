# Wear_Your_Edge_g2g

**Discover your style. Define your edge.**
An Indian-first AI personal fashion designer, stylist, wardrobe manager and makeup artist that *first understands the woman and her dressing standards*, then recommends.

```
frontend/   Next.js 15 · React 19 · TypeScript · Tailwind · shadcn/ui-pattern components · Lucide
backend/    FastAPI · Gemini (default) / OpenAI · OpenCV · rule-enforcing recommendation engine
supabase/   PostgreSQL schema · Row Level Security · private Storage bucket · occasion seed data
```

## How it fits together

```
Browser ──(Supabase Auth, RLS-protected CRUD, private image upload)──▶ Supabase
   │
   └──(Bearer <user access token>)──▶ FastAPI ──(same user token → RLS still applies)──▶ Supabase
                                         └──▶ Gemini / OpenAI (all AI calls are server-side only)
```

- The frontend reads and writes profile, wardrobe, saved looks and memory **directly through Supabase** under Row Level Security.
- The backend handles every AI task. It verifies the user's token and then queries Supabase **as that user**, so RLS protects data even on the server. The service-role key is used only to permanently delete an account.

### Priority 1 is enforced in code, not just prompted

`backend/app/engine/rules.py` turns the user's *own* selections (sleeves, necklines, lengths, avoid/prefer lists, saved restrictions) into a `Constraints` object. Then:

1. Wardrobe items that break a rule are withheld from the AI's context.
2. Every generated piece is normalised and checked. Violating looks are discarded, and the AI gets **one corrective retry** with the exact violations.
3. The UI states how many suggestions were removed and why.
4. "Owned" is verified. An item counts as owned only if its id is really in the user's wardrobe, with the right kind. Invented ids become "To buy".

No rule is ever inferred from religion, region, culture or appearance. With nothing selected, no rules exist.

## Setup

### 1. Supabase
1. Create a project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql`.
3. Under **Auth → URL configuration**, set the Site URL to `http://localhost:3000` and add the redirect URL `http://localhost:3000/auth/callback`.
4. Email confirmation is on by default. Keep it on for email verification.

### 2. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # then fill in the values
uvicorn app.main:app --reload --port 8000
python -m pytest -q             # rules engine, OpenCV, insights, auth guard
```
`GET /api/health` reports which integrations are configured. Without an AI key, AI endpoints return a clear 503 error. **They never return canned "AI" output.**

### 3. Frontend
```bash
cd frontend
npm install
copy .env.local.example .env.local   # fill in Supabase URL + anon key, API URL
npm run dev                          # http://localhost:3000
```

## Feature map

| Page | Route | Backed by |
|---|---|---|
| Landing | `/` | static |
| Sign up / login / verify / reset | `/signup` `/login` `/forgot-password` `/reset-password` `/auth/callback` | Supabase Auth |
| Onboarding (7 steps, skippable optional steps, consent) | `/onboarding` | Supabase |
| My Dressing Identity + AI summary (edit & approve) | `/identity` | Supabase + `POST /api/identity/summary` |
| Personal Profile (personal, body, skin & hair, fashion) | `/profile` | Supabase |
| Fashion Memory (add/edit/delete; approve inferred) | `/memory` | Supabase |
| My Wardrobe (upload, AI tag, correct, search, wear log) | `/wardrobe` | Storage + `POST /api/wardrobe/analyze` (OpenCV + vision) |
| AI Fashion Designer (3 complete looks) | `/designer` | `POST /api/designer/recommend` |
| Occasions (18, with occasion-specific questions) | `/occasions` | `occasions` table |
| Makeup Studio | `/makeup` | `POST /api/makeup/recommend` |
| Footwear & Accessories | `/accessories` | `POST /api/styling/accessories` |
| Mix & Match (compare side-by-side) | `/mix-match` | `POST /api/styling/mix-match` |
| One Item – Ten Looks | `/ten-looks` | `POST /api/styling/ten-looks` |
| Weekly Planner (generate / replace / edit) | `/planner` | `POST /api/planner/generate`, `/replace-day` |
| Personal Colour Studio (manual or selfie, user corrects) | `/colour` | `GET /api/colour/palette`, `POST /api/colour/analyze-photo` |
| Look Visualiser (wardrobe-photo moodboard + AI concept image) | `/moodboard` | `POST /api/moodboard/generate` |
| Smart Shopping (deduplicated, store *search* links only) | `/shopping` | `POST /api/shopping/analyze` |
| Wardrobe Intelligence (computed, no AI) | `/insights` | `GET /api/insights` |
| Stylist Chat (persistent history, memory capture) | `/chat` | `POST /api/chat` |
| Saved Looks | `/saved` | Supabase |
| Settings (consent, units, password, export, delete) | `/settings` | `GET /api/account/export`, `POST /api/account/delete` |

## Privacy & security
- Row Level Security on every user table. Storage objects must live under `<user_id>/…` and are readable only by their owner (signed URLs).
- Image analysis runs only with explicit consent (`profiles.consent_image_analysis`), and that is checked server-side.
- Photos are re-encoded in the browser before upload, which strips EXIF data such as GPS location.
- API inputs are validated by Pydantic. Storage paths are checked to be inside the caller's own folder.
- Full JSON export, and permanent deletion (storage objects plus the auth user, cascading to all rows).

## Deployment
- **Frontend → Vercel.** Set the root directory to `frontend` and add the four `NEXT_PUBLIC_*` variables.
- **Backend → any container host** (Render, Railway, Fly.io, Cloud Run) using `backend/Dockerfile`. Set the env vars from `.env.example`, and set `FRONTEND_ORIGINS` to your Vercel URL.
- Add the production `/auth/callback` URL to Supabase Auth's redirect list.

## Known limits / next steps
- Weather is entered by the user; there is no live weather API yet.
- Virtual try-on is not implemented. It is planned as a separate optional feature.
- No rate limiting on AI endpoints yet. Add it at the host or with middleware before public launch.
- Model names are configurable in `.env`. Update them as providers release new versions.
