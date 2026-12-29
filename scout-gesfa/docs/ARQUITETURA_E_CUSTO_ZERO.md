# Arquitetura Custo Zero — Scout GESFA v2.0

## Resumo da stack gratuita (R\$ 0,00 / mês)

| Camada | Serviço gratuito | Limite gratuito | Por que sobra para o grupo |
|---|---|---|---|
| **Web + App Mobile** | HTML5/CSS3/JS puro + **PWA** | Sem taxas de loja | 1 código só, atualiza instantaneamente |
| **Hospedagem + HTTPS** | **Cloudflare Pages** | Banda ilimitada | Suporta milhares de acessos grátis |
| **Banco de dados** | **Supabase PostgreSQL** | 500 MB | Texto de anos de grupo fica abaixo de 50 MB |
| **Autenticação** | **Supabase Auth** | 50.000 usuários/mês | Folga enorme para ~30–200 membros |
| **Arquivos pequenos** | **Supabase Storage** | 1 GB | Fotos comprimidas (~100 KB) rendem milhares |
| **Vídeos dos avisos** | **YouTube (Não listado)** | Ilimitado | Zero consumo do 1 GB do Supabase |
| **Arquivos pesados** | **Google Drive institucional** | 15 GB grátis | Ideal para atas antigas e arquivo histórico |
| **Keep-Alive** | **GitHub Actions** | 2.000 min/mês | Evita pausa automática de 7 dias do Supabase |
| **E-mails Auth (opcional)** | **Resend** ou **Brevo** | 3.000/mês ou 300/dia | Contorna limite baixo do SMTP padrão |
| **PDFs e planilhas** | Navegador (`@media print` + CSV) | Ilimitado | Zero custo de servidor ou bibliotecas |

## Comparativo: PWA vs Loja de Apps
- **Google Play Store:** US\$ 25 (taxa única + regras rígidas de conta e revisão).
- **Apple App Store:** US\$ 99 **por ano**.
- **PWA (adotado aqui):** **R\$ 0,00**. Instala na tela inicial, abre sem barra do navegador, tem ícone próprio do GESFA e funciona no Android e no iPhone.

## Passagem de bastão para futuras diretorias
1. Todas as contas (GitHub, Supabase, Cloudflare, Google Drive) devem estar no **e-mail institucional do grupo**.
2. Manter sempre **pelo menos 2 administradores ativos** (ex.: Diretor Presidente + Tesoureiro/Secretário).
3. Ao trocar a diretoria: transferir senhas, revogar contas antigas e manter este repositório atualizado.
4. **Backup semanal recomendado:** exportar as tabelas principais em CSV/JSON (pelo próprio painel ou `pg_dump`) e salvar criptografado no Google Drive institucional.

## Modelo unificado do banco (`supabase/001_schema_completo.sql`)
Todas as 14 tabelas estão em português (fácil leitura por voluntários):
1. `profiles` — contas, papéis, ramo do chefe e bandeira de situação.
2. `status_historico` — histórico automático de ativo / inativo / reativado.
3. `jovens` — cadastro completo com campos opcionais (LGPD).
4. `vinculos` — relação responsável ↔ jovem com consentimento e acesso do jovem.
5. `autorizacoes_retirada` — terceiros autorizados a buscar o jovem.
6. `fichas_medicas` — dados sensíveis separados e altamente restritos.
7. `avisos` — comunicados por categoria/ramo, fixados, foto e link YouTube.
8. `reunioes` — agenda/calendário unificado com a lista de chamada.
9. `presencas` — presente, falta e justificada.
10. `pagamentos` — mensalidades, anual UEB, eventos e outros.
11. `pagamentos_baixas` — suporte a pagamentos parciais/múltiplos.
12. `contatos_chefia` — lista institucional controlada pelo admin.
13. `documentos` — links do Drive e PDFs pequenos no Storage privado.
14. `audit_logs` — trilha imutável de alterações (sem texto médico sensível).
