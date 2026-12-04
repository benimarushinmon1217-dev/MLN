-- Keep request-level role claims out of per-row RLS evaluation and index
-- the CMS actor references so user updates/deletes do not scan CMS history.
alter policy cms_content_public_or_cms_read on public.cms_content
  using (
    (
      status = 'published'
      and (publish_at is null or publish_at <= now())
      and (unpublish_at is null or unpublish_at > now())
    )
    or ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

alter policy cms_content_create on public.cms_content
  with check (
    created_by = (select auth.uid())
    and status = 'draft'
    and (
      ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
      or (
        ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') = 'content_editor'
        and status in ('draft', 'in_review')
      )
    )
  );

alter policy cms_content_update on public.cms_content
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') = 'content_editor'
      and created_by = (select auth.uid())
      and status in ('draft', 'in_review')
    )
  )
  with check (
    updated_by = (select auth.uid())
    and (
      ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
      or (
        ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') = 'content_editor'
        and created_by = (select auth.uid())
        and status in ('draft', 'in_review')
      )
    )
  );

alter policy cms_content_delete on public.cms_content
  using (((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator'));

alter policy cms_media_public_read on public.cms_media_assets
  using (
    status = 'published'
    or ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

alter policy cms_media_create on public.cms_media_assets
  with check (
    uploaded_by = (select auth.uid())
    and status = 'draft'
    and storage_path like (select auth.uid())::text || '/%'
    and ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

alter policy cms_media_update on public.cms_media_assets
  using (
    ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
    or (
      ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') = 'content_editor'
      and uploaded_by = (select auth.uid())
      and status = 'draft'
    )
  )
  with check (
    updated_by = (select auth.uid())
    and (
      ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator', 'moderator')
      or (
        ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') = 'content_editor'
        and uploaded_by = (select auth.uid())
        and status = 'draft'
      )
    )
  );

alter policy cms_media_delete on public.cms_media_assets
  using (((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator'));

alter policy cms_audit_admin_read on public.cms_audit_events
  using (((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator'));

alter policy mln_cms_media_read on storage.objects
  using (
    bucket_id = 'mln-public-content'
    and ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in
      ('super_admin', 'administrator', 'moderator', 'content_editor')
  );

alter policy mln_cms_media_delete on storage.objects
  using (
    bucket_id = 'mln-public-content'
    and ((select auth.jwt()) -> 'app_metadata' ->> 'cms_role') in ('super_admin', 'administrator')
  );

create index if not exists cms_audit_events_actor_id_idx
  on public.cms_audit_events (actor_id);
create index if not exists cms_content_created_by_idx
  on public.cms_content (created_by);
create index if not exists cms_content_updated_by_idx
  on public.cms_content (updated_by);
create index if not exists cms_media_assets_updated_by_idx
  on public.cms_media_assets (updated_by);
create index if not exists cms_media_assets_uploaded_by_idx
  on public.cms_media_assets (uploaded_by);
