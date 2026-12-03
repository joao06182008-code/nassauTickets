# Regras de Negócio (RN)

Este documento consolida todas as regras de negócio extraídas da especificação do cliente (*Sistema para controle de atendimento*) e do enunciado da atividade, indicando como cada regra é garantida no **nassauTickets**.

---

## 1. Classificação de Senhas e Tempos de Referência

### RN01 — Categorias de Senha
O laboratório opera exclusivamente com três categorias de senha:

| Código (`PP`) | Nome | Característica Operacional | Peso cadastral |
|---|---|---|---|
| `SP` | Senha Prioritária | Maior prioridade legal e assistencial (idosos, gestantes, lactantes, PcD e demais casos previstos em lei). | `3` |
| `SE` | Retirada de Exames | Prioridade operacional especial: atendimento rápido de entrega de laudos, chamada logo após uma `SP` quando disponível. | `2` |
| `SG` | Senha Geral | Menor prioridade: coleta e atendimento laboratorial geral, chamada após `SP` e `SE` no ciclo de alternância. | `1` |

### RN02 — Tempo Médio (TM) Esperado e Variação Real
Na especificação de negócio do laboratório, os Serviços de Atendimento (SA) apresentam os seguintes parâmetros históricos de retenção no guichê:
- **SP (Prioritária):** TM de referência de **15 minutos**, podendo variar aleatoriamente ± 5 minutos (faixa de 10 a 20 min).
- **SE (Retirada de Exames):** TM geralmente **inferior a 2 minutos** (cerca de 1 minuto em 95% dos atendimentos e até 5 minutos em 5% dos atendimentos).
- **SG (Geral):** TM de referência de **5 minutos**, podendo variar em igual proporção ± 3 minutos (faixa de 2 a 8 min).
- **Apuração real no sistema:** como a duração real oscila a cada atendimento humano, o sistema cronometra individualmente `inicio_atendimento_em` e `finalizada_em` de cada senha `ATENDIDA` e calcula o TMA observado nos relatórios diário e mensal.

---

## 2. Numeração e Sequenciamento Diário

### RN03 — Formato `YYMMDD-PPSQ`
Toda senha emitida recebe um identificador único gerado exclusivamente pelo Agente Sistema (servidor) no padrão:

```text
YYMMDD-PPSQ
```

- `YY`: últimos 2 dígitos do ano de emissão (ex.: `26` para 2026);
- `MM`: mês da emissão com 2 dígitos (`01` a `12`);
- `DD`: dia do mês com 2 dígitos (`01` a `31`);
- `PP`: sigla do tipo de senha (`SP`, `SG` ou `SE`);
- `SQ`: sequencial numérico de **3 dígitos** com zeros à esquerda (`001` a `999`), independente para cada tipo `PP` e **reiniciado a cada novo dia** (`data_referencia` no fuso `America/Sao_Paulo`).

Exemplo: `261202-SE004` representa a 4ª senha de retirada de exames emitida em 02/12/2026.

---

## 3. Priorização, Fila e Guichês

### RN04 — Alternância de Prioridades `[SP] -> [SE|SG] -> [SP] -> [SE|SG]`
A cada nova chamada de atendimento, o sistema alterna entre a fila prioritária e as demais filas para evitar inanição (*starvation*) de `SE` e `SG`, respeitando a prioridade operacional de `SE` sobre `SG`:

1. **Se o último tipo chamado no dia não foi `SP` (ou se é a 1ª chamada do dia):** a ordem de busca é `SP` → `SE` → `SG`.
2. **Se o último tipo chamado no dia foi `SP`:** a ordem de busca passa a ser `SE` → `SG` → `SP`.
3. Dentro de um mesmo tipo `PP`, prevalece estritamente a ordem de chegada (**FIFO** — menor `id` / `emitida_em`).

### RN05 — Tratamento de Filas Vazias
Caso a fila preferencial da vez esteja vazia no instante da chamada, o Agente Sistema avança automaticamente para a próxima categoria prevista na lista de busca da **RN04**, sem bloquear o atendente enquanto existir qualquer senha aguardando no dia.

### RN06 — Universalidade dos Guichês
Não há guichês exclusivos por tipo de senha: **qualquer guichê ativo pode chamar e atender `SP`, `SE` ou `SG`**.

