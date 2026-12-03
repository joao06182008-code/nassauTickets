# Especificação de Requisitos Funcionais (RF)

Este documento descreve os requisitos funcionais do sistema **nassauTickets**, desenvolvido para o controle de atendimento por senhas de um **Laboratório de Análises Clínicas**, conforme o documento de visão do cliente (*Sistema para controle de atendimento*) e o roteiro oficial da atividade.

---

## 1. Agentes e Perfis do Sistema

O domínio do laboratório estrutura a operação em torno de três agentes e dois perfis autenticados:

| Sigla / Perfil | Nome | Autenticação | Papel no processo |
|---|---|---|---|
| **AC** | Agente Cliente | Anônimo (sem login) | Retira sua senha no totem escolhendo a modalidade desejada e acompanha a chamada visual e sonora no painel da recepção. |
| **AA** (`ATENDENTE`) | Agente Atendente | Login (matrícula ou e-mail + senha) | Opera um guichê de atendimento: chama a próxima senha respeitando a priorização automática, rechama quando necessário, inicia e encerra o Serviço de Atendimento (SA) ou registra não comparecimento. |
| **AA + Gestor** (`GESTOR`) | Atendente com perfil Gestor | Login (matrícula ou e-mail + senha) | Possui todas as permissões operacionais do atendente e, adicionalmente, gerencia cadastros (usuários, guichês, tipos de senha), encerramento de fila do expediente e relatórios gerenciais/auditoria. |
| **AS** | Agente Sistema | Servidor (API REST + SGBD) | Ente computacional composto pelo backend Express e pelo banco MySQL 8.0 (ou SQLite em desenvolvimento). Aplica regras de numeração, prioridade, concorrência, máquina de estados e auditoria. |

---

## 2. Catálogo de Requisitos Funcionais

### 2.1. Módulo Público — Totem do Cliente (`/totem`)

| ID | Requisito | Prioridade | Descrição e Critérios de Aceite |
|---|---|---|---|
| **RF01** | Emissão anônima de senha por tipo | Essencial | O totem deve permitir que o AC emita uma senha sem qualquer identificação pessoal, escolhendo entre **SP** (Prioritária), **SE** (Retirada de Exames) ou **SG** (Geral). |
| **RF02** | Geração de numeração padronizada `YYMMDD-PPSQ` | Essencial | O AS deve gerar no servidor o código único da senha no formato `YYMMDD-PPSQ`, com sequência de 3 dígitos por tipo (`PP`) reiniciada diariamente. |
| **RF03** | Exibição temporizada do comprovante em tela | Essencial | Após a emissão, o totem deve destacar o número gerado, tipo, data/hora de emissão e orientação para acompanhar o painel, retornando automaticamente à tela inicial após contagem regressiva (20s) ou toque em "Concluir". |
| **RF04** | Bloqueio de emissão fora do expediente | Essencial | Fora do horário de funcionamento (antes das 7h ou a partir das 17h), o AS deve recusar novas emissões (`HTTP 403 / CLOSED`) e o totem deve exibir tela informativa com o horário de atendimento. |
| **RF05** | Prevenção contra emissões repetidas acidentais | Importante | O totem e a API devem impor um intervalo mínimo de resfriamento (*cooldown* padrão de 8s por terminal/IP, `HTTP 429`) entre emissões consecutivas para evitar disparo em massa de senhas. |

### 2.2. Módulo Público — Painel de Chamadas (`/painel`)

| ID | Requisito | Prioridade | Descrição e Critérios de Aceite |
|---|---|---|---|
| **RF06** | Exibição da chamada atual e das últimas 5 senhas | Essencial | O painel deve apresentar a senha chamada mais recentemente em destaque (tipo, código e guichê) acompanhada do histórico das **5 últimas senhas chamadas** no dia. |
| **RF07** | Ocultação da próxima senha da fila | Essencial | O painel **não deve exibir** previsão da próxima senha a ser chamada, pois novas senhas de maior prioridade podem ingressar na fila antes do acionamento pelo atendente. |
| **RF08** | Anúncio sonoro e vocalizado da chamada | Essencial | A cada nova chamada detectada, o painel deve emitir sinal sonoro de atenção seguido da leitura em voz sintetizada em português informando tipo da senha, sigla/sequencial e número do guichê. |
| **RF09** | Destaque visual e sonoro de "Última chamada" | Essencial | Quando o atendente acionar "Chamar Novamente" (rechamada), o painel deve exibir o selo **"Última chamada"**, repetir o alerta sonoro e prefixar a locução com *"Última chamada!"*. |
| **RF10** | Controle de ativação/silenciamento de áudio | Importante | O painel deve oferecer botão acessível para desbloquear e alternar o áudio no navegador da TV, exibindo relógio em tempo real. |

