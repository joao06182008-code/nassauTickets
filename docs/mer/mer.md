# Modelo Entidade-Relacionamento (MER) e Dicionário de Dados

Este documento apresenta o **Modelo Entidade-Relacionamento (MER)**, as cardinalidades, as decisões de projeto físico e o dicionário de dados do banco **MySQL 8.0** utilizado pelo sistema **nassauTickets**.

- **SGBD de referência:** MySQL 8.0 (`ENGINE=InnoDB`, `CHARACTER SET utf8mb4`, `COLLATE utf8mb4_unicode_ci`)
- **Ambiente local alternativo:** SQLite 3 (`node:sqlite`, com esquema equivalente em `backend/src/config/sqliteAdapter.js`)
- **Script DDL completo:** [`docs/mer/schema.sql`](./schema.sql) (espelhado em `backend/database/schema.sql`)

---

## 1. Diagrama Entidade-Relacionamento (DER)

```mermaid
erDiagram
    TIPOS_SENHA ||--o{ SEQUENCIAIS_DIARIOS : "controla sequencia diaria"
    TIPOS_SENHA ||--o{ SENHAS : "classifica"
    USUARIOS ||--o{ GUICHES : "opera atualmente (0..N)"
    USUARIOS ||--o{ SENHAS : "atende"
    USUARIOS ||--o{ AUDITORIA_CHAMADAS : "executa acao"
    GUICHES ||--o{ SENHAS : "local do atendimento"
    GUICHES ||--o{ AUDITORIA_CHAMADAS : "registra chamada no"
    SENHAS ||--o{ AUDITORIA_CHAMADAS : "gera eventos de"

    TIPOS_SENHA {
        CHAR_2 codigo PK "SP, SE ou SG"
        VARCHAR_60 nome "Nome exibido"
        VARCHAR_255 descricao "Orientacao ao cliente"
        TINYINT_UNSIGNED peso_prioridade "SP=3, SE=2, SG=1"
    }

    SEQUENCIAIS_DIARIOS {
        DATE data_referencia PK "Parte 1 da PK composta"
        CHAR_2 tipo_codigo PK_FK "Parte 2 da PK (ref. tipos_senha)"
        INT_UNSIGNED ultimo_numero "Ultimo SQ emitido no dia"
    }

    USUARIOS {
        INT_UNSIGNED id PK "Auto incremento"
        VARCHAR_120 nome "Nome completo do operador"
        VARCHAR_30 matricula UK "Matricula funcional unica"
        VARCHAR_160 email UK "E-mail corporativo unico"
        VARCHAR_255 senha_hash "Hash scrypt + sal"
        ENUM perfil "ATENDENTE ou GESTOR"
        TINYINT_1 ativo "1 = ativo, 0 = inativo"
        DATETIME_3 criado_em "Data/hora de cadastro"
    }

    GUICHES {
        INT_UNSIGNED id PK "Auto incremento"
        TINYINT_UNSIGNED numero UK "Numero fisico (01..99)"
        VARCHAR_80 descricao "Ex.: Guiche 01"
        TINYINT_1 ativo "1 = ativo, 0 = inativo"
        INT_UNSIGNED atendente_atual_id FK "Ultimo AA vinculado (nullable)"
    }

    SENHAS {
        BIGINT_UNSIGNED id PK "Auto incremento"
        VARCHAR_16 codigo UK "Formato YYMMDD-PPSQ"
        CHAR_2 tipo_codigo FK "Ref. tipos_senha (SP/SE/SG)"
        DATE data_referencia "Dia do expediente"
        INT_UNSIGNED sequencial "Numero SQ do dia"
        ENUM estado "Maquina de estados"
        TINYINT_UNSIGNED chamadas_count "0, 1 ou 2 chamadas"
        INT_UNSIGNED guiche_id FK "Guiche responsavel (nullable)"
        INT_UNSIGNED atendente_id FK "AA responsavel (nullable)"
        DATETIME_3 emitida_em "Data/hora da emissao"
        DATETIME_3 primeira_chamada_em "Horario da 1a chamada"
        DATETIME_3 segunda_chamada_em "Horario da 2a chamada"
        DATETIME_3 inicio_atendimento_em "Inicio efetivo do SA"
        DATETIME_3 finalizada_em "Fim do SA, abandono ou descarte"
    }

    AUDITORIA_CHAMADAS {
        BIGINT_UNSIGNED id PK "Auto incremento"
        BIGINT_UNSIGNED senha_id FK "Ref. senhas (CASCADE)"
        INT_UNSIGNED atendente_id FK "Ref. usuarios (SET NULL)"
        INT_UNSIGNED guiche_id FK "Ref. guiches (SET NULL)"
        ENUM evento "Tipo do evento registrado"
        DATETIME_3 ocorrido_em "Timestamp exato (ms)"
    }
```

