-- One admin-uploaded PDF per user, shown in Candidaturas.

create table if not exists public.candidate_application_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  file_size bigint not null check (file_size > 0 and file_size <= 5242880),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists candidate_application_files_user_idx on public.candidate_application_files (user_id);

drop trigger if exists candidate_application_files_set_updated_at on public.candidate_application_files;
create trigger candidate_application_files_set_updated_at
before update on public.candidate_application_files
for each row execute function public.set_updated_at();

alter table public.candidate_application_files enable row level security;

drop policy if exists "application_files_select_own_or_admin" on public.candidate_application_files;
create policy "application_files_select_own_or_admin"
  on public.candidate_application_files for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "application_files_admin_insert" on public.candidate_application_files;
create policy "application_files_admin_insert"
  on public.candidate_application_files for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "application_files_admin_update" on public.candidate_application_files;
create policy "application_files_admin_update"
  on public.candidate_application_files for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "application_files_admin_delete" on public.candidate_application_files;
create policy "application_files_admin_delete"
  on public.candidate_application_files for delete
  to authenticated
  using (public.is_admin());

grant select, insert, update, delete on public.candidate_application_files to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-files', 'application-files', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "application_files_storage_select_own_or_admin" on storage.objects;
create policy "application_files_storage_select_own_or_admin"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'application-files'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "application_files_storage_admin_insert" on storage.objects;
create policy "application_files_storage_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'application-files'
    and public.is_admin()
  );

drop policy if exists "application_files_storage_admin_update" on storage.objects;
create policy "application_files_storage_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'application-files' and public.is_admin())
  with check (bucket_id = 'application-files' and public.is_admin());

drop policy if exists "application_files_storage_admin_delete" on storage.objects;
create policy "application_files_storage_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'application-files' and public.is_admin());
