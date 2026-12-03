# Casos de Uso (Diagrama e Especificação)

Este documento apresenta o modelo de Casos de Uso do **nassauTickets**, relacionando os atores previstos na especificação (**Agente Cliente — AC**, **Agente Atendente — AA**, **Gestor** e **Agente Sistema — AS**) às funcionalidades entregues.

---

## 1. Diagrama de Casos de Uso

> No relacionamento de generalização abaixo, o ator **Gestor** herda todos os casos de uso do **Agente Atendente (AA)** e adiciona as capacidades exclusivas de cadastro e descarte administrativo.

```mermaid
flowchart LR
    AC["👤 Agente Cliente (AC)<br/>(Anônimo)"]
    AA["🧑‍⚕️ Agente Atendente (AA)<br/>(Autenticado)"]
    GE["👔 Gestor<br/>(AA com perfil GESTOR)"]
    AS["⚙️ Agente Sistema (AS)<br/>(API + Banco)"]

    GE -.->|"generaliza (é um AA)"| AA

    subgraph Fronteira["Sistema nassauTickets · Laboratório de Análises Clínicas"]
        UC01(["UC01 · Emitir senha (SP, SE, SG)"])
        UC02(["UC02 · Acompanhar chamadas e áudio no painel"])
        UC03(["UC03 · Autenticar no sistema (Login)"])
        UC04(["UC04 · Chamar próxima senha por prioridade"])
        UC05(["UC05 · Rechamar senha (Última chamada)"])
        UC06(["UC06 · Iniciar e finalizar atendimento (SA)"])
        UC07(["UC07 · Registrar não comparecimento"])
        UC08(["UC08 · Consultar relatórios diário/mensal e auditoria"])
        UC09(["UC09 · Gerenciar usuários, guichês e tipos de senha"])
        UC10(["UC10 · Descartar senhas pendentes do expediente"])
    end

    AC --> UC01
    AC --> UC02

    AA --> UC03
    AA --> UC04
    AA --> UC05
    AA --> UC06
    AA --> UC07
    AA --> UC08

    GE --> UC09
    GE --> UC10

    UC01 --> AS
    UC02 --> AS
    UC04 --> AS
    UC05 --> AS
    UC06 --> AS
    UC07 --> AS
    UC08 --> AS
    UC09 --> AS
    UC10 --> AS
```

---

## 2. Especificação Detalhada dos Casos de Uso Principais

### UC01 — Emitir Senha no Totem
- **Ator Primário:** Agente Cliente (`AC`) · **Ator Secundário:** Agente Sistema (`AS`)
- **Pré-condições:** Totem conectado à API e horário corrente dentro do expediente (07h00 às 17h00).
- **Fluxo Principal:**
  1. O `AC` visualiza na tela do totem as opções `SP` (Prioritária), `SG` (Geral) e `SE` (Retirada de exames).
  2. O `AC` toca na categoria desejada.
  3. O `AS` valida o horário de expediente e o limite anti-repetição (*cooldown*), inicia transação, trava a sequência diária do tipo (`FOR UPDATE`), incrementa o contador e gera o código `YYMMDD-PPSQ`.
  4. O `AS` grava a senha com estado `AGUARDANDO`, registra o evento `EMISSAO` na auditoria e retorna os dados ao totem.
  5. O totem exibe o comprovante em destaque por 20 segundos (ou até o cliente tocar em "Concluir") e retorna à tela inicial.
- **Fluxos de Exceção:**
  - **E1 — Fora do expediente (`HTTP 403 / CLOSED`):** O totem bloqueia a emissão e informa o horário de funcionamento (7h às 17h).
  - **E2 — Emissões repetidas (`HTTP 429 / RATE_LIMITED`):** O totem exibe contagem regressiva de espera antes de liberar novo toque.
  - **E3 — Falha de comunicação (`UNAVAILABLE`):** O totem exibe alerta de serviço temporariamente indisponível com opção de nova tentativa.
- **Pós-condição:** Senha numerada e posicionada na fila do dia para chamada.

---

### UC02 — Acompanhar Chamadas e Áudio no Painel
- **Ator Primário:** Agente Cliente (`AC`) · **Ator Secundário:** Agente Sistema (`AS`)
- **Pré-condições:** Painel aberto na TV da recepção (`/painel`).
- **Fluxo Principal:**
  1. A cada 2 segundos, o painel consulta `GET /api/calls?limit=5`.
  2. O `AS` retorna a chamada mais recente do dia (`current`) e as 5 chamadas imediatamente anteriores (`history`), sem exibir a próxima senha da fila.
  3. Ao detectar um novo identificador de chamada (`id + calledAt`), o painel destaca visualmente a senha e o guichê, toca um aviso sonoro e pronuncia em português o tipo, o código e o guichê.
- **Fluxos Alternativos / Exceção:**
  - **A1 — Rechamada (`CHAMADA_NOVAMENTE`):** O painel exibe o selo `"Última chamada"` e prefixa o anúncio de voz com *"Última chamada!"*.
  - **E1 — Queda temporária do backend:** Após 3 falhas seguidas de rede, o painel mantém a última chamada visível na tela acompanhada de um aviso de reconexão automática.

