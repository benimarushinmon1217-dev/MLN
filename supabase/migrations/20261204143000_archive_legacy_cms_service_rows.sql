-- Services are fixed website content. Archive the legacy CMS seed rows so the CMS only manages products and bulletins.
update public.cms_content
set status = 'archived',
    publish_at = null,
    unpublish_at = null
where content_type = 'service'
  and status = 'published';
