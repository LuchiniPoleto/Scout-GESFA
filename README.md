# Scout GESFA v2.0 ⚜️

Plataforma **web + app instalável (PWA)** do **Grupo Escoteiro São Francisco de Assis**, projetada para rodar com **custo R\$ 0,00** para construir e manter.

## O que esta versão inclui
- **App instalável no celular (PWA)** — Android e iPhone direto do navegador, sem pagar Apple Store (US\$ 99/ano) ou Play Store (US\$ 25).
- **Segurança blindada (Supabase + RLS)** — contas pendentes e inativas bloqueadas no banco; chefe restrito ao próprio ramo; ficha médica separada; sem falha de troca de `jovem_id` em `vinculos`; trilha de auditoria imutável (`audit_logs`).
- **Todos os módulos funcionando:**
  - `index.html` — login, cadastro com confirmação e recuperação de senha.
  - `pages/painel.html` — dashboard personalizado por perfil + atalhos UEB/Paxtu.
  - `pages/avisos.html` — abas por ramo, fixar no topo, foto comprimida automaticamente, vídeo YouTube (Não Listado) e botão de compartilhar no WhatsApp.
  - `pages/calendario.html` — calendário mensal + lista de reuniões, acampamentos e eventos.
  - `pages/jovens.html` — cadastro em etapas (wizard), filtros, vínculos, autorizações de retirada, ficha médica restrita, histórico de situação, CSV e PDF.
  - `pages/presenca.html` — chamada rápida mobile (**P**resente / **F**alta / **J**ustificada).
  - `pages/financeiro.html` — mensal e anual UEB, lançamento em lote (todos ou por ramo), filtro por ano, baixa total/parcial, CSV e PDF.
  - `pages/filhos.html` — área da família com consentimento LGPD, controle de acesso do jovem, pagamentos por ano, presenças e ficha médica.
  - `pages/perfil.html` — dados, bandeira de situação, troca de senha, resumo escoteiro e PDF.
  - `pages/usuarios.html` — aprovação de contas, cargos acumuláveis, ramo do chefe, situação (ativo/inativo/reativado) e auditoria.
  - `pages/chefes.html` — contatos institucionais vindos do banco (controlados só pelo admin).
  - `pages/documentos.html` — biblioteca de links do Google Drive e PDFs pequenos no Storage privado.
- **Modo escuro**, **fundo otimizado** (1,76 MB → 78 KB) e **exportação PDF grátis** via `@media print`.

## Como colocar no ar (100% gratuito, ~15 minutos)

### 1. Crie uma conta institucional do grupo
Crie um e-mail gratuito (ex.: `scout.gesfa@gmail.com`) para ser dono do **GitHub**, **Supabase** e **Cloudflare Pages**. Assim o sistema nunca fica preso a uma conta pessoal.

### 2. Configure o Supabase (grátis)
1. Crie um novo projeto em [supabase.com](https://supabase.com).
2. Abra **SQL Editor** → cole todo o conteúdo de [`supabase/001_schema_completo.sql`](supabase/001_schema_completo.sql) → clique em **Run**.
3. Em **Authentication → URL Configuration**, adicione a URL do seu site (e `http://localhost:5500` para testes locais).
4. Em **Project Settings → API**, copie a **Project URL** e a chave **`anon` / `publishable`**.
5. Cole essas duas informações em [`js/config.js`](js/config.js). **Nunca** coloque a chave `service_role`.

### 3. Publique de graça no Cloudflare Pages
1. Suba esta pasta para um repositório no **GitHub** (privado ou público — nenhuma chave secreta está aqui!).
2. Acesse [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → conecte ao repositório.
3. Build command: *(deixe vazio)* · Output directory: `/`.
4. Pronto! Você ganha HTTPS automático e um endereço grátis (`https://scout-gesfa.pages.dev`).
   *(Também funciona em GitHub Pages ou Netlify sem alterar nada.)*

### 4. Crie o primeiro administrador
1. Abra o site publicado e cadastre sua conta pela tela **Criar uma conta**.
2. Confirme seu e-mail.
3. Volte ao **SQL Editor** do Supabase e rode o `UPDATE` comentado no final de `supabase/001_schema_completo.sql`, trocando o e-mail pelo seu.

### 5. Ative o Keep-Alive gratuito (evita pausa de 7 dias)
No GitHub: **Settings → Secrets and variables → Actions**, crie:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

O workflow [`.github/workflows/keepalive.yml`](.github/workflows/keepalive.yml) roda automaticamente a cada 3 dias e mantém o banco acordado.

### 6. Instale como App no celular
- **Android (Chrome):** abra o site → toque em **📲 Instalar App** no menu (ou ⋮ → *Instalar aplicativo*).
- **iPhone (Safari):** abra o site → toque em **Compartilhar** → **Adicionar à Tela de Início**.

## Testes antes de usar dados reais
Siga todo o roteiro em [`supabase/002_testes_rls.sql`](supabase/002_testes_rls.sql) e revise [`docs/LGPD_E_SEGURANCA.md`](docs/LGPD_E_SEGURANCA.md) com a diretoria.

## Documentação complementar
- [`docs/ARQUITETURA_E_CUSTO_ZERO.md`](docs/ARQUITETURA_E_CUSTO_ZERO.md)
- [`docs/LGPD_E_SEGURANCA.md`](docs/LGPD_E_SEGURANCA.md)
