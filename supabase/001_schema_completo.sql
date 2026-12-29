-- =====================================================================
-- SCOUT GESFA v2.0 | SCHEMA COMPLETO (Supabase / PostgreSQL)
-- Grupo Escoteiro São Francisco de Assis
--
-- COMO USAR:
-- 1) Em um projeto NOVO no Supabase, cole este script no SQL Editor e execute.
-- 2) Se já existe um banco antigo, FAÇA BACKUP antes de migrar.
-- 3) Ao final, troque o e-mail no bloco de promoção do 1º administrador
--    e execute aquele UPDATE somente depois de criar sua conta pelo site.
--
-- PRINCÍPIOS DE SEGURANÇA:
-- • RLS ativado em TODAS as tabelas expostas (negado por padrão).
-- • Papel `anon` (não logado) não tem acesso a nenhum dado.
-- • Usuários com papel 'pendente' ou situacao 'inativo' são bloqueados
--   no banco, não apenas no frontend.
-- • Chefes só acessam jovens/fichas do próprio ramo (ou todos se
--   ramo_chefe IS NULL / diretoria / admin).
-- • Ficha médica separada e restrita (não exposta a financeiro, jovem
--   ou chefes de outro ramo).
-- • Responsáveis NÃO conseguem alterar jovem_id em `vinculos`
--   (consentimento e acesso do jovem via RPCs protegidas).
-- • Trilha de auditoria imutável (`audit_logs`) sem vazar texto médico.
-- • NUNCA coloque a chave `service_role` / `secret` no site.
-- =====================================================================

create extension if not exists pgcrypto;

-- =====================================================================
-- 1. TABELAS
-- =====================================================================

