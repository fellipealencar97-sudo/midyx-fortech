# GEMINI.md — GOVERNANÇA TÉCNICA E REGRAS DO PROJETO MIDYX

## 1. IDENTIDADE DO PROJETO E DO CLIENTE
- **Produto (Software):** MIDYX — Gestão Inteligente
- **Cliente Operacional:** FILTRAMAX — Filtros Industriais & Cabines de Pintura
- **Segmento:** Venda de filtros industriais e serviços de manutenção para cabines de pintura, hospitais, metalúrgicas, funilarias e indústrias.
- **Plataforma Alvo:** Exclusivo para **Desktop** (computador), com suporte a **PWA** (`manifest.json` + `service-worker.js`) configurado na reta final da Fase 1 para instalação como aplicativo nativo no computador.

---

## 2. METODOLOGIA DE TRABALHO OBRIGATÓRIA
- **Fluxo:** `ANALISAR → PLANEJAR → APROVAR → IMPLEMENTAR → TESTAR → EXPLICAR`
- **Regras de Execução:**
  1. Executar **um bloco/etapa por vez**, sempre aguardando aprovação explícita antes de avançar.
  2. Nunca alterar arquivos, esquemas de banco ou regras de negócio fora do escopo aprovado sem autorização.
  3. Diferenciar fatos verificados no código de planos ou hipóteses.
  4. Todo texto da interface (UI), mensagens de erro, validações, PDFs e documentação deve ser em **Português do Brasil (pt-BR)**.

---

## 3. STACK TECNOLÓGICA E ARQUITETURA (FASE 1)
- **Framework:** Next.js (App Router) + React + TypeScript (strict mode)
- **Estilização & UI:** Tailwind CSS + shadcn/ui + Lucide React (ícones)
- **Gráficos:** Recharts (para o gráfico de vendas dos últimos 6 meses e relatórios)
- **Geração de PDF:** `@react-pdf/renderer` ou geração client-side limpa com layout vetorial/timbrado FILTRAMAX
- **Backend & Banco de Dados:** Supabase (PostgreSQL, Auth, Storage, Row Level Security - RLS)
- **Hospedagem:** Vercel (100% compatível com tiers gratuitos iniciais)

### Estratégia de Fases (Integração Omie ERP)
- **Fase 1 (Atual):** Operação 100% autônoma no MIDYX, sem chamadas de API ao Omie, porém com schema preparado (`cnpj` único, endereço fiscal completo, distinção `produto`/`servico` e colunas `omie_cliente_id`, `omie_produto_id`, `omie_pedido_id`).
- **Fase 2 (Futura):** Integração unidirecional (`MIDYX → Omie`) via API REST para envio de clientes e pedidos/OS faturados/aprovados.

---

## 4. IDENTIDADE VISUAL E DESIGN SYSTEM (UI/UX)
- **Tema:** Dark Mode profundo (não criar modo claro na Fase 1).
- **Paleta de Cores Oficial:**
  - Fundo principal (Background): `#0B0A10`
  - Superfícies / Cartões (Cards & Sidebar): `#13121D`
  - Superfície elevada / Hover: `#1A1829`
  - Bordas sutis: `#1E1C2E`
  - Primária (Destaque / Botões / Ativo): `#7C3AED` (Violet) e `#6366F1` (Indigo)
  - Sucesso (Vendas / Metas / Aprovado): `#10B981`
  - Alerta / Pendência (Propostas enviadas / Aguardando): `#F59E0B`
  - Perigo / Inativo / Recusado: `#EF4444`
  - Texto principal: `#F8FAFC` | Texto secundário: `#94A3B8`
- **Layout Estrutural Desktop:**
  - **Sidebar fixa à esquerda:** Logo MIDYX, links (`Início`, `Clientes`, `Vendas`, `Propostas`, `Tarefas`, `Relatórios`, `Configurações` — respeitando RBAC), card do usuário logado (nome + cargo) e botão `Sair`.
  - **Topbar:** Busca global (`Buscar clientes, propostas, tarefas...`), sino de notificações com contador de não lidas e data atual por extenso.
  - **Dashboard (`Início`):** 4 KPIs principais (`Clientes ativos`, `Vendas do mês`, `Propostas`, `Atividades`), gráfico `Vendas nos últimos 6 meses`, widget `Próximas atividades`, `Funil de Oportunidades`, `Últimas ações` e card de progresso da `Meta Mensal`.
- **Exceção de Tema — PDF Timbrado FILTRAMAX:**
  - Os PDFs de orçamento/proposta devem usar **fundo branco (`#FFFFFF`)**, texto escuro de alto contraste e cabeçalho institucional com o logotipo oficial da **FILTRAMAX** (azul petróleo/industrial).

---

## 5. REGRAS DE NEGÓCIO FECHADAS (VERSÃO 1)

