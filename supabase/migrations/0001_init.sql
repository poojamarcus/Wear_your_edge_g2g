-- =====================================================================
-- Wear_Your_Edge_g2g — core schema
-- Users live in auth.users (Supabase Auth). Every user-owned table has a
-- user_id FK to auth.users with ON DELETE CASCADE and Row Level Security
-- restricting every row to its owner.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profiles (1:1 with auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  age_range text,
  preferred_language text default 'English',
  location text,
  measurement_units text not null default 'cm' check (measurement_units in ('cm','in')),
  onboarding_step int not null default 0,
  onboarding_completed boolean not null default false,
  consent_image_analysis boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- body profile (measurements always stored in cm / kg) ----------
create table public.body_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  height_cm numeric(5,1),
  weight_kg numeric(5,1),
  shoulder_cm numeric(5,1),
  bust_cm numeric(5,1),
  waist_cm numeric(5,1),
  hip_cm numeric(5,1),
  inseam_cm numeric(5,1),
  clothing_size text,
  preferred_fit text,
  updated_at timestamptz not null default now()
);

-- ---------- beauty profile (skin + hair) ----------
create table public.beauty_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  skin_tone text,
  undertone text,
  skin_type text,
  makeup_preferences text[] not null default '{}',
  allergies text[] not null default '{}',
  sensitive_skin boolean not null default false,
  hair_colour text,
  hair_length text,
  hair_texture text,
  preferred_hairstyles text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- ---------- dressing identity ----------
create table public.dressing_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  styles text[] not null default '{}',
  custom_notes text,
  summary text,
  summary_approved boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------- coverage & modesty preferences (Priority 1 rules) ----------
create table public.coverage_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sleeves text[] not null default '{}',
  necklines text[] not null default '{}',
  v_neck_coverage text,
  lengths text[] not null default '{}',
  custom_length text,
  fits text[] not null default '{}',
  prefers text[] not null default '{}',
  avoids text[] not null default '{}',
  custom_preferences text,
  updated_at timestamptz not null default now()
);

-- ---------- fashion preferences ----------
create table public.fashion_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  favourite_colours text[] not null default '{}',
  disliked_colours text[] not null default '{}',
  fabrics text[] not null default '{}',
  favourite_styles text[] not null default '{}',
  footwear_preferences text[] not null default '{}',
  jewellery_preference text,
  budget_min int,
  budget_max int,
  currency text not null default 'INR',
  comfort_requirements text,
  updated_at timestamptz not null default now()
);

-- ---------- wardrobe ----------
create table public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'clothing' check (kind in ('clothing','footwear','accessory','makeup')),
  category text not null,
  name text,
  colour text,
  colour_hex text[] not null default '{}',
  pattern text,
  fabric text,
  design text,
  sleeve_type text,
  neckline text,
  length text,
  fit text,
  style text,
  occasions text[] not null default '{}',
  size text,
  notes text,
  image_path text,
  ai_attributes jsonb,
  ai_confirmed boolean not null default false,
  purchase_price numeric(10,2),
  times_worn int not null default 0,
  last_worn_at date,
  favourite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index wardrobe_items_user_idx on public.wardrobe_items(user_id);
create index wardrobe_items_user_cat_idx on public.wardrobe_items(user_id, kind, category);

-- type-specific details (1:1 with a wardrobe item)
create table public.footwear (
  item_id uuid primary key references public.wardrobe_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  footwear_type text,
  heel_height_cm numeric(4,1),
  comfort_rating int check (comfort_rating between 1 and 5)
);
create table public.accessories (
  item_id uuid primary key references public.wardrobe_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  accessory_type text,
  metal_tone text,
  material text
);
create table public.makeup_products (
  item_id uuid primary key references public.wardrobe_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_type text,
  brand text,
  shade_name text,
  finish text,
  ingredients text,
  expiry_date date
);

create table public.wear_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wardrobe_item_id uuid not null references public.wardrobe_items(id) on delete cascade,
  worn_on date not null default current_date
);
create index wear_log_user_idx on public.wear_log(user_id, worn_on);

-- ---------- occasions (shared reference data) ----------
create table public.occasions (
  slug text primary key,
  name text not null,
  category text not null,
  guidance text not null,
  extra_questions jsonb not null default '[]',
  sort_order int not null default 0
);

-- ---------- recommendations ----------
create table public.outfit_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('designer','mix_match','ten_looks','planner','chat','accessories')),
  occasion_slug text references public.occasions(slug),
  request jsonb not null default '{}',
  looks jsonb not null default '[]',
  removed_for_rules jsonb not null default '[]',
  model text,
  created_at timestamptz not null default now()
);
create index outfit_recs_user_idx on public.outfit_recommendations(user_id, created_at desc);

