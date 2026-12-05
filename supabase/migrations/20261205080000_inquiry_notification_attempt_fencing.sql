-- Fence notification status writes to the worker that owns the current attempt.
alter table public.customer_inquiries
  add column if not exists notification_attempt_id uuid;

-- Preserve recovery for legacy `sending` rows created before claim IDs existed.
update public.customer_inquiries
set notification_attempt_id = gen_random_uuid()
where notification_status = 'sending'
  and notification_attempt_id is null;

alter table public.customer_inquiries
  add constraint customer_inquiries_sending_requires_attempt_id
  check (notification_status <> 'sending' or notification_attempt_id is not null)
  not valid;

alter table public.customer_inquiries
  validate constraint customer_inquiries_sending_requires_attempt_id;
