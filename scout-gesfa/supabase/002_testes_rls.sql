-- =====================================================================
-- SCOUT GESFA v2.0 | ROTEIRO DE TESTES DE SEGURANÇA (RLS)
-- Execute em um ambiente de testes APÓS cadastrar contas fictícias de:
--   • 1 Admin      • 1 Diretoria    • 1 Financeiro
--   • 1 Chefe (lobinho)  • 1 Chefe (escoteiro)
--   • 1 Responsável (vinculado a 1 jovem lobinho)
--   • 1 Jovem      • 1 Pendente     • 1 Inativo
-- =====================================================================

-- 1) Conferir se TODAS as tabelas do schema public estão com RLS ativado
select tablename, rowsecurity
  from pg_tables
 where schemaname = 'public'
 order by tablename;
-- Esperado: rowsecurity = true em TODAS as linhas.

-- 2) Conferir se o papel `anon` NÃO possui acesso a nenhuma tabela
select grantee, table_name, privilege_type
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee = 'anon';
-- Esperado: 0 linhas.

-- 3) Conferir políticas existentes por tabela
select tablename, policyname, cmd, roles
  from pg_policies
 where schemaname = 'public'
 order by tablename, cmd, policyname;

-- 4) Checklist manual obrigatório pela interface / DevTools:
-- [ ] Conta pendente NÃO lê avisos, jovens, reuniões nem documentos.
-- [ ] Conta inativa (mesmo chefe/financeiro) é bloqueada no login E no banco.
-- [ ] Jovem tenta acessar financeiro.html -> bloqueado na tela e 0 linhas via API.
-- [ ] Jovem tenta ler ficha médica própria -> 0 linhas via API.
-- [ ] Responsável tenta dar UPDATE em vinculos trocando jovem_id -> ERRO de RLS.
-- [ ] Responsável tenta consultar pagamento/jovem de outra família -> 0 linhas.
-- [ ] Chefe de lobinho tenta abrir jovem ou ficha médica de escoteiro -> 0 linhas.
-- [ ] Chefe tenta ler aviso da categoria 'chefes' -> PERMITIDO.
-- [ ] Jovem/Responsável tenta ler aviso da categoria 'chefes' -> 0 linhas.
-- [ ] Financeiro (sem ser chefe) tenta ler fichas_medicas -> 0 linhas.
-- [ ] Qualquer não-admin tenta mudar próprio papel/is_admin -> ERRO de trigger/RLS.
-- [ ] Alteração em jovem/pagamento/perfil gera linha correspondente em audit_logs.
-- [ ] Usuário tenta apagar ou alterar audit_logs -> ERRO de permissão.