create table public.outfit_components (
  id uuid primary key default gen_random_uuid(),
  recommendation_id uuid not null references public.outfit_recommendations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  look_index int not null,
  slot text not null,
  description text not null,
  status text not null check (status in ('owned','purchase','optional')),
  wardrobe_item_id uuid references public.wardrobe_items(id) on delete set null
);
create index outfit_components_rec_idx on public.outfit_components(recommendation_id);
create index outfit_components_item_idx on public.outfit_components(user_id, wardrobe_item_id);

create table public.saved_looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recommendation_id uuid references public.outfit_recommendations(id) on delete set null,
  title text not null,
  occasion_slug text references public.occasions(slug),
  look jsonb not null,
  moodboard_path text,
  favourite boolean not null default false,
  created_at timestamptz not null default now()
);
create index saved_looks_user_idx on public.saved_looks(user_id, created_at desc);

create table public.shopping_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  colour text,
  fabric text,
  style text,
  budget_note text,
  reason text not null,
  matches_count int not null default 0,
  matching_item_ids uuid[] not null default '{}',
  search_query text,
  status text not null default 'open' check (status in ('open','bought','dismissed')),
  created_at timestamptz not null default now()
);
create index shopping_recs_user_idx on public.shopping_recommendations(user_id, status);

create table public.weekly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  schedule jsonb not null default '[]',
  days jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

-- ---------- fashion memory ----------
create table public.fashion_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  statement text not null,
  kind text not null default 'preference' check (kind in ('preference','restriction')),
  topic text,
  source text not null default 'user' check (source in ('user','chat','feedback')),
  -- inferred memories stay 'pending' until the user approves them
  status text not null default 'active' check (status in ('active','pending','archived')),
  created_at timestamptz not null default now()
);
create index fashion_memory_user_idx on public.fashion_memory(user_id, status);

-- ---------- chat ----------
create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now()
);
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  looks jsonb,
  created_at timestamptz not null default now()
);
create index chat_messages_session_idx on public.chat_messages(session_id, created_at);

-- ---------- feedback ----------
create table public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recommendation_id uuid references public.outfit_recommendations(id) on delete cascade,
  look_index int,
  rating int check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create index user_feedback_user_idx on public.user_feedback(user_id);

-- ---------- updated_at triggers ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','body_profiles','beauty_profiles','dressing_identities',
    'coverage_preferences','fashion_preferences','wardrobe_items','weekly_plans']
  loop
    execute format('create trigger %I_updated before update on public.%I
      for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- atomic "I wore this" (runs with caller's rights, so RLS applies) ----------
create or replace function public.log_wear(item uuid, worn date default current_date)
returns void language plpgsql security invoker set search_path = public as $$
begin
  update public.wardrobe_items
     set times_worn = times_worn + 1,
         last_worn_at = greatest(coalesce(last_worn_at, worn), worn)
   where id = item and user_id = auth.uid();
  if not found then raise exception 'item not found'; end if;
  insert into public.wear_log (user_id, wardrobe_item_id, worn_on) values (auth.uid(), item, worn);
end $$;

-- ---------- create empty profile rows on sign-up ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  insert into public.body_profiles (user_id) values (new.id);
  insert into public.beauty_profiles (user_id) values (new.id);
  insert into public.dressing_identities (user_id) values (new.id);
  insert into public.coverage_preferences (user_id) values (new.id);
  insert into public.fashion_preferences (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles
  for all using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['body_profiles','beauty_profiles','dressing_identities','coverage_preferences',
    'fashion_preferences','wardrobe_items','footwear','accessories','makeup_products','wear_log',
    'outfit_recommendations','outfit_components','saved_looks','shopping_recommendations','weekly_plans',
    'fashion_memory','chat_sessions','chat_messages','user_feedback']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

alter table public.occasions enable row level security;
-- occasions are non-personal reference data (also used by the /setup health check)
create policy "occasions readable" on public.occasions for select to anon, authenticated using (true);

-- =====================================================================
-- Private storage: every object lives under "<user_id>/..."
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "own wardrobe objects read" on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own wardrobe objects insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own wardrobe objects update" on storage.objects for update to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own wardrobe objects delete" on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- API role privileges (newer Supabase projects do not grant these by default)
-- =====================================================================

grant usage on schema public to anon, authenticated;

-- signed-in users: full access, filtered by RLS policies
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.log_wear(uuid, date) to authenticated;

-- not signed in: only the public occasion list
grant select on public.occasions to anon;

-- tables created later in this schema get the same access for signed-in users
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