### 2.3. Autenticação e Controle de Acesso (`/login`)

| ID | Requisito | Prioridade | Descrição e Critérios de Aceite |
|---|---|---|---|
| **RF11** | Autenticação de atendente e gestor | Essencial | O sistema deve autenticar colaboradores ativos por matrícula ou e-mail e senha (`POST /api/auth/login`), emitindo token JWT com validade configurável. |
| **RF12** | Segregação de permissões por perfil | Essencial | Usuários sem sessão válida devem ser redirecionados ao login. Rotas administrativas (`/api/admin/*` e `/cadastros`) devem ser restritas exclusivamente ao perfil `GESTOR` (`HTTP 403` para `ATENDENTE`). |
| **RF13** | Validação e encerramento de sessão | Importante | O sistema deve validar a sessão ativa (`GET /api/auth/me`) ao recarregar a aplicação e permitir logout imediato limpando credenciais locais. |

### 2.4. Operação do Guichê e Controle de Fila (`/guiche`)

| ID | Requisito | Prioridade | Descrição e Critérios de Aceite |
|---|---|---|---|
| **RF14** | Seleção de guichê de trabalho | Essencial | O atendente autenticado deve selecionar em qual guichê ativo está operando (qualquer guichê atende qualquer tipo de senha). A troca de guichê fica bloqueada enquanto houver senha ativa sob sua responsabilidade. |
| **RF15** | Visualização do resumo da fila em tempo real | Importante | A tela do guichê deve exibir a contagem atualizada de senhas aguardando por categoria (`SP`, `SE`, `SG` e total). |
| **RF16** | Chamada da próxima senha por prioridade | Essencial | Ao acionar "Chamar próxima senha", o AS deve selecionar atomicamente a próxima senha elegível obedecendo ao ciclo `[SP] -> [SE|SG] -> [SP] -> [SE|SG]`, vinculando-a ao atendente e ao guichê e mudando seu estado para `CHAMADA`. |
| **RF17** | Rechamada de senha (`Chamar novamente`) | Essencial | Para uma senha no estado `CHAMADA`, o atendente deve poder acionar uma única rechamada, alterando o estado para `CHAMADA_NOVAMENTE` e disparando novo evento no painel. |
| **RF18** | Início e finalização do atendimento | Essencial | Quando o cliente comparece (em `CHAMADA` ou `CHAMADA_NOVAMENTE`), o atendente deve acionar "Iniciar atendimento" (`EM_ATENDIMENTO`) e, ao concluir o procedimento, "Finalizar atendimento" (`ATENDIDA`), mesmo após as 17h para atendimentos já em curso. |
| **RF19** | Registro de abandono (`Não compareceu`) | Essencial | Caso o cliente não se apresente após a segunda chamada (`CHAMADA_NOVAMENTE`), o atendente deve registrar o não comparecimento, transicionando a senha para `NAO_COMPARECEU` sem executar o SA e liberando o guichê para a próxima prioridade. |

### 2.5. Cadastros do Gestor (`/cadastros`)

