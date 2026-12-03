-- Public CMS content and customer inquiry data are separate domains.
-- No membership, private member, networking, or transaction data belongs here.

create table if not exists public.cms_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('bulletin', 'product', 'service', 'site_page')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  title text not null check (length(btrim(title)) between 1 and 160),
  summary text not null check (length(btrim(summary)) between 1 and 500),
  content_data jsonb not null default '{}'::jsonb check (jsonb_typeof(content_data) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'in_review', 'published', 'archived')),
  publish_at timestamptz,
  unpublish_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_type, slug),
  check (unpublish_at is null or publish_at is null or unpublish_at > publish_at)
);

create index if not exists cms_content_public_listing_idx
  on public.cms_content (content_type, publish_at desc)
  where status = 'published';

create table if not exists public.cms_media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null default 'mln-public-content',
  storage_path text not null unique,
  original_name text not null check (length(btrim(original_name)) between 1 and 180),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  byte_size bigint not null check (byte_size between 1 and 10485760),
  alt_text text not null default '' check (length(alt_text) <= 300),
  caption text not null default '' check (length(caption) <= 500),
  rights_note text not null default '' check (length(rights_note) <= 500),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  uploaded_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (mime_type not like 'image/%' or length(btrim(alt_text)) > 0)
);

create table if not exists public.cms_audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('insert', 'update', 'delete', 'role_change', 'configuration_change')),
  target_type text not null check (target_type in ('content', 'media', 'role', 'system')),
  target_id text not null,
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz not null default now()
);

create index if not exists cms_audit_events_occurred_at_idx
  on public.cms_audit_events (occurred_at desc);

-- Customer inquiries and rate-limit buckets are never available to anon/authenticated.
create table if not exists public.customer_inquiries (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  name text not null check (length(btrim(name)) between 1 and 120),
  email text not null check (length(email) between 3 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  contact_number text not null check (length(btrim(contact_number)) between 5 and 40),
  category text not null check (category in ('product', 'service', 'partnership', 'support', 'other')),
  message text not null check (length(btrim(message)) between 1 and 5000),
  privacy_notice_version text not null check (length(privacy_notice_version) between 1 and 80),
  consented_at timestamptz not null default now(),
  ip_hash text not null check (length(ip_hash) = 64),
  notification_status text not null default 'pending' check (notification_status in ('pending', 'sending', 'sent', 'failed')),
  notification_attempted_at timestamptz,
  notification_sent_at timestamptz,
  submitted_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > submitted_at)
);

create index if not exists customer_inquiries_submitted_at_idx
  on public.customer_inquiries (submitted_at desc);

create table if not exists public.customer_inquiry_rate_limits (
  bucket_key text not null check (length(bucket_key) = 64),
  window_start timestamptz not null,
  slot smallint not null check (slot between 1 and 5),
  expires_at timestamptz not null,
  primary key (bucket_key, window_start, slot)
);

create index if not exists customer_inquiry_rate_limits_expires_idx
  on public.customer_inquiry_rate_limits (expires_at);

-- Keep private helper functions outside the default PostgREST-exposed schema.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- All public-schema tables have RLS. Inquiry tables receive no anon/authenticated grants or policies.
alter table public.cms_content enable row level security;
alter table public.cms_media_assets enable row level security;
alter table public.cms_audit_events enable row level security;
alter table public.customer_inquiries enable row level security;
alter table public.customer_inquiry_rate_limits enable row level security;

revoke all on table public.cms_content from anon, authenticated;
revoke all on table public.cms_media_assets from anon, authenticated;
revoke all on table public.cms_audit_events from anon, authenticated;
revoke all on table public.customer_inquiries from anon, authenticated;
revoke all on table public.customer_inquiry_rate_limits from anon, authenticated;

grant select (id, content_type, slug, title, summary, content_data, status, publish_at, unpublish_at, created_at, updated_at)
  on table public.cms_content to anon;
grant select on table public.cms_content to authenticated;
grant insert, update, delete on table public.cms_content to authenticated;
grant select (id, mime_type, alt_text, status) on table public.cms_media_assets to anon;
grant select on table public.cms_media_assets to authenticated;
grant insert, update, delete on table public.cms_media_assets to authenticated;
grant select on table public.cms_audit_events to authenticated;
grant all on table public.cms_content, public.cms_media_assets, public.cms_audit_events,
  public.customer_inquiries, public.customer_inquiry_rate_limits to service_role;
grant usage, select on sequence public.cms_audit_events_id_seq to service_role;

