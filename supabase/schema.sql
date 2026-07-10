create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('coach', 'director', 'admin');
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'profile_status') then
    create type public.profile_status as enum ('pending', 'approved', 'banned');
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'post_type') then
    create type public.post_type as enum ('game', 'tryout', 'tournament', 'fallball');
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'post_status') then
    create type public.post_status as enum ('active', 'filled', 'expired');
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'game_post_type') then
    create type public.game_post_type as enum ('looking', 'have-info');
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'contact_method') then
    create type public.contact_method as enum ('call', 'text', 'email');
  end if;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null,
  team_name text not null,
  age_group text not null,
  division text not null,
  region text not null,
  city text not null,
  phone text not null,
  contact_pref public.contact_method[] not null default '{}'::public.contact_method[],
  profile_color text not null,
  role public.app_role not null default 'coach',
  status public.profile_status not null default 'pending',
  verification_link text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  type public.post_type not null,
  post_type public.game_post_type,
  title text,
  age_group text not null,
  division text,
  region text,
  city text,
  complex_name text,
  field_label text,
  field_address text,
  event_date timestamptz,
  expiration_date date,
  teams_needed integer,
  contact_override public.contact_method,
  signup_link text,
  notes text not null default '',
  status public.post_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_title_required check (
    type <> 'tournament' or coalesce(title, '') <> ''
  ),
  constraint tournament_teams_needed_nonnegative check (
    teams_needed is null or teams_needed >= 0
  )
);

create index if not exists profiles_status_idx on public.profiles(status);
create index if not exists profiles_team_name_idx on public.profiles(team_name);
create index if not exists posts_profile_id_idx on public.posts(profile_id);
create index if not exists posts_type_idx on public.posts(type);
create index if not exists posts_status_idx on public.posts(status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.protect_profile_access()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if lower(new.email) = 'eddie.ventura402@gmail.com' then
      new.name = coalesce(nullif(new.name, ''), 'Admin');
      new.team_name = coalesce(nullif(new.team_name, ''), 'Nebraska Baseball Coaches Board');
      new.age_group = coalesce(nullif(new.age_group, ''), 'Admin');
      new.division = coalesce(nullif(new.division, ''), 'Admin');
      new.region = coalesce(nullif(new.region, ''), 'Admin');
      new.city = coalesce(nullif(new.city, ''), 'Hidden');
      new.phone = coalesce(nullif(new.phone, ''), 'Hidden');
      new.contact_pref = coalesce(new.contact_pref, array['email']::public.contact_method[]);
      new.profile_color = coalesce(nullif(new.profile_color, ''), '#1E3A8A');
      new.verification_link = coalesce(nullif(new.verification_link, ''), 'https://gdnxlemjwuchsihauyup.supabase.co');
      new.role = 'admin';
      new.status = 'approved';
    else
      new.role = coalesce(new.role, 'coach');
      new.status = 'pending';
    end if;
    return new;
  end if;

  if not public.is_admin(auth.uid()) then
    new.role = old.role;
    new.status = old.status;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute procedure public.set_updated_at();

drop trigger if exists profiles_protect_access on public.profiles;
create trigger profiles_protect_access
before insert or update on public.profiles
for each row execute procedure public.protect_profile_access();

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
before update on public.posts
for each row execute procedure public.set_updated_at();

create or replace function public.is_admin(user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = user_id and role = 'admin' and status = 'approved'
  ) or exists (
    select 1
    from auth.users
    where id = user_id
      and lower(email) = 'eddie.ventura402@gmail.com'
  );
$$;

grant execute on function public.is_admin(uuid) to authenticated, anon;

create or replace function public.is_approved_member(user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = user_id
      and status = 'approved'
      and role in ('coach', 'director', 'admin')
  );
$$;

grant execute on function public.is_approved_member(uuid) to authenticated, anon;

create or replace function public.review_profile(profile_id uuid, next_status public.profile_status)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_profile public.profiles;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Not authorized to review profiles';
  end if;

  update public.profiles
  set status = next_status
  where id = profile_id
  returning * into updated_profile;

  if updated_profile.id is null then
    raise exception 'Profile not found';
  end if;

  return updated_profile;
end;
$$;

grant execute on function public.review_profile(uuid, public.profile_status) to authenticated;

alter table public.profiles enable row level security;
alter table public.posts enable row level security;

drop policy if exists "profiles_self_select" on public.profiles;
create policy "profiles_self_select"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "profiles_approved_directory_select" on public.profiles;
create policy "profiles_approved_directory_select"
on public.profiles
for select
to authenticated
using (
  status = 'approved'
  and public.is_approved_member(auth.uid())
);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin"
on public.profiles
for update
to authenticated
using (auth.uid() = id or public.is_admin(auth.uid()))
with check (auth.uid() = id or public.is_admin(auth.uid()));

drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete"
on public.profiles
for delete
to authenticated
using (public.is_admin(auth.uid()));

create or replace view public.board_profiles as
select
  id,
  name,
  team_name,
  age_group,
  division,
  region,
  city,
  profile_color,
  role,
  status,
  created_at,
  updated_at
from public.profiles
where status = 'approved'
  and role <> 'admin';

grant select on public.board_profiles to anon, authenticated;

drop policy if exists "posts_select_public_board" on public.posts;
create policy "posts_select_public_board"
on public.posts
for select
to anon, authenticated
using (true);

drop policy if exists "posts_insert_approved_members" on public.posts;
create policy "posts_insert_approved_members"
on public.posts
for insert
to authenticated
with check (
  profile_id = auth.uid()
  and (public.is_admin(auth.uid()) or public.is_approved_member(auth.uid()))
);

drop policy if exists "posts_update_owner_or_admin" on public.posts;
create policy "posts_update_owner_or_admin"
on public.posts
for update
to authenticated
using (
  profile_id = auth.uid()
  or public.is_admin(auth.uid())
)
with check (
  profile_id = auth.uid()
  or public.is_admin(auth.uid())
);

drop policy if exists "posts_delete_owner_or_admin" on public.posts;
create policy "posts_delete_owner_or_admin"
on public.posts
for delete
to authenticated
using (
  profile_id = auth.uid()
  or public.is_admin(auth.uid())
);
