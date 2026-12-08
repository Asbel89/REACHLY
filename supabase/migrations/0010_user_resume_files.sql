-- Administrator-provided curriculum PDFs, separate from candidate-uploaded resumes
-- and from the single generated "candidate application file" per user.

create table if not exists public.user_resume_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  file_size bigint not null check (file_size > 0 and file_size <= 5242880),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = user_id::text)
);

create index if not exists user_resume_files_user_created_idx
  on public.user_resume_files (user_id, created_at desc);

drop trigger if exists user_resume_files_set_updated_at on public.user_resume_files;
create trigger user_resume_files_set_updated_at
before update on public.user_resume_files
for each row execute function public.set_updated_at();

alter table public.user_resume_files enable row level security;

drop policy if exists "user_resume_files_select_own_or_admin" on public.user_resume_files;
create policy "user_resume_files_select_own_or_admin"
  on public.user_resume_files for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "user_resume_files_admin_insert" on public.user_resume_files;
create policy "user_resume_files_admin_insert"
  on public.user_resume_files for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "user_resume_files_admin_update" on public.user_resume_files;
create policy "user_resume_files_admin_update"
  on public.user_resume_files for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "user_resume_files_admin_delete" on public.user_resume_files;
create policy "user_resume_files_admin_delete"
  on public.user_resume_files for delete
  to authenticated
  using (public.is_admin());

grant select, insert, update, delete on public.user_resume_files to authenticated;

-- Reuse the private application-files bucket created by migration 0005.
-- Objects remain under <user_id>/<random-uuid>.pdf; existing storage policies
-- allow the owner or an administrator to read, while only admins can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-files', 'application-files', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