| ID | Requisito | Prioridade | Descrição e Critérios de Aceite |
|---|---|---|---|
| **RF20** | Gestão de usuários (atendentes e gestores) | Essencial | O gestor deve listar, cadastrar, editar (nome, matrícula, e-mail, perfil, redefinição opcional de senha) e ativar/desativar contas, impedindo auto-desativação e remoção do último gestor ativo. |
| **RF21** | Gestão de guichês e tipos de senha | Essencial | O gestor deve listar, criar, renomear e ativar/desativar guichês (bloqueando desativação de guichê em atendimento ativo), bem como editar rótulos e descrições dos tipos `SP`, `SE` e `SG`. |
| **RF22** | Descarte de senhas remanescentes do expediente | Importante | O sistema deve descartar automaticamente senhas pendentes de dias anteriores ao operar a fila e oferecer comando ao gestor para descartar em lote senhas `EMITIDA`/`AGUARDANDO` ao término do expediente (`DESCARTADA`), gravando auditoria. |

### 2.6. Relatórios e Auditoria (`/relatorios`)

| ID | Requisito | Prioridade | Descrição e Critérios de Aceite |
|---|---|---|---|
| **RF23** | Relatórios consolidados diário e mensal | Essencial | O sistema deve gerar relatórios filtráveis por dia (`AAAA-MM-DD`) ou por mês (`AAAA-MM`), exibindo quantitativo geral de senhas emitidas, quantitativo geral de atendidas, não comparecimentos, descartadas e totais emitidos/atendidos discriminados por prioridade (`SP`, `SE`, `SG`). |
| **RF24** | Cálculo e acompanhamento do Tempo Médio (TM) | Essencial | O relatório deve calcular o Tempo Médio de Atendimento (TMA, do início à finalização) e o Tempo Médio de Espera (TME, da emissão à 1ª chamada) geral, por tipo de senha, por faixa horária/dia e por atendente. |
| **RF25** | Relatório detalhado de senhas e exportação | Essencial | Deve listar cada senha do período com numeração, tipo, estado, emissão, chamadas, atendimento e guichê responsável (mantendo campos de atendimento em branco para senhas não atendidas), permitindo filtro por tipo/estado, impressão e exportação CSV. |
| **RF26** | Relatório de auditoria de chamadas e eventos | Essencial | Deve registrar e exibir a trilha de auditoria contendo atendente (`AA`), guichê, número/tipo da senha e os horários exatos de emissão, 1ª chamada, 2ª chamada (se houver), início do atendimento e finalização/desfecho. |

---

## 3. Matriz de Rastreabilidade (Requisitos × Implementação)

| Requisitos | Frontend (React 19) | Backend (Node.js + Express 5) | Persistência (MySQL 8.0) |
|---|---|---|---|
| **RF01 – RF05** | `src/pages/TotemPage.jsx`, `src/components/TicketTypeButton.jsx`, `src/components/TicketCard.jsx` | `POST /api/tickets`, `GET /api/status` (`ticketController.js`, `rateLimit.js`, `businessHours.js`) | `tipos_senha`, `sequenciais_diarios`, `senhas`, `auditoria_chamadas` |
| **RF06 – RF10** | `src/pages/PainelPage.jsx`, `src/components/CurrentCall.jsx`, `src/components/CallHistory.jsx`, `src/hooks/useAnnouncer.js` | `GET /api/calls` (`ticketController.js`) | `auditoria_chamadas`, `senhas`, `guiches` |
| **RF11 – RF13** | `src/pages/LoginPage.jsx`, `src/hooks/useAuth.js`, `src/components/RestrictedHeader.jsx` | `POST /api/auth/login`, `GET /api/auth/me` (`authController.js`, `middlewares/auth.js`) | `usuarios`, `guiches` |
| **RF14 – RF19** | `src/pages/GuichePage.jsx`, `src/services/httpDeskApi.js` | `/api/desk/*` (`deskController.js`, `services/queueService.js`) | `senhas`, `guiches`, `auditoria_chamadas` |
| **RF20 – RF22** | `src/pages/CadastrosPage.jsx`, `src/services/httpAdminApi.js` | `/api/admin/*` (`adminController.js`, `services/adminService.js`) | `usuarios`, `guiches`, `tipos_senha`, `senhas` |
| **RF23 – RF26** | `src/pages/RelatoriosPage.jsx`, `src/services/httpReportsApi.js` | `GET /api/reports/summary` (`reportController.js`, `services/reportService.js`) | `senhas`, `auditoria_chamadas`, `usuarios`, `guiches` |