---

### UC04 — Chamar Próxima Senha por Prioridade
- **Ator Primário:** Agente Atendente (`AA`) · **Ator Secundário:** Agente Sistema (`AS`)
- **Pré-condições:** `AA` autenticado em `/guiche`, com guichê ativo selecionado e sem outra senha em andamento.
- **Fluxo Principal:**
  1. O `AA` aciona "Chamar próxima senha".
  2. O `AS` abre transação, descarta eventuais pendências de dias anteriores, verifica o último tipo chamado no dia e define a ordem de prioridade (`[SP, SE, SG]` se a anterior não foi `SP`, ou `[SE, SG, SP]` se a anterior foi `SP`).
  3. O `AS` busca a senha mais antiga (`ORDER BY id ASC`) usando `FOR UPDATE SKIP LOCKED` para evitar colisão com outro guichê simultâneo.
  4. O `AS` atualiza a senha para `CHAMADA` (`chamadas_count = 1`), vincula `atendente_id` e `guiche_id`, grava `primeira_chamada_em` e insere `CHAMADA` em `auditoria_chamadas`.
  5. A tela do guichê passa a exibir a senha chamada e habilita os botões "Iniciar atendimento" e "Chamar novamente".
- **Fluxos de Exceção:**
  - **E1 — Fila vazia (`HTTP 404 / QUEUE_EMPTY`):** Sistema informa que não há senhas aguardando.
  - **E2 — Senha ativa pendente (`HTTP 409 / ACTIVE_TICKET_EXISTS`):** Sistema exige concluir a senha atual antes de chamar outra.

---

### UC05, UC06 e UC07 — Operar Senha Chamada (Rechamar, Atender ou Registrar Ausência)
- **Ator Primário:** Agente Atendente (`AA`)
- **Pré-condições:** `AA` possui uma senha vinculada em estado `CHAMADA`, `CHAMADA_NOVAMENTE` ou `EM_ATENDIMENTO`.
- **Fluxo Principal (Comparecimento):**
  1. O cliente dirige-se ao guichê; o `AA` clica em **"Iniciar atendimento"**.
  2. O `AS` muda o estado para `EM_ATENDIMENTO`, registra `inicio_atendimento_em` e audita `INICIO_ATENDIMENTO`.
  3. Ao término do serviço laboratorial, o `AA` clica em **"Finalizar atendimento"**.
  4. O `AS` muda o estado para `ATENDIDA`, registra `finalizada_em`, audita `FINALIZACAO` e libera o guichê.
- **Fluxo Alternativo (Ausência e Abandono):**
  1. Cliente não aparece na 1ª chamada: `AA` clica em **"Chamar novamente"** → estado muda para `CHAMADA_NOVAMENTE` (`segunda_chamada_em`, auditoria `CHAMADA_NOVAMENTE`).
  2. Cliente comparece na 2ª chamada: segue para o passo 1 do Fluxo Principal.
  3. Cliente não comparece após a 2ª chamada: `AA` clica em **"Não compareceu"** → estado muda para `NAO_COMPARECEU` (`finalizada_em`, auditoria `NAO_COMPARECEU`) sem execução do SA, liberando o guichê.

---

### UC08 — Consultar Relatórios Diário/Mensal e Auditoria
- **Ator Primário:** `AA` ou `GESTOR`
- **Pré-condições:** Usuário autenticado em `/relatorios`.
- **Fluxo Principal:**
  1. O usuário escolhe a visão **Diário** (data específica) ou **Mensal** (ano/mês).
  2. O `AS` calcula totais emitidos e atendidos (geral e por prioridade `SP`, `SE`, `SG`), não comparecimentos, descartes, TME, TMA, distribuição horária/diária, produtividade por atendente, listagem detalhada (deixando campos de atendimento em branco para não atendidas) e eventos de auditoria.
  3. Opcionalmente, o usuário filtra a tabela detalhada por tipo/estado, imprime o relatório ou exporta os dados em `.csv`.

---

### UC09 e UC10 — Gerenciar Cadastros e Encerrar Fila do Expediente
- **Ator Primário:** `GESTOR`
- **Pré-condições:** Usuário autenticado com `perfil = 'GESTOR'` em `/cadastros`.
- **Fluxo Principal:**
  1. O gestor mantém contas da equipe (criação, edição, redefinição de senha, ativação/desativação), guichês (número, descrição, status) e textos dos tipos de senha.
  2. Ao fim do expediente (17h), o gestor pode acionar "Descartar senhas pendentes", marcando senhas `EMITIDA`/`AGUARDANDO` como `DESCARTADA` com registro individual na auditoria.
- **Regras de Proteção:** Tentativas de acesso por `ATENDENTE` retornam `HTTP 403`; auto-desativação do próprio gestor, remoção do último gestor ativo ou desativação de guichê em atendimento ativo são bloqueadas.
