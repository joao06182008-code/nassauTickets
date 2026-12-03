# Máquina de Estados e Diagrama de Atividades

Este documento apresenta os dois modelos comportamentais centrais exigidos na especificação do projeto: a **Máquina de Estados da Senha** e o **Algoritmo de Priorização de Chamadas**.

---

## 1. Máquina de Estados da Senha

Contempla todos os estados exigidos (`EMITIDA`, `AGUARDANDO`, `CHAMADA`, `CHAMADA_NOVAMENTE`, `EM_ATENDIMENTO`, `ATENDIDA`, `NAO_COMPARECEU`) acrescidos do estado terminal operacional `DESCARTADA` para o encerramento de expediente.

```mermaid
stateDiagram-v2
    direction TB

    [*] --> EMITIDA : Totem solicita emissão (7h–17h)
    EMITIDA --> AGUARDANDO : Sequencial YYMMDD-PPSQ gravado na fila

    AGUARDANDO --> CHAMADA : AA aciona "Chamar próxima senha" (1ª chamada)
    AGUARDANDO --> DESCARTADA : Fim do expediente / limpeza de dia anterior

    CHAMADA --> EM_ATENDIMENTO : Cliente comparece -> AA clica "Iniciar atendimento"
    CHAMADA --> CHAMADA_NOVAMENTE : Cliente ausente -> AA clica "Chamar novamente" (2ª chamada)

    CHAMADA_NOVAMENTE --> EM_ATENDIMENTO : Cliente comparece na "Última chamada"
    CHAMADA_NOVAMENTE --> NAO_COMPARECEU : Ausente após 2 chamadas -> AA clica "Não compareceu"

    EM_ATENDIMENTO --> ATENDIDA : Procedimento concluído -> AA clica "Finalizar atendimento"

    ATENDIDA --> [*]
    NAO_COMPARECEU --> [*]
    DESCARTADA --> [*]
```

### Tabela de Transições e Eventos de Auditoria

| Estado Atual | Ação / Gatilho | Próximo Estado | Evento em `auditoria_chamadas` | Timestamp Atualizado em `senhas` |
|---|---|---|---|---|
| *(novo)* → `EMITIDA` | `POST /api/tickets` | `AGUARDANDO` | `EMISSAO` | `emitida_em` |
| `AGUARDANDO` | `POST /api/desk/call-next` | `CHAMADA` | `CHAMADA` | `primeira_chamada_em` |
| `CHAMADA` | `POST /api/desk/tickets/:id/recall` | `CHAMADA_NOVAMENTE` | `CHAMADA_NOVAMENTE` | `segunda_chamada_em` |
| `CHAMADA` ou `CHAMADA_NOVAMENTE` | `POST /api/desk/tickets/:id/start` | `EM_ATENDIMENTO` | `INICIO_ATENDIMENTO` | `inicio_atendimento_em` |
| `EM_ATENDIMENTO` | `POST /api/desk/tickets/:id/finish` | `ATENDIDA` | `FINALIZACAO` | `finalizada_em` |
| `CHAMADA_NOVAMENTE` | `POST /api/desk/tickets/:id/no-show` | `NAO_COMPARECEU` | `NAO_COMPARECEU` | `finalizada_em` |
| `EMITIDA` ou `AGUARDANDO` | `POST /api/admin/discard-pending` | `DESCARTADA` | `DESCARTADA` | `finalizada_em` |

---

## 2. Diagrama de Atividades — Algoritmo de Priorização `[SP] -> [SE|SG]`

Ilustra a lógica executada por `callNextTicket` em `backend/src/services/queueService.js` quando um atendente solicita o próximo atendimento:

```mermaid
flowchart TD
    Start(["AA clica em 'Chamar próxima senha'"]) --> CheckActive{"AA já possui senha ativa?"}
    CheckActive -- "Sim" --> ErrActive["Retorna 409 ACTIVE_TICKET_EXISTS"]
    CheckActive -- "Não" --> CleanOld["Descarta pendentes de dias anteriores"]
    CleanOld --> LastType{"Última senha chamada hoje foi SP?"}

    LastType -- "Não (ou nenhuma hoje)" --> TrySP1{"Há SP aguardando?"}
    TrySP1 -- "Sim" --> PickSP1["Seleciona SP mais antiga (FIFO)"]
    TrySP1 -- "Não" --> TrySE1{"Há SE aguardando?"}
    TrySE1 -- "Sim" --> PickSE1["Seleciona SE mais antiga (FIFO)"]
    TrySE1 -- "Não" --> TrySG1{"Há SG aguardando?"}
    TrySG1 -- "Sim" --> PickSG1["Seleciona SG mais antiga (FIFO)"]
    TrySG1 -- "Não" --> Empty["Retorna 404 QUEUE_EMPTY"]

    LastType -- "Sim (última foi SP)" --> TrySE2{"Há SE aguardando?"}
    TrySE2 -- "Sim" --> PickSE2["Seleciona SE mais antiga (FIFO)"]
    TrySE2 -- "Não" --> TrySG2{"Há SG aguardando?"}
    TrySG2 -- "Sim" --> PickSG2["Seleciona SG mais antiga (FIFO)"]
    TrySG2 -- "Não" --> TrySP2{"Há SP aguardando?"}
    TrySP2 -- "Sim" --> PickSP2["Seleciona SP mais antiga (FIFO)"]
    TrySP2 -- "Não" --> Empty

    PickSP1 & PickSE1 & PickSG1 & PickSE2 & PickSG2 & PickSP2 --> Commit["Trava linha (SKIP LOCKED), muda para CHAMADA,<br/>vincula guichê/AA e grava auditoria"]
    Commit --> EndNode(["Devolve senha chamada ao guichê e painel"])
```
