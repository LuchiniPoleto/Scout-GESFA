# Segurança, Privacidade e LGPD — Scout GESFA v2.0

Este sistema pode tratar dados de **crianças e adolescentes**. Antes de cadastrar membros reais, valide estes pontos com a diretoria:

## Regras já implementadas no código e no banco
- **Negado por padrão (RLS):** todas as 14 tabelas usam Row Level Security; o papel `anon` não lê nenhuma tabela.
- **Sem autopromoção:** todo cadastro nasce `pendente`; somente o administrador libera e atribui cargos pela função segura `admin_atualizar_usuario`.
- **Contas inativas bloqueadas no banco:** mesmo um chefe ou financeiro desativado perde imediatamente o acesso via API e pela interface.
- **Escopo por ramo:** chefes só acessam jovens, chamadas e fichas médicas da própria seção (quando `ramo_chefe` é definido).
- **Vínculos protegidos:** responsáveis não conseguem editar `jovem_id` em `vinculos` (consentimento e acesso do jovem ocorrem somente via RPCs).
- **Ficha médica segregada:** separada de `jovens` e bloqueada para financeiro, jovem e chefes de outro ramo.
- **Auditoria imutável:** `audit_logs` registra quem alterou e quais campos mudaram, **sem copiar valores sensíveis de saúde**.
- **Storage privado:** o bucket `anexos-gesfa` não é público; arquivos usam URLs assinadas temporárias e limite de 5 MB.
- **Anti-XSS:** toda a interface usa criação segura de DOM (`textContent`), nunca inserindo texto do usuário em `innerHTML`.
- **Cabeçalhos de segurança:** `_headers` inclui `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` e `Referrer-Policy`.

## Boas práticas obrigatórias da diretoria
1. **Minimização de dados:** não duplique CPF/RG ou dados bancários que já ficam registrados oficialmente no **Paxtu (UEB)**.
2. **Consentimento dos responsáveis:** utilize o botão de registro de consentimento em `Meus filhos` antes de preencher a ficha médica.
3. **Proteção de login (contra bloqueio malicioso):** use o *rate limiting* nativo do Supabase Auth em vez de bloqueio permanente após 4 tentativas (que permitiria travar a conta do admin de propósito).
4. **Cuidados com backups:** se exportar CSV/PDF contendo dados de jovens, guarde apenas em local institucional restrito e apague cópias antigas de computadores pessoais.
5. **Política de retenção:** prefira marcar membros que saíram como **Inativo** e defina com a diretoria após quanto tempo dados sensíveis (ex.: ficha médica) devem ser removidos definitivamente.
6. **Chave `service_role`:** jamais cole em arquivos do site, GitHub, e-mail ou WhatsApp.