---

## 2. Relacionamentos e Cardinalidades

| Entidade Origem | Cardinalidade | Entidade Destino | Regra de Integridade / Negócio |
|---|---|---|---|
| `tipos_senha` | `1 : N` | `sequenciais_diarios` | Cada tipo (`SP`, `SE`, `SG`) possui no máximo um contador por `data_referencia`. |
| `tipos_senha` | `1 : N` | `senhas` | Toda senha pertence obrigatoriamente a um tipo válido (`NOT NULL`). |
| `usuarios` | `0..1 : N` | `guiches` | Um guichê referencia opcionalmente o último atendente que o operou (`ON DELETE SET NULL`). |
| `usuarios` | `0..1 : N` | `senhas` | Enquanto está na fila (`EMITIDA`/`AGUARDANDO`), a senha não possui atendente (`NULL`). Ao ser chamada, passa a referenciar o AA responsável (`ON DELETE SET NULL`). |
| `guiches` | `0..1 : N` | `senhas` | Enquanto aguarda na fila, `guiche_id` é `NULL`; na chamada, vincula-se ao guichê que realizou o atendimento (`ON DELETE SET NULL`). |
| `senhas` | `1 : N` | `auditoria_chamadas` | Uma senha gera múltiplos eventos ao longo de seu ciclo de vida (emissão, chamadas, início e desfecho), removidos em cascata apenas se a senha for excluída (`ON DELETE CASCADE`). |

---

## 3. Decisões de Modelagem Física

1. **Tabela dedicada `sequenciais_diarios` para controle de concorrência:**
   Em vez de calcular `MAX(sequencial) + 1` na tabela `senhas` (o que estaria sujeito a condição de corrida entre dois totens simultâneos quando a tabela ainda não tem linhas ou exigiria *gap locks* amplos), a chave composta `(data_referencia, tipo_codigo)` permite travar pontualmente uma única linha leve com `SELECT ultimo_numero ... FOR UPDATE`.
2. **Dupla representação temporal (`senhas` + `auditoria_chamadas`):**
   - A tabela `senhas` mantém colunas desnormalizadas de marcos temporais (`emitida_em`, `primeira_chamada_em`, `segunda_chamada_em`, `inicio_atendimento_em`, `finalizada_em`) com precisão de milissegundos (`DATETIME(3)`), tornando o cálculo de **TME** e **TMA** imediato nos relatórios diário e mensal sem múltiplos *self-joins*.
   - A tabela `auditoria_chamadas` funciona como *event log* append-only: alimenta em tempo real o Painel de Chamadas (`CHAMADA` e `CHAMADA_NOVAMENTE` em ordem cronológica exata, inclusive rechamadas da mesma senha) e provê trilha completa de auditoria.
3. **Exclusão lógica (`ativo`) e preservação histórica:**
   Usuários e guichês possuem flag `ativo` (`TINYINT(1)`) para desativação administrativa sem perda de referências nos relatórios passados.

---

## 4. Dicionário de Dados

### 4.1. Tabela `tipos_senha`
Armazena as três categorias previstas na especificação do laboratório.

