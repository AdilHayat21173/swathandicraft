create table public.storefront_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.storefront_revisions (
  id bigint generated always as identity primary key,
  content jsonb not null,
  published_at timestamptz not null default now()
);

create table public.storefront_state (
  id integer primary key default 1 check (id = 1),
  draft jsonb,
  draft_version integer not null default 0,
  published_revision bigint references public.storefront_revisions(id),
  previous_revision bigint references public.storefront_revisions(id)
);

insert into public.storefront_state default values;

create table public.storefront_media (
  path text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.storefront_admins enable row level security;
alter table public.storefront_revisions enable row level security;
alter table public.storefront_state enable row level security;
alter table public.storefront_media enable row level security;

revoke all on public.storefront_admins, public.storefront_revisions, public.storefront_state, public.storefront_media from public, anon, authenticated;
grant select on public.storefront_admins, public.storefront_revisions, public.storefront_state to service_role;
grant select, insert, update on public.storefront_media to service_role;

create function public.storefront_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.storefront_admins where user_id = auth.uid());
$$;

revoke execute on function public.storefront_is_admin() from public, anon, authenticated;
grant execute on function public.storefront_is_admin() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('storefront-images', 'storefront-images', false, 10485760, array['image/jpeg','image/png','image/webp','image/avif']),
  ('storefront-videos', 'storefront-videos', false, 52428800, array['video/mp4','video/webm']);

create policy storefront_admin_uploads on storage.objects
for insert to authenticated with check (
  bucket_id in ('storefront-images', 'storefront-videos')
  and public.storefront_is_admin()
  and name ~ '^[0-9a-f-]{36,64}\.(jpg|png|webp|avif|mp4|webm)$'
);

create function public.storefront_change(action text, expected_version integer, new_content jsonb default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  current_state public.storefront_state;
  new_revision bigint;
begin
  select * into strict current_state from public.storefront_state where id = 1 for update;
  if current_state.draft_version <> expected_version then
    raise exception 'The draft has changed. Reload before retrying.' using errcode = '40001';
  end if;

  case action
    when 'save' then
      update public.storefront_state set draft = new_content, draft_version = draft_version + 1
      where id = 1 returning * into current_state;
    when 'initialize', 'publish' then
      if action = 'initialize' and (current_state.draft is not null or current_state.published_revision is not null) then
        raise exception 'The storefront has already been initialized.' using errcode = '40001';
      end if;
      insert into public.storefront_revisions (content) values (coalesce(new_content, current_state.draft)) returning id into new_revision;
      update public.storefront_state set draft = coalesce(new_content, draft), draft_version = draft_version + 1,
        previous_revision = published_revision, published_revision = new_revision
      where id = 1 returning * into current_state;
    when 'restore' then
      if current_state.previous_revision is null then
        raise exception 'There is no previous release to restore.' using errcode = '40001';
      end if;
      update public.storefront_state set published_revision = previous_revision, previous_revision = published_revision,
        draft_version = draft_version + 1 where id = 1 returning * into current_state;
    else
      raise exception 'Invalid storefront action.' using errcode = '22023';
  end case;
  return to_jsonb(current_state);
end;
$$;

revoke execute on function public.storefront_change(text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.storefront_change(text, integer, jsonb) to service_role;
