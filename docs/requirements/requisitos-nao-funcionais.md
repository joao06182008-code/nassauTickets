# Requisitos Não Funcionais (RNF)

Este documento especifica os requisitos não funcionais do **nassauTickets**, detalhando as decisões arquiteturais e técnicas adotadas para atender aos critérios de **segurança, concorrência, disponibilidade (recuperação de desastres), auditoria e desempenho** exigidos pelo laboratório.

---

## 1. Segurança da Informação

| ID | Requisito | Implementação no Sistema |
|---|---|---|
| **RNF01** | Armazenamento seguro de senhas | As senhas dos usuários nunca são persistidas em texto puro. O módulo `backend/src/utils/password.js` deriva chaves de 64 bytes com **`crypto.scryptSync`** e sal criptográfico aleatório de 16 bytes por usuário (`scrypt:<salt>:<hash>`), validando logins em tempo constante com **`crypto.timingSafeEqual`** para mitigar ataques de temporização. |
| **RNF02** | Autenticação *stateless* e autorização baseada em papéis (RBAC) | Sessões autenticadas utilizam **JSON Web Tokens (JWT)** assinados com `JWT_SECRET` e expiração padrão de 8 horas (1 turno de expediente). O middleware `authenticate` valida assinatura e expiração; `requireRole('GESTOR')` restringe todas as rotas `/api/admin/*`. |
| **RNF03** | Proteção de cabeçalhos HTTP e política de CORS | O servidor Express utiliza **`helmet`** para configurar cabeçalhos de proteção (`X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, etc.) e **`cors`** restrito à origem declarada em `CORS_ORIGIN`. |
| **RNF04** | Prevenção contra *SQL Injection* e validação de entrada | 100% das consultas SQL utilizam *prepared statements* / parâmetros posicionais (`?`) via `mysql2/promise` e `node:sqlite`. Todos os *payloads* e *query params* passam por validação estrita de esquema com **`zod`**. |
| **RNF05** | Mitigação de abuso no totem público (*Rate Limiting*) | Como `POST /api/tickets` é público e anônimo, o middleware `createEmitRateLimiter` aplica janela de bloqueio por identificador do terminal (`X-Totem-Client`) ou endereço IP (`HTTP 429` + cabeçalho `Retry-After`). |
| **RNF06** | Gestão segura de segredos | Credenciais de banco (`DB_PASSWORD`) e segredo de assinatura (`JWT_SECRET`) ficam restritos a variáveis de ambiente (`backend/.env`), ignoradas no versionamento pelo `.gitignore`. |

---

## 2. Controle de Concorrência e Atomicidade

Um dos desafios centrais destacados na especificação do laboratório é: *"Se dois ou mais AA chamam a próxima senha praticamente ao mesmo tempo, como o sistema tratará para qual AA e respectivo guichê será direcionado o SA?"*

| ID | Requisito | Implementação no Sistema |
|---|---|---|
| **RNF07** | Sequenciamento diário livre de duplicidade | Em `POST /api/tickets`, a leitura e o incremento de `sequenciais_diarios` ocorrem dentro de uma transação ACID usando **`SELECT ultimo_numero ... FOR UPDATE`**. Se dois totens solicitarem senha `SG` no mesmo milissegundo, o InnoDB serializa o acesso à linha do tipo e garante códigos `YYMMDD-PPSQ` estritamente sequenciais e únicos (reforçados por `UNIQUE KEY uk_senhas_codigo`). |
| **RNF08** | Chamada simultânea entre múltiplos guichês sem colisão | Em `callNextTicket` (`queueService.js`), a seleção da próxima senha usa transação com **`SELECT id FROM senhas ... ORDER BY id ASC LIMIT 1 FOR UPDATE SKIP LOCKED`** no MySQL 8.0. Quando dois atendentes clicam em "Chamar próxima senha" simultaneamente, o segundo transacionador ignora a linha já travada pelo primeiro e recebe imediatamente a próxima senha elegível, sem *deadlock* e sem entregar a mesma senha a dois guichês. |
| **RNF09** | Consistência nas transições de estado | Cada mudança de estado (`recall`, `start`, `finish`, `noShow`) executa `SELECT * FROM senhas WHERE id = ? FOR UPDATE`, valida se `atendente_id` pertence ao operador autenticado e verifica se o estado atual permite a transição antes de gravar a atualização e o evento de auditoria na mesma transação. |
| **RNF10** | Compatibilidade transacional em ambiente local (SQLite) | Quando executado com `DB_CLIENT=sqlite` para desenvolvimento sem servidor externo, o `sqliteAdapter.js` inicia transações com `BEGIN IMMEDIATE`, garantindo exclusão mútua de escrita no arquivo local. |

---

## 3. Disponibilidade e Recuperação de Desastres

A especificação solicita estratégias claras para o comportamento do frontend e do painel caso o backend ou o banco de dados falhem.

| ID | Requisito | Estratégia Adotada |
|---|---|---|
| **RNF11** | *Timeouts* determinísticos no cliente HTTP | Todas as requisições em `httpClient.js` possuem `AbortController` com limite máximo de **8 segundos**, evitando que telas fiquem travadas indefinidamente em estado de carregamento caso a rede ou o servidor parem de responder. |
| **RNF12** | Degradação graciosa no Painel de Chamadas (`/painel`) | Se a comunicação falhar quando já existe uma chamada exibida na TV, o painel **preserva a última chamada válida e o histórico na tela** e só exibe alerta discreto de instabilidade após **3 falhas consecutivas** (`OFFLINE_AFTER_FAILURES = 3`), retomando automaticamente assim que o backend volta a responder, sem necessidade de recarregar a página. |
| **RNF13** | Comportamento seguro do Totem sob falha (`/totem`) | Caso `GET /api/status` ou `POST /api/tickets` indique indisponibilidade (`HTTP 500` ou erro de rede), o totem desabilita ou informa imediatamente o cliente com mensagem clara de indisponibilidade temporária e botão "Tentar novamente", evitando que o cliente acredite ter emitido uma senha não persistida. |
| **RNF14** | Monitoramento de saúde (*Healthcheck*) e Pool de Conexões | A rota `GET /api/health` executa consulta ativa ao banco (`SELECT 1 + 1`) retornando `200 OK` ou `500` em caso de queda do SGBD. O `mysql2.createPool` gerencia até 10 conexões reutilizáveis com reconexão automática após reinício do MySQL. |

---

## 4. Auditoria e Rastreabilidade

| ID | Requisito | Implementação no Sistema |
|---|---|---|
| **RNF15** | Registro completo de marcos temporais na senha | A tabela `senhas` armazena com precisão de milissegundos (`DATETIME(3)`) todos os marcos exigidos: `emitida_em`, `primeira_chamada_em`, `segunda_chamada_em`, `inicio_atendimento_em` e `finalizada_em`, além de `atendente_id`, `guiche_id` e `chamadas_count`. |
| **RNF16** | Trilha de eventos imutável (`auditoria_chamadas`) | Cada ação gera uma linha em `auditoria_chamadas` (`EMISSAO`, `CHAMADA`, `CHAMADA_NOVAMENTE`, `INICIO_ATENDIMENTO`, `FINALIZACAO`, `NAO_COMPARECEU`, `DESCARTADA`) com `ocorrido_em`, permitindo reconstituir toda a cronologia operacional e alimentar tanto o painel quanto o relatório de auditoria. |

---

## 5. Desempenho e Escalabilidade Operacional

| ID | Requisito | Implementação no Sistema |
|---|---|---|
| **RNF17** | *Polling* controlado sem empilhamento de requisições | O painel consulta `/api/calls` a cada **2 segundos** (`CALLS_POLL_MS = 2000`), aguardando o término da requisição anterior antes de agendar a próxima, impedindo efeito cascata sob latência elevada. |
| **RNF18** | Indexação voltada aos padrões de leitura | O esquema MySQL 8.0 define índices compostos específicos para as consultas de maior frequência: `idx_senhas_fila (data_referencia, estado, tipo_codigo, id)` para busca `O(log n)` da próxima senha, `idx_senhas_atendente_ativa (atendente_id, estado)` para estado do guichê e `idx_auditoria_painel (evento, ocorrido_em DESC, id DESC)` para o painel de TV. |