-- Roles live in trusted Supabase Auth app_metadata; never use user_metadata for authorization.
create policy cms_content_public_or_cms_read
  on public.cms_content for select to anon, authenticated
  using (
    (
      status = 'published'
      and (publish_at is null or publish_at <= now())
      and (unpublish_at is null or unpublish_at > now())
    )
    or (auth.jwt() -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

create policy cms_content_create
  on public.cms_content for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'draft'
    and (
      (auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
      or (
        (auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'content_editor'
        and status in ('draft', 'in_review')
      )
    )
  );

create policy cms_content_update
  on public.cms_content for update to authenticated
  using (
    (auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
    or (
      (auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'content_editor'
      and created_by = (select auth.uid())
      and status in ('draft', 'in_review')
    )
  )
  with check (
    updated_by = (select auth.uid())
    and (
      (auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
      or (
        (auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'content_editor'
        and created_by = (select auth.uid())
        and status in ('draft', 'in_review')
      )
    )
  );

create policy cms_content_delete
  on public.cms_content for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator'));

create policy cms_media_public_read
  on public.cms_media_assets for select to anon, authenticated
  using (
    status = 'published'
    or (auth.jwt() -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

create policy cms_media_create
  on public.cms_media_assets for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and status = 'draft'
    and storage_path like (select auth.uid())::text || '/%'
    and (auth.jwt() -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

create policy cms_media_update
  on public.cms_media_assets for update to authenticated
  using (
    (auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
    or (
      (auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'content_editor'
      and uploaded_by = (select auth.uid())
      and status = 'draft'
    )
  )
  with check (
    updated_by = (select auth.uid())
    and (
      (auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
      or (
        (auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'content_editor'
        and uploaded_by = (select auth.uid())
        and status = 'draft'
      )
    )
  );

create policy cms_media_delete
  on public.cms_media_assets for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator'));

create or replace function private.enforce_cms_media_owner_path()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.uploaded_by is not null and split_part(new.storage_path, '/', 1) <> new.uploaded_by::text then
    raise exception 'CMS media must be stored under its uploader ID.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_cms_media_owner_path() from public, anon, authenticated;
create trigger cms_media_owner_path
  before insert or update of storage_path, uploaded_by on public.cms_media_assets
  for each row execute function private.enforce_cms_media_owner_path();

create policy cms_audit_admin_read
  on public.cms_audit_events for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator'));

create or replace function private.expire_inquiry_data()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  delete from public.customer_inquiries where expires_at <= now();
  delete from public.customer_inquiry_rate_limits where expires_at <= now();
end;
$$;
revoke all on function private.expire_inquiry_data() from public, anon, authenticated;

-- Supabase Cron records executions and runs the configured retention cleanup daily at 03:17 UTC.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'mln-expire-customer-inquiries',
  '17 3 * * *',
  'select private.expire_inquiry_data()'
);

create or replace function private.set_cms_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function private.enforce_cms_content_workflow()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
declare
  content_changed boolean;
begin
  content_changed := new.title is distinct from old.title
    or new.slug is distinct from old.slug
    or new.summary is distinct from old.summary
    or new.content_data is distinct from old.content_data;

  if content_changed and old.status in ('in_review', 'published') then
    new.status := 'draft';
    new.publish_at := null;
    new.unpublish_at := null;
  elsif new.status is distinct from old.status then
    if not (
      (old.status = 'draft' and new.status = 'in_review')
      or (old.status = 'in_review' and new.status in ('draft', 'published'))
      or (old.status = 'published' and new.status = 'archived')
      or (old.status = 'archived' and new.status = 'draft')
    ) then
      raise exception 'Invalid CMS content workflow transition.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.audit_cms_row_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  old_value jsonb;
  new_value jsonb;
  target_value text;
begin
  if tg_op <> 'INSERT' then old_value := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_value := to_jsonb(new); end if;
  target_value := coalesce(new_value ->> 'id', old_value ->> 'id');
  insert into public.cms_audit_events (actor_id, action, target_type, target_id, before_data, after_data)
  values (
    auth.uid(),
    lower(tg_op),
    case when tg_table_name = 'cms_content' then 'content' else 'media' end,
    target_value,
    old_value,
    new_value
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function private.set_cms_updated_at() from public, anon, authenticated;
revoke all on function private.enforce_cms_content_workflow() from public, anon, authenticated;
revoke all on function private.audit_cms_row_change() from public, anon, authenticated;

create trigger cms_content_updated_at
  before update on public.cms_content
  for each row execute function private.set_cms_updated_at();
create trigger cms_content_workflow
  before update on public.cms_content
  for each row execute function private.enforce_cms_content_workflow();
create trigger cms_content_audit
  after insert or update or delete on public.cms_content
  for each row execute function private.audit_cms_row_change();
create trigger cms_media_updated_at
  before update on public.cms_media_assets
  for each row execute function private.set_cms_updated_at();
create trigger cms_media_audit
  after insert or update or delete on public.cms_media_assets
  for each row execute function private.audit_cms_row_change();

-- CMS uploads are private. Public media is served only through an approval-checked signed-URL route.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mln-public-content',
  'mln-public-content',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy mln_cms_media_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'mln-public-content'
    and (auth.jwt() -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

create policy mln_cms_media_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'mln-public-content'
    and (auth.jwt() -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator')
  );