### 5.1 Controle de Acesso por Perfil (RBAC)
1. **`vendedor`:**
   - Visualiza e gerencia **apenas** sua própria carteira de empresas (`seller_id = auth.uid()`), contatos, históricos, orçamentos, pedidos, agenda e suas próprias comissões/metas.
   - **Permissão explícita:** Pode aprovar seus próprios orçamentos (`status = 'aprovado'`).
   - Não acessa gestão de usuários nem configurações globais.
2. **`gestor`:**
   - Visualiza toda a equipe, empresas, funil, orçamentos, pedidos, comissões e relatórios gerais.
   - Pode **reatribuir** o vendedor responsável (`seller_id`) de qualquer empresa.
   - Pode registrar faturamento de pedidos e gerenciar metas mensais.
3. **`admin`:**
   - Acesso irrestrito a todo o sistema, cadastro/edição de usuários e perfis, percentuais de comissão, catálogo, cláusulas padrão de PDF e futuras credenciais do Omie.

### 5.2 Kanban de Cadência & Clientes
- A entidade que se move nas colunas do Kanban é a **Empresa (`companies`)**.
- **6 Colunas Fixas (ordem obrigatória):**
  1. `prospeccao` → **Prospecção**
  2. `tentando_contato` → **Tentando contato**
  3. `reativacao` → **Reativação**
  4. `contato_mensal` → **Contato mensal** (calcula retorno sugerido em `+30 dias`)
  5. `contato_trimestral` → **Contato trimestral** (calcula retorno sugerido em `+90 dias`)
  6. `contato_semestral` → **Contato semestral** (calcula retorno sugerido em `+180 dias`)
- **Regras da Empresa:**
  - `cnpj` deve ser validado (14 dígitos) e **único** no banco.
  - Segmentos: `metalurgicas`, `hospitais`, `funilarias`, `industrias`, `outros`.
  - Status `active` (`Ativo` / `Inativo`).
  - **Alerta automático de 90 dias:** Empresas ativas sem pedido faturado há mais de 90 dias (ou cadastradas há > 90 dias sem nunca comprar) exibem badge visual de atenção.
- **Contatos / Decisores (`company_contacts`):**
  - Múltiplos contatos por empresa; botão direto para WhatsApp (`https://wa.me/55{whatsapp}?text=...`).
- **Timeline (`company_interactions`):**
  - Canais: `ligacao`, `whatsapp`, `email`, `reuniao`, `visita`, `sistema`.
  - Toda mudança de coluna no Kanban ou conversão de orçamento/pedido gera automaticamente um registro `sistema` na timeline.

### 5.3 Catálogo, Orçamentos e PDF Timbrado
- **Catálogo (`catalog_items`):** Híbrido (`produto` ou `servico`), com `sku` único, descrição técnica padrão, unidade, preço unitário e `omie_produto_id`.
- **Orçamentos (`quotes`):**
  - Numeração sequencial automática: `ORC-AAAA-0001`.
  - Cálculo por item: `(Quantidade × Preço Unitário) − Desconto`.
  - Campos técnicos obrigatórios/específicos: `evaluated_equipment` (Equipamento avaliado), `technical_responsible` (Técnico/Vendedor) e `installation_notes` (Observações de instalação).
  - Status: `rascunho`, `enviado`, `aprovado`, `recusado`.
  - **Orçamentos sem retorno:** Qualquer orçamento com `status = 'enviado'` há mais de `X` dias (configurável em `system_settings.quote_no_response_days`, padrão `5` dias) é destacado automaticamente.
  - **PDF Padrão FILTRAMAX:** Logo FILTRAMAX, dados completos da empresa/equipamento, tabela de itens, condições comerciais, bloco **Termo de Aceite** (data e assinatura) e cláusulas padrão (*Garantia, Execução, Normas de Segurança NRs e Prazo de Entrega*).

### 5.4 Pedidos, Faturamento, Metas e Comissões
- **Conversão 1-Clique:** Orçamento com status `aprovado` é convertido via RPC `convert_quote_to_order` em Pedido (`orders`) com status `aguardando_faturamento` (entra na previsão de vendas).
- **Faturamento:** Ao informar `invoice_number` (NF) e mudar o pedido para `faturado`:
  1. Atualiza `last_purchase_at` da empresa.
  2. Soma no **Faturamento Realizado** do mês e abate da **Meta Mensal**.
  3. Gera automaticamente o registro imutável na tabela `commissions` com base na taxa vigente do vendedor (`profiles.commission_rate`).

---

## 6. PADRÕES DE CÓDIGO E SEGURANÇA
- Sempre validar inputs no cliente e no servidor (Zod).
- Nunca expor `SERVICE_ROLE_KEY` no frontend.
- Confiar nas políticas **RLS do Supabase** como camada definitiva de autorização, complementadas por proteção de rotas no Next.js Middleware.
- Formatar valores monetários em `BRL` (`R$ 1.234,56`) e datas no padrão brasileiro (`dd/MM/yyyy`).