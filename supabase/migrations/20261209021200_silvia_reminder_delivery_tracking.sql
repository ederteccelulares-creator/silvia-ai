alter table public.reminders add column if not exists notified_at timestamptz;
create index if not exists reminders_due_unnotified_idx
on public.reminders (due_at)
where is_done = false and notified_at is null and due_at is not null;