| Coluna | Tipo (MySQL 8.0) | Nulo | Padrão | Restrições | Descrição |
|---|---|---|---|---|---|
| `codigo` | `CHAR(2)` | Não | — | `PK` | Sigla da categoria (`SP`, `SE`, `SG`). |
| `nome` | `VARCHAR(60)` | Não | — | — | Nome curto exibido no totem, painel e relatórios. |
| `descricao` | `VARCHAR(255)` | Não | — | — | Texto explicativo apresentado no botão do totem. |
| `peso_prioridade` | `TINYINT UNSIGNED` | Não | — | — | Ordem cadastral de prioridade (`3` = SP, `2` = SE, `1` = SG). |

### 4.2. Tabela `sequenciais_diarios`
Controla o último número sequencial (`SQ`) emitido por categoria em cada dia de expediente.

| Coluna | Tipo (MySQL 8.0) | Nulo | Padrão | Restrições | Descrição |
|---|---|---|---|---|---|
| `data_referencia` | `DATE` | Não | — | `PK` (composta) | Data local do expediente (`AAAA-MM-DD`). |
| `tipo_codigo` | `CHAR(2)` | Não | — | `PK`, `FK -> tipos_senha(codigo)` | Tipo de senha cuja sequência está sendo contada. |
| `ultimo_numero` | `INT UNSIGNED` | Não | `0` | — | Último sequencial emitido no dia para o tipo. |

### 4.3. Tabela `usuarios`
Armazena os colaboradores autenticados (Agentes Atendentes e Gestor). Clientes não são cadastrados (LGPD).

| Coluna | Tipo (MySQL 8.0) | Nulo | Padrão | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `INT UNSIGNED` | Não | `AUTO_INCREMENT` | `PK` | Identificador interno do usuário. |
| `nome` | `VARCHAR(120)` | Não | — | — | Nome completo do atendente ou gestor. |
| `matricula` | `VARCHAR(30)` | Não | — | `UNIQUE (uk_usuarios_matricula)` | Matrícula funcional aceita no login. |
| `email` | `VARCHAR(160)` | Não | — | `UNIQUE (uk_usuarios_email)` | E-mail institucional aceito no login. |
| `senha_hash` | `VARCHAR(255)` | Não | — | — | Credencial derivada com `scrypt` e sal aleatório. |
| `perfil` | `ENUM('ATENDENTE','GESTOR')` | Não | `'ATENDENTE'` | — | Papel de autorização no sistema. |
| `ativo` | `TINYINT(1)` | Não | `1` | — | Indica se o usuário pode autenticar (`1`) ou está inativo (`0`). |
| `criado_em` | `DATETIME(3)` | Não | `CURRENT_TIMESTAMP(3)` | — | Data e hora de criação do registro. |

### 4.4. Tabela `guiches`
Representa os postos físicos de atendimento da recepção do laboratório.

| Coluna | Tipo (MySQL 8.0) | Nulo | Padrão | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `INT UNSIGNED` | Não | `AUTO_INCREMENT` | `PK` | Identificador interno do guichê. |
| `numero` | `TINYINT UNSIGNED` | Não | — | `UNIQUE (uk_guiches_numero)` | Número físico anunciado no painel e áudio (`1` a `99`). |
| `descricao` | `VARCHAR(80)` | Não | — | — | Rótulo administrativo (ex.: `Guichê 01`). |
| `ativo` | `TINYINT(1)` | Não | `1` | — | Define se o guichê está disponível para seleção. |
| `atendente_atual_id` | `INT UNSIGNED` | Sim | `NULL` | `FK -> usuarios(id)` (`SET NULL`) | Último atendente que operou o guichê. |

### 4.5. Tabela `senhas`
Entidade central que representa cada ticket emitido e seu estado atual na máquina de estados.