-- ---------- 1.1 Perfis de conta (espelho seguro de auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text not null,
  telefone text,
  papel text not null default 'pendente'
    check (papel in ('pendente','chefe','diretoria','responsavel','jovem')),
  ramo_chefe text
    check (ramo_chefe is null or ramo_chefe in ('lobinho','escoteiro','senior','pioneiro')),
  is_financeiro boolean not null default false,
  is_admin boolean not null default false,
  situacao text not null default 'ativo'
    check (situacao in ('ativo','inativo','reativado')),
  motivo_situacao text,
  situacao_alterada_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists profiles_email_lower_idx on public.profiles (lower(email));
create index if not exists profiles_papel_idx on public.profiles (papel);
create index if not exists profiles_situacao_idx on public.profiles (situacao);

-- ---------- 1.2 Histórico de situação (ativo / inativo / reativado) ----------
create table if not exists public.status_historico (
  id uuid primary key default gen_random_uuid(),
  entidade text not null check (entidade in ('profile','jovem')),
  entidade_id uuid not null,
  situacao_anterior text,
  situacao_nova text not null check (situacao_nova in ('ativo','inativo','reativado')),
  motivo text,
  alterado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists status_historico_entidade_idx on public.status_historico (entidade, entidade_id, criado_em desc);

-- ---------- 1.3 Jovens (cadastro completo com campos opcionais LGPD) ----------
create table if not exists public.jovens (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  nome_social text,
  nascimento date,
  genero text,
  registro_ueb text,
  cpf text,
  rg text,
  ramo text check (ramo is null or ramo in ('lobinho','escoteiro','senior','pioneiro')),
  data_entrada date,
  -- Vida escolar (opcional)
  escola text,
  ano_escolar text,
  periodo_escolar text check (periodo_escolar is null or periodo_escolar in ('matutino','vespertino','integral','noturno')),
  -- Endereço da família (opcional)
  endereco text,
  bairro text,
  cidade text,
  cep text,
  -- Conta vinculada do jovem (opcional)
  user_id uuid unique references public.profiles(id) on delete set null,
  -- Situação e controle
  situacao text not null default 'ativo' check (situacao in ('ativo','inativo','reativado')),
  ativo boolean not null default true,
  motivo_situacao text,
  situacao_alterada_em timestamptz,
  observacoes text,
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists jovens_ramo_idx on public.jovens (ramo);
create index if not exists jovens_situacao_idx on public.jovens (situacao);
create index if not exists jovens_nome_idx on public.jovens (lower(nome));

-- ---------- 1.4 Vínculos Responsável <-> Jovem ----------
create table if not exists public.vinculos (
  id uuid primary key default gen_random_uuid(),
  jovem_id uuid not null references public.jovens(id) on delete cascade,
  responsavel_id uuid not null references public.profiles(id) on delete cascade,
  parentesco text default 'Responsável legal',
  telefone_emergencia text,
  jovem_acesso boolean not null default false,
  consentimento_em timestamptz,
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  unique(jovem_id, responsavel_id)
);
create index if not exists vinculos_resp_idx on public.vinculos (responsavel_id);
create index if not exists vinculos_jovem_idx on public.vinculos (jovem_id);

-- ---------- 1.5 Autorizações de retirada (separadas dos responsáveis legais) ----------
create table if not exists public.autorizacoes_retirada (
  id uuid primary key default gen_random_uuid(),
  jovem_id uuid not null references public.jovens(id) on delete cascade,
  nome text not null,
  parentesco text,
  documento text,
  telefone text,
  ativo boolean not null default true,
  observacoes text,
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists retirada_jovem_idx on public.autorizacoes_retirada (jovem_id);

-- ---------- 1.6 Fichas médicas (DADOS SENSÍVEIS - acesso altamente restrito) ----------
create table if not exists public.fichas_medicas (
  id uuid primary key default gen_random_uuid(),
  jovem_id uuid not null unique references public.jovens(id) on delete cascade,
  tipo_sanguineo text,
  fator_rh text,
  alergias text,
  restricoes_alimentares text,
  condicoes_medicas text,
  medicamentos text,
  vacinacao_em_dia boolean default false,
  plano_saude text,
  numero_carteirinha text,
  contato_emergencia text,
  telefone_emergencia text,
  observacoes text,
  atualizado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  atualizado_em timestamptz not null default now()
);

-- ---------- 1.7 Avisos e comunicados por categoria/ramo ----------
create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  texto text,
  categoria text not null default 'geral'
    check (categoria in ('geral','lobinho','escoteiro','senior','pioneiro','chefes')),
  fixado boolean not null default false,
  data_atividade date,
  horario_inicio text,
  horario_fim text,
  local text,
  video_url text,       -- Use link do YouTube (Não listado) para economizar Storage!
  imagem_path text,     -- Caminho no bucket privado `anexos-gesfa` (opcional)
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists avisos_cat_data_idx on public.avisos (categoria, fixado desc, criado_em desc);

-- ---------- 1.8 Reuniões, acampamentos e calendário ----------
create table if not exists public.reunioes (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  data_fim date,
  horario text,
  local text,
  titulo text not null,
  descricao text,
  tipo text not null default 'reuniao'
    check (tipo in ('reuniao','acampamento','evento','especial')),
  ramo text check (ramo is null or ramo in ('lobinho','escoteiro','senior','pioneiro')),
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists reunioes_data_idx on public.reunioes (data desc);

-- ---------- 1.9 Presenças (presente / falta / justificada) ----------
create table if not exists public.presencas (
  id uuid primary key default gen_random_uuid(),
  reuniao_id uuid not null references public.reunioes(id) on delete cascade,
  jovem_id uuid not null references public.jovens(id) on delete cascade,
  situacao text not null default 'presente'
    check (situacao in ('presente','falta','justificada')),
  presente boolean not null generated always as (situacao = 'presente') stored,
  observacao text,
  registrado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  registrado_em timestamptz not null default now(),
  unique(reuniao_id, jovem_id)
);
create index if not exists presencas_jovem_idx on public.presencas (jovem_id);
create index if not exists presencas_reuniao_idx on public.presencas (reuniao_id);

-- ---------- 1.10 Financeiro: obrigações (mensal / anual UEB / evento / outro) ----------
create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  jovem_id uuid not null references public.jovens(id) on delete cascade,
  descricao text not null,
  tipo text not null default 'mensal'
    check (tipo in ('mensal','anual_ueb','evento','outro')),
  ano_referencia integer check (ano_referencia is null or (ano_referencia >= 2000 and ano_referencia <= 2100)),
  mes_referencia integer check (mes_referencia is null or (mes_referencia >= 1 and mes_referencia <= 12)),
  valor numeric(12,2) not null check (valor >= 0),
  vencimento date not null,
  pago_em date,
  forma_pagamento text,
  observacao text,
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists pagamentos_jovem_venc_idx on public.pagamentos (jovem_id, vencimento desc);
create index if not exists pagamentos_ano_tipo_idx on public.pagamentos (ano_referencia, tipo);

-- ---------- 1.11 Financeiro: baixas parciais / múltiplos pagamentos ----------
create table if not exists public.pagamentos_baixas (
  id uuid primary key default gen_random_uuid(),
  pagamento_id uuid not null references public.pagamentos(id) on delete cascade,
  valor_pago numeric(12,2) not null check (valor_pago > 0),
  data_pagamento date not null default current_date,
  forma_pagamento text,
  observacao text,
  registrado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists baixas_pagamento_idx on public.pagamentos_baixas (pagamento_id);

-- ---------- 1.12 Contatos institucionais da chefia (controlado pelo Admin) ----------
create table if not exists public.contatos_chefia (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  funcao text not null,
  ramo text check (ramo is null or ramo in ('lobinho','escoteiro','senior','pioneiro')),
  email text,
  telefone text,
  ordem integer not null default 100,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- 1.13 Documentos e links (Google Drive ou Storage privado) ----------
create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao text,
  categoria text not null default 'institucional'
    check (categoria in ('autorizacao','institucional','ficha','ata','manual','outro')),
  url_externa text,
  storage_path text,
  visibilidade text not null default 'todos'
    check (visibilidade in ('todos','chefes','diretoria','admin')),
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);

-- ---------- 1.14 Auditoria imutável (LGPD e prestação de contas) ----------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  acao text not null check (acao in ('INSERT','UPDATE','DELETE')),
  tabela text not null,
  registro_id text,
  campos_alterados text[],
  criado_em timestamptz not null default now()
);
create index if not exists audit_logs_criado_idx on public.audit_logs (criado_em desc);
create index if not exists audit_logs_tabela_idx on public.audit_logs (tabela, registro_id);

-- =====================================================================
-- 2. FUNÇÕES AUXILIARES DE SEGURANÇA (SECURITY DEFINER sem recursão)
-- =====================================================================

create or replace function public.estou_ativo()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((
    select p.situacao in ('ativo','reativado') and p.papel <> 'pendente'
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;

create or replace function public.meu_papel()
returns text language sql stable security definer set search_path = public
as $$
  select p.papel from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.sou_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((
    select p.is_admin and p.situacao in ('ativo','reativado')
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;

create or replace function public.sou_diretoria()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((
    select p.situacao in ('ativo','reativado') and (p.papel = 'diretoria' or p.is_admin)
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;

create or replace function public.sou_chefe()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((
    select p.situacao in ('ativo','reativado')
       and (p.papel in ('chefe','diretoria') or p.is_admin)
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;

create or replace function public.sou_chefe_do_ramo(p_ramo text)
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((
    select p.situacao in ('ativo','reativado') and (
      p.is_admin
      or p.papel = 'diretoria'
      or (p.papel = 'chefe' and (p.ramo_chefe is null or p_ramo is null or p.ramo_chefe = p_ramo))
    )
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;

create or replace function public.sou_financeiro()
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((
    select p.situacao in ('ativo','reativado') and (p.is_financeiro or p.is_admin)
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;

create or replace function public.eh_meu_vinculo_resp(p_jovem uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.estou_ativo() and exists(
    select 1 from public.vinculos v
    where v.jovem_id = p_jovem and v.responsavel_id = auth.uid()
  );
$$;

create or replace function public.sou_o_jovem(p_jovem uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.estou_ativo() and exists(
    select 1 from public.jovens j
    where j.id = p_jovem and j.user_id = auth.uid()
  );
$$;

create or replace function public.pode_ver_jovem(p_jovem uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.estou_ativo() and (
    public.sou_admin()
    or public.sou_diretoria()
    or public.eh_meu_vinculo_resp(p_jovem)
    or public.sou_o_jovem(p_jovem)
    or exists(
      select 1 from public.jovens j
      where j.id = p_jovem and public.sou_chefe_do_ramo(j.ramo)
    )
  );
$$;

-- Ficha médica: SOMENTE admin, diretoria, chefe do MESMO ramo ou responsável vinculado.
-- (Financeiro sem cargo de chefia, chefes de outro ramo e menor NÃO acessam.)
create or replace function public.pode_ver_ficha_medica(p_jovem uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.estou_ativo() and (
    public.sou_admin()
    or public.sou_diretoria()
    or public.eh_meu_vinculo_resp(p_jovem)
    or exists(
      select 1 from public.jovens j
      where j.id = p_jovem and public.sou_chefe_do_ramo(j.ramo)
    )
  );
$$;

create or replace function public.pode_ver_aviso(p_categoria text)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.estou_ativo() and (
    p_categoria = 'geral'
    or public.sou_admin()
    or public.sou_diretoria()
    or (p_categoria = 'chefes' and public.sou_chefe())
    or (
      p_categoria in ('lobinho','escoteiro','senior','pioneiro')
      and (
        public.sou_chefe_do_ramo(p_categoria)
        or exists(select 1 from public.jovens j where j.user_id = auth.uid() and j.ramo = p_categoria)
        or exists(
          select 1 from public.vinculos v
          join public.jovens j on j.id = v.jovem_id
          where v.responsavel_id = auth.uid() and j.ramo = p_categoria
        )
      )
    )
  );
$$;

create or replace function public.pode_ver_reuniao(p_ramo text)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.estou_ativo() and (
    p_ramo is null
    or public.sou_admin()
    or public.sou_diretoria()
    or public.sou_chefe_do_ramo(p_ramo)
    or exists(select 1 from public.jovens j where j.user_id = auth.uid() and j.ramo = p_ramo)
    or exists(
      select 1 from public.vinculos v
      join public.jovens j on j.id = v.jovem_id
      where v.responsavel_id = auth.uid() and j.ramo = p_ramo
    )
  );
$$;

-- =====================================================================
-- 3. TRIGGERS (criação de usuário, proteção de colunas, histórico, auditoria)
-- =====================================================================

-- 3.1 Novo cadastro nasce SEMPRE 'pendente' (sem autopromoção)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, nome, email, papel, is_admin, is_financeiro, situacao)
  values (
    new.id,
    coalesce(trim(new.raw_user_meta_data->>'nome'), ''),
    new.email,
    'pendente',
    false,
    false,
    'ativo'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 3.2 Atualiza `atualizado_em` automaticamente
create or replace function public.touch_updated_at()
returns trigger language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_touch on public.profiles;
create trigger trg_profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists trg_jovens_touch on public.jovens;
create trigger trg_jovens_touch before update on public.jovens
for each row execute function public.touch_updated_at();

drop trigger if exists trg_avisos_touch on public.avisos;
create trigger trg_avisos_touch before update on public.avisos
for each row execute function public.touch_updated_at();

drop trigger if exists trg_pagamentos_touch on public.pagamentos;
create trigger trg_pagamentos_touch before update on public.pagamentos
for each row execute function public.touch_updated_at();

drop trigger if exists trg_chefia_touch on public.contatos_chefia;
create trigger trg_chefia_touch before update on public.contatos_chefia
for each row execute function public.touch_updated_at();

-- 3.3 Sincroniza jovens.ativo <-> jovens.situacao
create or replace function public.sync_jovem_ativo()
returns trigger language plpgsql
as $$
begin
  if new.situacao = 'inativo' then
    new.ativo := false;
  else
    new.ativo := true;
  end if;
  if tg_op = 'UPDATE' and old.situacao is distinct from new.situacao then
    new.situacao_alterada_em := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_jovens_sync_ativo on public.jovens;
create trigger trg_jovens_sync_ativo before insert or update on public.jovens
for each row execute function public.sync_jovem_ativo();

-- 3.4 Blindagem extra: mesmo com grant acidental, não-admin não muda privilégios
create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if current_user in ('postgres','supabase_admin') then
    return new;
  end if;
  if not public.sou_admin() then
    if new.is_admin is distinct from old.is_admin
       or new.is_financeiro is distinct from old.is_financeiro
       or new.papel is distinct from old.papel
       or new.ramo_chefe is distinct from old.ramo_chefe
       or new.situacao is distinct from old.situacao
       or lower(new.email) is distinct from lower(old.email) then
      raise exception 'Apenas o administrador pode alterar papel, ramo, permissões ou situação.';
    end if;
  end if;
  if old.situacao is distinct from new.situacao then
    new.situacao_alterada_em := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profiles on public.profiles;
create trigger trg_protect_profiles before update on public.profiles
for each row execute function public.protect_profile_columns();

-- 3.5 Histórico automático de situação (profiles e jovens)
create or replace function public.log_status_historico()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_ent text;
begin
  v_ent := case when tg_table_name = 'profiles' then 'profile' else 'jovem' end;
  if tg_op = 'INSERT' or old.situacao is distinct from new.situacao then
    insert into public.status_historico (entidade, entidade_id, situacao_anterior, situacao_nova, motivo, alterado_por)
    values (
      v_ent,
      new.id,
      case when tg_op = 'UPDATE' then old.situacao else null end,
      new.situacao,
      new.motivo_situacao,
      auth.uid()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_status_hist on public.profiles;
create trigger trg_profiles_status_hist after insert or update on public.profiles
for each row execute function public.log_status_historico();

drop trigger if exists trg_jovens_status_hist on public.jovens;
create trigger trg_jovens_status_hist after insert or update on public.jovens
for each row execute function public.log_status_historico();

-- 3.6 Auditoria imutável (NÃO grava valores sensíveis de saúde/CPF)
create or replace function public.audit_trigger_fn()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_id text;
  v_cols text[] := array[]::text[];
  v_old jsonb;
  v_new jsonb;
  k text;
begin
  if tg_op = 'INSERT' then
    v_id := to_jsonb(new)->>'id';
  elsif tg_op = 'DELETE' then
    v_id := to_jsonb(old)->>'id';
  else
    v_id := to_jsonb(new)->>'id';
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    for k in select jsonb_object_keys(v_new) loop
      if k not in ('atualizado_em','updated_at') and v_old->k is distinct from v_new->k then
        v_cols := array_append(v_cols, k);
      end if;
    end loop;
  end if;

  insert into public.audit_logs (user_id, acao, tabela, registro_id, campos_alterados)
  values (auth.uid(), tg_op, tg_table_name, v_id, case when array_length(v_cols,1) > 0 then v_cols else null end);

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after update or delete on public.profiles
for each row execute function public.audit_trigger_fn();

drop trigger if exists audit_jovens on public.jovens;
create trigger audit_jovens after insert or update or delete on public.jovens
for each row execute function public.audit_trigger_fn();

drop trigger if exists audit_fichas on public.fichas_medicas;
create trigger audit_fichas after insert or update or delete on public.fichas_medicas
for each row execute function public.audit_trigger_fn();

drop trigger if exists audit_vinculos on public.vinculos;
create trigger audit_vinculos after insert or update or delete on public.vinculos
for each row execute function public.audit_trigger_fn();

drop trigger if exists audit_pagamentos on public.pagamentos;
create trigger audit_pagamentos after insert or update or delete on public.pagamentos
for each row execute function public.audit_trigger_fn();

drop trigger if exists audit_baixas on public.pagamentos_baixas;
create trigger audit_baixas after insert or update or delete on public.pagamentos_baixas
for each row execute function public.audit_trigger_fn();

drop trigger if exists audit_chefia on public.contatos_chefia;
create trigger audit_chefia after insert or update or delete on public.contatos_chefia
for each row execute function public.audit_trigger_fn();

-- 3.7 Sincroniza pago_em quando baixas parciais quitam o valor
create or replace function public.sync_pagamento_baixas()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_pag_id uuid;
  v_valor_total numeric(12,2);
  v_soma numeric(12,2);
  v_ultima date;
begin
  v_pag_id := coalesce(new.pagamento_id, old.pagamento_id);
  select valor into v_valor_total from public.pagamentos where id = v_pag_id;
  select coalesce(sum(valor_pago), 0), max(data_pagamento)
    into v_soma, v_ultima
    from public.pagamentos_baixas
    where pagamento_id = v_pag_id;

  if v_soma >= v_valor_total and v_valor_total > 0 then
    update public.pagamentos set pago_em = v_ultima where id = v_pag_id;
  elsif tg_op = 'DELETE' and v_soma < v_valor_total then
    update public.pagamentos set pago_em = null where id = v_pag_id;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_sync_baixas on public.pagamentos_baixas;
create trigger trg_sync_baixas after insert or update or delete on public.pagamentos_baixas
for each row execute function public.sync_pagamento_baixas();

-- =====================================================================
-- 4. RPCs PROTEGIDAS (operações sensíveis feitas no servidor)
-- =====================================================================

-- 4.1 Responsável registra consentimento LGPD
create or replace function public.registrar_consentimento(p_jovem uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.estou_ativo() then
    raise exception 'Conta inativa ou aguardando aprovação.';
  end if;
  if not exists(select 1 from public.vinculos where jovem_id = p_jovem and responsavel_id = auth.uid()) then
    raise exception 'Vínculo de responsável não encontrado.';
  end if;
  update public.vinculos
     set consentimento_em = now()
   where jovem_id = p_jovem and responsavel_id = auth.uid();
end;
$$;

-- 4.2 Responsável libera/bloqueia acesso do próprio filho
create or replace function public.definir_acesso_jovem(p_jovem uuid, p_ativo boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.estou_ativo() then
    raise exception 'Conta inativa ou aguardando aprovação.';
  end if;
  if not exists(select 1 from public.vinculos where jovem_id = p_jovem and responsavel_id = auth.uid()) then
    raise exception 'Vínculo de responsável não encontrado.';
  end if;
  update public.vinculos
     set jovem_acesso = p_ativo
   where jovem_id = p_jovem and responsavel_id = auth.uid();
end;
$$;

-- 4.3 Usuário atualiza próprio telefone/nome (sem tocar em papel/permissões)
create or replace function public.atualizar_meu_contato(p_nome text, p_telefone text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Não autenticado.';
  end if;
  update public.profiles
     set nome = coalesce(nullif(trim(p_nome), ''), nome),
         telefone = nullif(trim(p_telefone), '')
   where id = auth.uid();
end;
$$;

-- 4.4 Admin gerencia usuário (papel, ramo, financeiro, situação e motivo)
create or replace function public.admin_atualizar_usuario(
  p_user_id uuid,
  p_papel text,
  p_ramo_chefe text,
  p_is_financeiro boolean,
  p_situacao text,
  p_motivo text default null
)
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_target public.profiles;
begin
  if not public.sou_admin() then
    raise exception 'Apenas o administrador pode executar esta ação.';
  end if;
  select * into v_target from public.profiles where id = p_user_id;
  if not found then
    raise exception 'Usuário não encontrado.';
  end if;
  if v_target.is_admin and p_user_id <> auth.uid() then
    raise exception 'Outro administrador principal não pode ser alterado por esta tela.';
  end if;
  if p_user_id = auth.uid() and p_situacao = 'inativo' then
    raise exception 'Você não pode desativar sua própria conta de administrador.';
  end if;
  update public.profiles
     set papel = p_papel,
         ramo_chefe = case when p_papel = 'chefe' then nullif(p_ramo_chefe, '') else null end,
         is_financeiro = coalesce(p_is_financeiro, false),
         situacao = p_situacao,
         motivo_situacao = nullif(trim(p_motivo), '')
   where id = p_user_id;
end;
$$;

-- 4.5 Admin consulta quem está autorizado a usar o ping de keep-alive (sem dados sensíveis)
create or replace function public.ping_keepalive()
returns text language sql stable security definer set search_path = public
as $$ select 'ok'::text; $$;

-- =====================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- =====================================================================

alter table public.profiles enable row level security;
alter table public.status_historico enable row level security;
alter table public.jovens enable row level security;
alter table public.vinculos enable row level security;
alter table public.autorizacoes_retirada enable row level security;
alter table public.fichas_medicas enable row level security;
alter table public.avisos enable row level security;
alter table public.reunioes enable row level security;
alter table public.presencas enable row level security;
alter table public.pagamentos enable row level security;
alter table public.pagamentos_baixas enable row level security;
alter table public.contatos_chefia enable row level security;
alter table public.documentos enable row level security;
alter table public.audit_logs enable row level security;

-- ---- profiles ----
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.sou_admin() or public.sou_diretoria() or public.sou_chefe());

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.sou_admin()) with check (public.sou_admin());

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete on public.profiles for delete to authenticated
  using (public.sou_admin() and id <> auth.uid());

-- ---- status_historico ----
drop policy if exists status_hist_select on public.status_historico;
create policy status_hist_select on public.status_historico for select to authenticated
  using (
    public.sou_admin()
    or public.sou_diretoria()
    or (entidade = 'profile' and entidade_id = auth.uid())
    or (entidade = 'jovem' and public.pode_ver_jovem(entidade_id))
  );

-- ---- jovens ----
drop policy if exists jovens_select on public.jovens;
create policy jovens_select on public.jovens for select to authenticated
  using (public.pode_ver_jovem(id) or public.sou_financeiro());

drop policy if exists jovens_insert on public.jovens;
create policy jovens_insert on public.jovens for insert to authenticated
  with check (public.sou_chefe_do_ramo(ramo));

drop policy if exists jovens_update on public.jovens;
create policy jovens_update on public.jovens for update to authenticated
  using (public.sou_chefe_do_ramo(ramo))
  with check (public.sou_chefe_do_ramo(ramo));

drop policy if exists jovens_delete on public.jovens;
create policy jovens_delete on public.jovens for delete to authenticated
  using (public.sou_admin());

-- ---- vinculos (SEM update direto de responsável!) ----
drop policy if exists vinculos_select on public.vinculos;
create policy vinculos_select on public.vinculos for select to authenticated
  using (
    public.sou_admin()
    or public.sou_diretoria()
    or (public.estou_ativo() and responsavel_id = auth.uid())
    or exists(select 1 from public.jovens j where j.id = jovem_id and public.sou_chefe_do_ramo(j.ramo))
    or exists(select 1 from public.jovens j where j.id = jovem_id and j.user_id = auth.uid() and jovem_acesso)
  );

drop policy if exists vinculos_manage_insert on public.vinculos;
create policy vinculos_manage_insert on public.vinculos for insert to authenticated
  with check (public.sou_admin() or exists(select 1 from public.jovens j where j.id = jovem_id and public.sou_chefe_do_ramo(j.ramo)));

drop policy if exists vinculos_manage_update on public.vinculos;
create policy vinculos_manage_update on public.vinculos for update to authenticated
  using (public.sou_admin() or public.sou_diretoria() or exists(select 1 from public.jovens j where j.id = jovem_id and public.sou_chefe_do_ramo(j.ramo)))
  with check (public.sou_admin() or public.sou_diretoria() or exists(select 1 from public.jovens j where j.id = jovem_id and public.sou_chefe_do_ramo(j.ramo)));

drop policy if exists vinculos_manage_delete on public.vinculos;
create policy vinculos_manage_delete on public.vinculos for delete to authenticated
  using (public.sou_admin() or public.sou_diretoria() or exists(select 1 from public.jovens j where j.id = jovem_id and public.sou_chefe_do_ramo(j.ramo)));

-- ---- autorizacoes_retirada ----
drop policy if exists retirada_select on public.autorizacoes_retirada;
create policy retirada_select on public.autorizacoes_retirada for select to authenticated
  using (public.pode_ver_ficha_medica(jovem_id));

drop policy if exists retirada_insert on public.autorizacoes_retirada;
create policy retirada_insert on public.autorizacoes_retirada for insert to authenticated
  with check (public.pode_ver_ficha_medica(jovem_id));

drop policy if exists retirada_update on public.autorizacoes_retirada;
create policy retirada_update on public.autorizacoes_retirada for update to authenticated
  using (public.pode_ver_ficha_medica(jovem_id))
  with check (public.pode_ver_ficha_medica(jovem_id));

drop policy if exists retirada_delete on public.autorizacoes_retirada;
create policy retirada_delete on public.autorizacoes_retirada for delete to authenticated
  using (public.pode_ver_ficha_medica(jovem_id));

-- ---- fichas_medicas (RESTRITO!) ----
drop policy if exists fichas_select on public.fichas_medicas;
create policy fichas_select on public.fichas_medicas for select to authenticated
  using (public.pode_ver_ficha_medica(jovem_id));

drop policy if exists fichas_insert on public.fichas_medicas;
create policy fichas_insert on public.fichas_medicas for insert to authenticated
  with check (public.pode_ver_ficha_medica(jovem_id));

drop policy if exists fichas_update on public.fichas_medicas;
create policy fichas_update on public.fichas_medicas for update to authenticated
  using (public.pode_ver_ficha_medica(jovem_id))
  with check (public.pode_ver_ficha_medica(jovem_id));

drop policy if exists fichas_delete on public.fichas_medicas;
create policy fichas_delete on public.fichas_medicas for delete to authenticated
  using (public.sou_admin());

-- ---- avisos (filtrado por categoria e status ativo!) ----
drop policy if exists avisos_select on public.avisos;
create policy avisos_select on public.avisos for select to authenticated
  using (public.pode_ver_aviso(categoria));

drop policy if exists avisos_insert on public.avisos;
create policy avisos_insert on public.avisos for insert to authenticated
  with check (
    public.sou_admin()
    or public.sou_diretoria()
    or (public.sou_chefe() and (categoria in ('geral','chefes') or public.sou_chefe_do_ramo(categoria)))
  );

drop policy if exists avisos_update on public.avisos;
create policy avisos_update on public.avisos for update to authenticated
  using (public.sou_admin() or (public.sou_chefe() and criado_por = auth.uid()))
  with check (public.sou_admin() or (public.sou_chefe() and criado_por = auth.uid()));

drop policy if exists avisos_delete on public.avisos;
create policy avisos_delete on public.avisos for delete to authenticated
  using (public.sou_admin() or (public.sou_chefe() and criado_por = auth.uid()));

-- ---- reunioes (calendário e chamada) ----
drop policy if exists reunioes_select on public.reunioes;
create policy reunioes_select on public.reunioes for select to authenticated
  using (public.pode_ver_reuniao(ramo));

drop policy if exists reunioes_insert on public.reunioes;
create policy reunioes_insert on public.reunioes for insert to authenticated
  with check (public.sou_chefe_do_ramo(ramo));

drop policy if exists reunioes_update on public.reunioes;
create policy reunioes_update on public.reunioes for update to authenticated
  using (public.sou_chefe_do_ramo(ramo))
  with check (public.sou_chefe_do_ramo(ramo));

drop policy if exists reunioes_delete on public.reunioes;
create policy reunioes_delete on public.reunioes for delete to authenticated
  using (public.sou_admin() or (public.sou_chefe_do_ramo(ramo) and criado_por = auth.uid()));

-- ---- presencas ----
drop policy if exists presencas_select on public.presencas;
create policy presencas_select on public.presencas for select to authenticated
  using (public.pode_ver_jovem(jovem_id));

drop policy if exists presencas_manage on public.presencas;
create policy presencas_manage on public.presencas for all to authenticated
  using (exists(select 1 from public.jovens j where j.id = jovem_id and public.sou_chefe_do_ramo(j.ramo)))
  with check (exists(select 1 from public.jovens j where j.id = jovem_id and public.sou_chefe_do_ramo(j.ramo)));

-- ---- pagamentos ----
drop policy if exists pagamentos_select on public.pagamentos;
create policy pagamentos_select on public.pagamentos for select to authenticated
  using (public.sou_financeiro() or public.sou_diretoria() or public.eh_meu_vinculo_resp(jovem_id) or public.sou_o_jovem(jovem_id));

drop policy if exists pagamentos_insert on public.pagamentos;
create policy pagamentos_insert on public.pagamentos for insert to authenticated
  with check (public.sou_financeiro());

drop policy if exists pagamentos_update on public.pagamentos;
create policy pagamentos_update on public.pagamentos for update to authenticated
  using (public.sou_financeiro()) with check (public.sou_financeiro());

drop policy if exists pagamentos_delete on public.pagamentos;
create policy pagamentos_delete on public.pagamentos for delete to authenticated
  using (public.sou_financeiro());

-- ---- pagamentos_baixas ----
drop policy if exists baixas_select on public.pagamentos_baixas;
create policy baixas_select on public.pagamentos_baixas for select to authenticated
  using (
    public.sou_financeiro()
    or public.sou_diretoria()
    or exists(
      select 1 from public.pagamentos p
      where p.id = pagamento_id and (public.eh_meu_vinculo_resp(p.jovem_id) or public.sou_o_jovem(p.jovem_id))
    )
  );

drop policy if exists baixas_manage on public.pagamentos_baixas;
create policy baixas_manage on public.pagamentos_baixas for all to authenticated
  using (public.sou_financeiro()) with check (public.sou_financeiro());

-- ---- contatos_chefia (somente admin gerencia; ativos leem) ----
drop policy if exists chefia_select on public.contatos_chefia;
create policy chefia_select on public.contatos_chefia for select to authenticated
  using (public.estou_ativo() and (ativo or public.sou_admin()));

drop policy if exists chefia_manage on public.contatos_chefia;
create policy chefia_manage on public.contatos_chefia for all to authenticated
  using (public.sou_admin()) with check (public.sou_admin());

-- ---- documentos ----
drop policy if exists docs_select on public.documentos;
create policy docs_select on public.documentos for select to authenticated
  using (
    public.estou_ativo() and (
      visibilidade = 'todos'
      or (visibilidade = 'chefes' and public.sou_chefe())
      or (visibilidade = 'diretoria' and public.sou_diretoria())
      or (visibilidade = 'admin' and public.sou_admin())
    )
  );

drop policy if exists docs_manage on public.documentos;
create policy docs_manage on public.documentos for all to authenticated
  using (public.sou_chefe()) with check (public.sou_chefe());

-- ---- audit_logs (SOMENTE leitura por admin/diretoria; imutável!) ----
drop policy if exists audit_select on public.audit_logs;
create policy audit_select on public.audit_logs for select to authenticated
  using (public.sou_admin() or public.sou_diretoria());

-- =====================================================================
-- 6. PRIVILÉGIOS MÍNIMOS (nenhum acesso para `anon`)
-- =====================================================================
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;

grant usage on schema public to authenticated;
grant select, delete on public.profiles to authenticated;
revoke insert, update on public.profiles from authenticated;
grant update (nome, telefone, papel, ramo_chefe, is_financeiro, situacao, motivo_situacao, atualizado_em) on public.profiles to authenticated;

grant select on public.status_historico, public.audit_logs to authenticated;
grant select, insert, update, delete on
  public.jovens,
  public.vinculos,
  public.autorizacoes_retirada,
  public.fichas_medicas,
  public.avisos,
  public.reunioes,
  public.presencas,
  public.pagamentos,
  public.pagamentos_baixas,
  public.contatos_chefia,
  public.documentos
to authenticated;

grant execute on function public.registrar_consentimento(uuid) to authenticated;
grant execute on function public.definir_acesso_jovem(uuid, boolean) to authenticated;
grant execute on function public.atualizar_meu_contato(text, text) to authenticated;
grant execute on function public.admin_atualizar_usuario(uuid, text, text, boolean, text, text) to authenticated;
grant execute on function public.ping_keepalive() to anon, authenticated;

-- =====================================================================
-- 7. STORAGE PRIVADO (Opcional - para fotos de avisos e documentos PDF)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'anexos-gesfa',
  'anexos-gesfa',
  false,
  5242880, -- limite de 5 MB por arquivo para proteger o 1 GB grátis
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do nothing;

drop policy if exists anexos_select on storage.objects;
create policy anexos_select on storage.objects for select to authenticated
  using (bucket_id = 'anexos-gesfa' and public.estou_ativo());

drop policy if exists anexos_insert on storage.objects;
create policy anexos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos-gesfa' and public.sou_chefe());

drop policy if exists anexos_delete on storage.objects;
create policy anexos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'anexos-gesfa' and (public.sou_admin() or public.sou_chefe()));

-- =====================================================================
-- 8. PROMOÇÃO DO PRIMEIRO ADMINISTRADOR (EXECUTAR DEPOIS DO 1º CADASTRO)
-- =====================================================================
-- ⚠️ Troque o e-mail abaixo pelo e-mail institucional do grupo (ou do admin)
--    APÓS criar e confirmar a conta pela tela de login do site:
--
-- update public.profiles
--    set is_admin = true,
--        is_financeiro = true,
--        papel = 'diretoria',
--        situacao = 'ativo'
--  where lower(email) = lower('TROQUE_PELO_EMAIL_DO_ADMIN@exemplo.com');
--
-- Conferência:
-- select nome, email, papel, is_financeiro, is_admin, situacao
--   from public.profiles where is_admin = true;