### RN07 — Unicidade de Atendimento por Atendente
Um atendente (`AA`) não pode chamar uma nova senha enquanto possuir outra senha ativa (`CHAMADA`, `CHAMADA_NOVAMENTE` ou `EM_ATENDIMENTO`). É obrigatório concluir (`ATENDIDA`) ou encerrar por ausência (`NAO_COMPARECEU`) a senha corrente antes de puxar a próxima.

---

## 4. Ciclo de Vida, Chamadas, Abandono e Expediente

### RN08 — Transições da Máquina de Estados
Toda senha percorre estados controlados pelo servidor:
1. Nasce como `EMITIDA` e ingressa imediatamente na fila como `AGUARDANDO` na transação de emissão.
2. Na 1ª chamada pelo guichê, passa a `CHAMADA` (`chamadas_count = 1`).
3. De `CHAMADA`, o atendente pode **Iniciar atendimento** (`EM_ATENDIMENTO`) caso o cliente compareça, ou acionar **Chamar Novamente** (`CHAMADA_NOVAMENTE`, `chamadas_count = 2`).
4. Em `CHAMADA_NOVAMENTE`, o painel anuncia **"Última chamada"**. Se o cliente comparecer, avança para `EM_ATENDIMENTO`; se não comparecer após essa 2ª chamada, o atendente registra **Não compareceu** (`NAO_COMPARECEU`).
5. De `EM_ATENDIMENTO`, a única transição válida é **Finalizar atendimento** (`ATENDIDA`).

### RN09 — Abandono pelo Cliente (Histórico de ~5%)
Após **duas chamadas** sem comparecimento do cliente ao guichê, a senha é considerada abandonada (`NAO_COMPARECEU`), encerrada sem execução do Serviço de Atendimento (SA), e o guichê fica livre para a próxima senha da fila. Dados históricos do laboratório apontam que cerca de **5% das senhas emitidas** não são atendidas por desistência ou ausência do cliente — indicador acompanhado pela métrica `noShowRate` nos relatórios.

### RN10 — Horário de Expediente (7h às 17h) e Descarte
- O expediente para emissão e início de novos chamados ocorre das **07h00 às 17h00** (horário de Brasília, `America/Sao_Paulo`).
- Os atendimentos já iniciados antes do encerramento **devem ser concluídos normalmente** pelo atendente até o estado `ATENDIDA`.
- As senhas que permanecerem na fila (`EMITIDA` ou `AGUARDANDO`) ao término do expediente são descartadas (`DESCARTADA`) — seja pelo comando administrativo de encerramento de expediente do gestor ou automaticamente na abertura do expediente seguinte.

---

## 5. Painel, Segurança de Perfil e Relatórios

### RN11 — Regra de Exibição do Painel de Chamadas
O painel público exibe a chamada atual e as **5 últimas senhas chamadas**, sendo **proibido exibir a "próxima senha"**, visto que entre o término de um atendimento e o próximo clique do atendente pode ser emitida uma senha de maior prioridade que altera a ordem da fila.

### RN12 — Anonimato do Cliente e Perfil de Gestor
- O Agente Cliente (`AC`) opera o totem e visualiza o painel **sem login e sem coleta de dados pessoais**.
- Apenas colaboradores autenticados operam guichês e relatórios, e **somente o perfil `GESTOR`** pode manter cadastros de usuários, guichês e tipos de senha.
- O sistema protege a integridade administrativa impedindo que o gestor desative a própria conta ou remova o último gestor ativo do laboratório.

### RN13 — Regras de Preenchimento dos Relatórios e Auditoria
- Nos relatórios **diário e mensal**, devem constar os totais gerais e por prioridade de senhas emitidas e atendidas, o TM (espera e atendimento), o relatório detalhado e o relatório de auditoria.
- No **relatório detalhado**, para senhas que não chegaram a ser atendidas (`AGUARDANDO`, `NAO_COMPARECEU`, `DESCARTADA`), os campos referentes à execução/tempo de atendimento permanecem em branco (`—` na interface / vazio no CSV).
- Toda ação de emissão, 1ª chamada, 2ª chamada, início, finalização, ausência ou descarte gera registro imutável na tabela `auditoria_chamadas` vinculado aos timestamps correspondentes na tabela `senhas`.
