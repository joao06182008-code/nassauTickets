# Diagramas de Sequência UML

Este documento detalha as interações cronológicas entre componentes nos três fluxos críticos do **nassauTickets**: emissão anônima com bloqueio de sequência, chamada concorrente entre dois guichês com atualização no painel e ciclo de atendimento/abandono.

---

## 1. Emissão de Senha no Totem (Controle Transacional Diário)

```mermaid
sequenceDiagram
    autonumber
    actor AC as Agente Cliente (AC)
    participant Totem as TotemPage (React)
    participant API as POST /api/tickets (Express)
    participant DB as MySQL 8.0 (InnoDB)

    AC->>Totem: Toca no tipo de senha (ex.: SP)
    Totem->>API: POST /api/tickets { type: "SP" } + X-Totem-Client

    alt Fora do expediente (antes das 7h ou >= 17h)
        API-->>Totem: 403 Forbidden { code: "CLOSED" }
        Totem-->>AC: Exibe tela "Fora do expediente (7h às 17h)"
    else Emissão repetida antes do cooldown (8s)
        API-->>Totem: 429 Too Many Requests { retryAfter }
        Totem-->>AC: Exibe aviso de aguardo
    else Dentro do expediente
        API->>DB: BEGIN TRANSACTION
        API->>DB: SELECT ultimo_numero FROM sequenciais_diarios WHERE data_referencia=? AND tipo_codigo='SP' FOR UPDATE
        DB-->>API: ultimo_numero (ex.: 4)
        API->>DB: UPDATE sequenciais_diarios SET ultimo_numero = 5
        API->>DB: INSERT INTO senhas (codigo='261202-SP005', estado='AGUARDANDO')
        API->>DB: INSERT INTO auditoria_chamadas (senha_id, evento='EMISSAO')
        API->>DB: COMMIT
        API-->>Totem: 201 Created { number: "261202-SP005", type: "SP", issuedAt }
        Totem-->>AC: Exibe comprovante por 20s com contagem regressiva
    end
```

---

## 2. Chamada Concorrente por Dois Atendentes e Anúncio no Painel

Demonstra como `SELECT ... FOR UPDATE SKIP LOCKED` impede que dois atendentes que clicam ao mesmo tempo recebam a mesma senha, e como o painel anuncia a chamada.

```mermaid
sequenceDiagram
    autonumber
    actor AA1 as Atendente 1 (Guichê 01)
    actor AA2 as Atendente 2 (Guichê 02)
    participant API as QueueService (Express)
    participant DB as MySQL 8.0 (InnoDB)
    participant Painel as PainelPage (TV + Áudio)

    par Clique simultâneo nos dois guichês
        AA1->>API: POST /api/desk/call-next { deskId: 1 }
        API->>DB: BEGIN (Tx1) + SELECT id FROM senhas WHERE estado='AGUARDANDO' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
        DB-->>API: Retorna Senha #10 (261202-SP001) e trava linha #10
    and
        AA2->>API: POST /api/desk/call-next { deskId: 2 }
        API->>DB: BEGIN (Tx2) + SELECT ... FOR UPDATE SKIP LOCKED
        Note over DB: Pula a linha #10 travada por Tx1 sem bloquear!
        DB-->>API: Retorna Senha #11 (261202-SE001) e trava linha #11
    end

    API->>DB: UPDATE senhas (#10 -> CHAMADA, guiche=1) + INSERT auditoria_chamadas + COMMIT (Tx1)
    API-->>AA1: 200 OK { ticket: "261202-SP001", desk: 1 }

    API->>DB: UPDATE senhas (#11 -> CHAMADA, guiche=2) + INSERT auditoria_chamadas + COMMIT (Tx2)
    API-->>AA2: 200 OK { ticket: "261202-SE001", desk: 2 }

    loop Polling a cada 2 segundos
        Painel->>API: GET /api/calls?limit=5
        API->>DB: SELECT últimas chamadas do dia em auditoria_chamadas
        DB-->>API: current + history (5 anteriores)
        API-->>Painel: 200 OK { current: "261202-SE001", history: ["261202-SP001", ...] }
        Painel->>Painel: Toca alerta sonoro + sintetiza voz em PT-BR
    end
```

---

## 3. Rechamada ("Última chamada"), Atendimento ou Abandono

```mermaid
sequenceDiagram
    autonumber
    actor AA as Agente Atendente (AA)
    participant Guiche as GuichePage (React)
    participant API as DeskController / QueueService
    participant DB as MySQL 8.0
    participant Painel as PainelPage (TV)

    Note over AA,Painel: Senha já se encontra no estado CHAMADA (1ª vez)

    alt Cliente comparece na 1ª chamada
        AA->>Guiche: Clica "Iniciar atendimento"
        Guiche->>API: POST /api/desk/tickets/:id/start
        API->>DB: UPDATE senhas SET estado='EM_ATENDIMENTO', inicio_atendimento_em=NOW(3) + Auditoria
        API-->>Guiche: 200 OK (EM_ATENDIMENTO)
        AA->>Guiche: Clica "Finalizar atendimento"
        Guiche->>API: POST /api/desk/tickets/:id/finish
        API->>DB: UPDATE senhas SET estado='ATENDIDA', finalizada_em=NOW(3) + Auditoria
        API-->>Guiche: 200 OK (Guichê livre)
    else Cliente não aparece na 1ª chamada
        AA->>Guiche: Clica "Chamar novamente"
        Guiche->>API: POST /api/desk/tickets/:id/recall
        API->>DB: UPDATE senhas SET estado='CHAMADA_NOVAMENTE', chamadas_count=2, segunda_chamada_em=NOW(3) + Auditoria
        API-->>Guiche: 200 OK (CHAMADA_NOVAMENTE)
        Painel->>API: GET /api/calls?limit=5
        API-->>Painel: current com isRecall = true
        Painel->>Painel: Exibe selo "Última chamada" + fala "Última chamada! Senha..."

        alt Cliente comparece após 2ª chamada
            AA->>Guiche: Clica "Iniciar atendimento" -> "Finalizar atendimento"
            Guiche->>API: start -> finish (ATENDIDA)
        else Cliente ausente após 2ª chamada (abandono ~5%)
            AA->>Guiche: Clica "Não compareceu"
            Guiche->>API: POST /api/desk/tickets/:id/no-show
            API->>DB: UPDATE senhas SET estado='NAO_COMPARECEU', finalizada_em=NOW(3) + Auditoria
            API-->>Guiche: 200 OK (Senha encerrada sem SA, guichê livre)
        end
    end
```