| Coluna | Tipo (MySQL 8.0) | Nulo | Padrão | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | Não | `AUTO_INCREMENT` | `PK` | Identificador sequencial global (define FIFO intra-tipo). |
| `codigo` | `VARCHAR(16)` | Não | — | `UNIQUE (uk_senhas_codigo)` | Numeração pública no padrão `YYMMDD-PPSQ`. |
| `tipo_codigo` | `CHAR(2)` | Não | — | `FK -> tipos_senha(codigo)` | Categoria da senha (`SP`, `SE`, `SG`). |
| `data_referencia` | `DATE` | Não | — | Indexada | Data do expediente em que foi emitida. |
| `sequencial` | `INT UNSIGNED` | Não | — | — | Valor numérico `SQ` do dia. |
| `estado` | `ENUM(...)` | Não | `'EMITIDA'` | Indexada | `EMITIDA`, `AGUARDANDO`, `CHAMADA`, `CHAMADA_NOVAMENTE`, `EM_ATENDIMENTO`, `ATENDIDA`, `NAO_COMPARECEU`, `DESCARTADA`. |
| `chamadas_count` | `TINYINT UNSIGNED` | Não | `0` | — | Quantidade de vezes que a senha foi chamada (`0`, `1` ou `2`). |
| `guiche_id` | `INT UNSIGNED` | Sim | `NULL` | `FK -> guiches(id)` (`SET NULL`) | Guichê responsável pelo atendimento (em branco se não chamada). |
| `atendente_id` | `INT UNSIGNED` | Sim | `NULL` | `FK -> usuarios(id)` (`SET NULL`) | Atendente responsável pelo chamado/atendimento. |
| `emitida_em` | `DATETIME(3)` | Não | `CURRENT_TIMESTAMP(3)` | — | Data e hora exatas da emissão no totem. |
| `primeira_chamada_em` | `DATETIME(3)` | Sim | `NULL` | — | Horário da 1ª chamada pelo atendente. |
| `segunda_chamada_em` | `DATETIME(3)` | Sim | `NULL` | — | Horário da rechamada ("Última chamada"), se houver. |
| `inicio_atendimento_em` | `DATETIME(3)` | Sim | `NULL` | — | Horário em que o cliente iniciou o atendimento no guichê. |
| `finalizada_em` | `DATETIME(3)` | Sim | `NULL` | — | Horário de conclusão (`ATENDIDA`), abandono ou descarte. |

### 4.6. Tabela `auditoria_chamadas`
Histórico cronológico imutável de todos os eventos ocorridos sobre cada senha.

| Coluna | Tipo (MySQL 8.0) | Nulo | Padrão | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | Não | `AUTO_INCREMENT` | `PK` | Identificador sequencial do evento. |
| `senha_id` | `BIGINT UNSIGNED` | Não | — | `FK -> senhas(id)` (`CASCADE`) | Senha à qual o evento se refere. |
| `atendente_id` | `INT UNSIGNED` | Sim | `NULL` | `FK -> usuarios(id)` (`SET NULL`) | Operador que disparou a ação (`NULL` na emissão pelo totem). |
| `guiche_id` | `INT UNSIGNED` | Sim | `NULL` | `FK -> guiches(id)` (`SET NULL`) | Guichê associado ao evento (`NULL` na emissão/descarte em lote). |
| `evento` | `ENUM(...)` | Não | — | Indexada | `EMISSAO`, `CHAMADA`, `CHAMADA_NOVAMENTE`, `INICIO_ATENDIMENTO`, `FINALIZACAO`, `NAO_COMPARECEU`, `DESCARTADA`. |
| `ocorrido_em` | `DATETIME(3)` | Não | `CURRENT_TIMESTAMP(3)` | Indexada | Instante exato da ocorrência. |

---

## 5. Índices de Desempenho

| Tabela | Nome do Índice | Colunas | Finalidade |
|---|---|---|---|
| `senhas` | `idx_senhas_fila` | `(data_referencia, estado, tipo_codigo, id)` | Seleção instantânea da próxima senha elegível por tipo e ordem de chegada com `FOR UPDATE SKIP LOCKED`. |
| `senhas` | `idx_senhas_atendente_ativa` | `(atendente_id, estado)` | Consulta rápida da senha atualmente em operação no guichê do atendente (`GET /api/desk/state`). |
| `auditoria_chamadas` | `idx_auditoria_painel` | `(evento, ocorrido_em DESC, id DESC)` | Leitura eficiente da chamada atual e das últimas 5 chamadas pelo painel (`GET /api/calls`). |
| `auditoria_chamadas` | `idx_auditoria_senha` | `(senha_id)` | Junção rápida entre senhas e eventos nos relatórios de auditoria. |
