-- ============================================================================
-- Reachly - verificacao do Supabase (cole no SQL Editor e rode tudo)
--
-- As secoes 8 e 9 escrevem dados de teste dentro de uma transacao e terminam
-- com ROLLBACK: nada fica gravado no banco.
--
-- Resultados esperados:
--   - 9 tabelas com status OK e rls_ativo = true, cada uma com >= 1 policy
--   - 5 funcoes (3 delas security_definer = true)
--   - trigger on_auth_user_created presente
--   - bucket resumes: public = false, file_size_limit = 5242880,
--     allowed_mime_types = {application/pdf}
--   - 4 policies resumes_storage_*
--   - 4 tabelas na publicacao supabase_realtime
--   - secao 8: resultado OK
--   - secao 9: proprias = 1, alheias = 0 e mensagens OK nos NOTICE
-- ============================================================================

-- 1. Tabelas, RLS e quantidade de policies ----------------------------------
select
  t.name as tabela,
  case when c.oid is null then 'FALTANDO' else 'OK' end as status,
  coalesce(c.relrowsecurity, false) as rls_ativo,
  coalesce((select count(*) from pg_policy p where p.polrelid = c.oid), 0) as policies
from (values
  ('profiles'),
  ('professional_profiles'),
  ('resumes'),
  ('applications'),
  ('application_history'),
  ('application_notes'),
  ('consents'),
  ('notifications'),
  ('user_roles')
) as t(name)
left join pg_class c
  on c.relname = t.name
 and c.relnamespace = 'public'::regnamespace
order by t.name;

-- 2. Funcoes ----------------------------------------------------------------
select
  p.proname as funcao,
  pg_get_function_identity_arguments(p.oid) as argumentos,
  p.prosecdef as security_definer
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in (
    'set_updated_at',
    'handle_new_user',
    'is_admin',
    'withdraw_application',
    'withdraw_consent'
  )
order by p.proname;

-- 3. Trigger de criacao de profile ------------------------------------------
select tgname as trigger_name
from pg_trigger
where tgrelid = 'auth.users'::regclass
  and not tgisinternal;

-- 4. Bucket de CVs ----------------------------------------------------------
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'resumes';

-- 5. Policies de Storage ----------------------------------------------------
select policyname, cmd, roles::text as roles
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname like 'resumes_storage_%'
order by policyname;

-- 6. Realtime ---------------------------------------------------------------
select tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
order by tablename;

-- 7. Constraints de status --------------------------------------------------
select conname, pg_get_constraintdef(oid) as definicao
from pg_constraint
where conrelid = 'public.applications'::regclass
  and contype = 'c'
order by conname;

-- ============================================================================
-- 8. Teste funcional do trigger handle_new_user (rollback no final)
-- ============================================================================
begin;

do $$
declare
  v_uid uuid := gen_random_uuid();
begin
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data
  ) values (
    v_uid,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'smoke-' || replace(v_uid::text, '-', '') || '@example.com',
    '',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Smoke Test Reachly"}'::jsonb
  );

  if not exists (
    select 1
    from public.profiles
    where id = v_uid
      and full_name = 'Smoke Test Reachly'
      and profile_status = 'draft'
  ) then
    raise exception 'FALHOU: handle_new_user nao criou o profile';
  end if;
end
$$;

select
  'trigger handle_new_user' as teste,
  case when exists (
    select 1 from public.profiles where full_name = 'Smoke Test Reachly'
  ) then 'OK' else 'FALHOU' end as resultado;

rollback;

-- ============================================================================
-- 9. Isolamento RLS entre dois candidatos (rollback no final)
-- ============================================================================
begin;

do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
begin
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data
  ) values
  (
    v_a,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'rls-a-' || replace(v_a::text, '-', '') || '@example.com',
    '',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"RLS Candidate A"}'::jsonb
  ),
  (
    v_b,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'rls-b-' || replace(v_b::text, '-', '') || '@example.com',
    '',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"RLS Candidate B"}'::jsonb
  );

  insert into public.applications (user_id, company_name, job_position, status)
  values
    (v_a, 'Empresa A', 'Cargo A', 'pending_review'),
    (v_b, 'Empresa B', 'Cargo B', 'pending_review');

  perform set_config('reachly.test.a', v_a::text, true);
  perform set_config('reachly.test.b', v_b::text, true);
end
$$;

set local role authenticated;

select set_config(
  'request.jwt.claim.sub',
  current_setting('reachly.test.a'),
  true
);

select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', current_setting('reachly.test.a'),
    'role', 'authenticated'
  )::text,
  true
);

select
  'RLS: candidato A so ve suas applications' as teste,
  count(*) filter (where user_id = current_setting('reachly.test.a')::uuid) as proprias,
  count(*) filter (where user_id = current_setting('reachly.test.b')::uuid) as alheias
from public.applications;

do $$
declare
  v_affected integer;
begin
  update public.applications
     set company_name = 'HACK'
   where user_id = current_setting('reachly.test.b')::uuid;
  get diagnostics v_affected = row_count;

  if v_affected <> 0 then
    raise exception 'FALHOU: candidato A alterou % application(s) do candidato B', v_affected;
  end if;

  raise notice 'OK: candidato A nao consegue alterar applications do candidato B';
end
$$;

do $$
begin
  begin
    insert into public.applications (user_id, company_name, job_position)
    values (
      current_setting('reachly.test.a')::uuid,
      'Tentativa de insercao',
      'Candidato nao pode criar'
    );
    raise exception 'FALHOU: candidato conseguiu inserir application';
  exception
    when insufficient_privilege then
      raise notice 'OK: insercao de application bloqueada por RLS';
  end;
end
$$;

reset role;
rollback;

-- ============================================================================
-- Se as secoes retornarem OK, o backend esta pronto para o teste na aplicacao.
-- ============================================================================
