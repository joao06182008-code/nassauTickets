# nassauTickets

[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)

> Sistema de Controle de Atendimento para um Laboratório de Análises Clínicas: o cliente retira uma senha no totem, acompanha a chamada em um painel e é atendido em um guichê.

Projeto acadêmico desenvolvido em grupo e mantido neste repositório público.

## Índice

- [Sobre o projeto](#sobre-o-projeto)
- [Objetivo](#objetivo)
- [Funcionalidades e status](#funcionalidades-e-status)
- [Visão geral do sistema](#visão-geral-do-sistema)
- [Regras de negócio](#regras-de-negócio)
- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Pré-requisitos](#pré-requisitos)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Execução](#execução)
- [Modo de simulação (mock)](#modo-de-simulação-mock)
- [API do backend](#api-do-backend)
- [Requisitos não funcionais](#requisitos-não-funcionais)
- [Branches e fluxo de trabalho](#branches-e-fluxo-de-trabalho)
- [Roadmap](#roadmap)
- [Documentação](#documentação)
- [Membros](#membros)
- [Licença](#licença)

## Sobre o projeto

O nassauTickets organiza o atendimento de um laboratório de análises clínicas. Ele cuida da emissão, da fila, da chamada e do atendimento das senhas, seguindo as regras de prioridade definidas na especificação do projeto.

O sistema trabalha com três agentes:

| Agente | Sigla | Responsabilidade |
|---|---|---|
| Agente Sistema | AS | Executa as ações do sistema, fala com o banco de dados, emite as senhas, atualiza o painel e responde aos comandos dos demais agentes. |
| Agente Atendente | AA | Chama o próximo cliente e realiza o atendimento no guichê. |
| Agente Cliente | AC | Emite a senha no totem, de forma anônima, e aguarda a chamada no painel. |

## Objetivo

- Controlar a emissão, a fila, a chamada e o atendimento de senhas de um laboratório de análises clínicas.
- Aplicar as regras de prioridade e a numeração de senhas definidas na especificação.
- Oferecer ao cliente uma experiência simples, acessível e anônima.
- Praticar organização de projeto, versionamento com Git/GitHub, documentação e desenvolvimento Web com React integrado a uma API REST e a um banco de dados.

## Funcionalidades e status

| Funcionalidade | Frontend | Backend |
|---|---|---|
| Totem: emissão anônima de senha SP, SG e SE | Pronto (usa dados simulados) | Pronto: `POST /api/tickets` |
| Painel de chamadas: chamada atual em destaque e histórico das últimas chamadas | Pronto (usa dados simulados) | Planejado |
| Áudio da chamada em português (tipo, senha e guichê) | Pronto | Não se aplica |
| Indicação de "Última chamada" (rechamada) | Pronto no painel | Planejado |
| Tratamento de falhas e de fora do expediente | Pronto no totem e no painel | Parcial: `GET /api/health` |
| Login do atendente e perfil de gestor | Planejado | Planejado |
| Tela do guichê: chamar, iniciar, finalizar e chamar novamente | Planejado | Planejado |
| Fila com prioridade e controle de concorrência na chamada | Não se aplica | Planejado |
| Máquina de estados, abandono após duas chamadas e descarte ao fim do expediente | Não se aplica | Planejado |
| Cadastros (gestor) | Planejado | Planejado |
| Relatórios diário e mensal, tempo médio de atendimento e auditoria | Planejado | Planejado |

## Visão geral do sistema

```mermaid
flowchart LR
    AC["AC · Cliente"] -->|retira a senha| TOTEM["Totem<br/>/totem"]
    AC -->|acompanha a chamada| PAINEL["Painel de chamadas<br/>/painel"]
    AA["AA · Atendente"] -->|chama e atende| GUICHE["Guichê<br/>(planejado)"]

    subgraph FRONT["Frontend · React 19 + Vite"]
        TOTEM
        PAINEL
        GUICHE
    end

    FRONT -->|HTTP + JSON| API["API REST<br/>Node.js + Express"]
    API -->|SQL · mysql2| DB[("MySQL 8.0")]
```

A aplicação é dividida em três camadas:

- **Frontend (`frontend/`)**: aplicação React que reúne as telas. Cada aparelho abre a sua: o totem na recepção, o painel na TV e, futuramente, o guichê no computador do atendente.
- **Backend (`backend/`)**: API REST em Node.js com Express. Aplica as regras de negócio e é o único que acessa o banco de dados. O número da senha é sempre gerado no servidor.
- **Banco de dados**: MySQL 8.0, que guarda tipos de senha, sequências diárias e senhas.

Juntos, a API e o banco de dados fazem o papel do Agente Sistema (AS).

### Fluxo de uma senha

1. O cliente toca em um tipo de senha no totem.
2. O frontend envia o pedido à API, que abre uma transação, atualiza a sequência do dia daquele tipo e grava a senha.
3. A API devolve o código no padrão `YYMMDD-PPSQ` e o totem exibe o comprovante.
4. O painel consulta a API a cada 2 segundos e, quando há uma chamada nova, mostra a senha com o guichê e a anuncia por áudio.
5. O atendente chama, inicia e finaliza o atendimento no guichê (planejado).

## Regras de negócio

As regras abaixo vêm da especificação do projeto.

### Tipos de senha

| Código | Tipo | Observação |
|---|---|---|
| `SP` | Senha Prioritária | Maior prioridade. |
| `SG` | Senha Geral | Menor prioridade. |
| `SE` | Senha para retirada de Exames | Atendimento operacional especial, chamada após uma SP quando houver. |

### Numeração

O número da senha segue o padrão `YYMMDD-PPSQ`:

| Parte | Significado |
|---|---|
| `YY` | Ano da emissão, com dois dígitos |
| `MM` | Mês, com dois dígitos |
| `DD` | Dia do mês, com dois dígitos |
| `PP` | Tipo da senha (`SP`, `SG` ou `SE`) |
| `SQ` | Sequência por tipo, com três dígitos e reinício diário |

Exemplo: `261201-SG001` é a primeira senha geral emitida em 01/12/2026.

### Ordem de atendimento

```text
[SP] → [SE|SG] → [SP] → [SE|SG]
```

- A cada novo atendimento, considera-se primeiro uma SP, quando houver na fila. Em seguida, uma SE, quando disponível, e então uma SG.
- Qualquer guichê atende qualquer tipo de senha.
- Se uma fila estiver vazia, o sistema decide o próximo atendimento seguindo as regras de prioridade.
- Uma senha que não for atendida após duas chamadas é considerada abandonada.
- Aproximadamente 5% das senhas emitidas são consideradas não atendidas, conforme a especificação.

### Expediente

- O expediente vai das **7h às 17h**.
- Os atendimentos iniciados devem ser concluídos e encerrados pelo atendente.
- Ao final do expediente, as senhas que permanecerem na fila são descartadas.

### Máquina de estados da senha

```mermaid
stateDiagram-v2
    direction LR
    [*] --> EMITIDA
    EMITIDA --> AGUARDANDO
    AGUARDANDO --> CHAMADA
    CHAMADA --> EM_ATENDIMENTO: cliente comparece
    CHAMADA --> CHAMADA_NOVAMENTE: cliente não comparece
    CHAMADA_NOVAMENTE --> EM_ATENDIMENTO: cliente comparece
    CHAMADA_NOVAMENTE --> NAO_COMPARECEU: cliente não comparece
    EM_ATENDIMENTO --> ATENDIDA
    ATENDIDA --> [*]
    NAO_COMPARECEU --> [*]
    NAO_COMPARECEU : NÃO_COMPARECEU
```

### Painel de chamadas

- Mostra as últimas senhas chamadas, com a mais recente em destaque.
- **Não exibe a próxima senha**, porque uma nova senha pode ser emitida entre o fim de um atendimento e o acionamento do próximo.
- Ao chamar uma senha, toca um aviso sonoro e fala o tipo, a senha e o guichê.
- Em uma rechamada ("Chamar Novamente"), repete o áudio e mostra a indicação "Última chamada".

### Perfis

- O **cliente** usa o totem de forma anônima, sem login.
- O **atendente** acessa o sistema por login. A especificação prevê um único atendente com perfil adicional de **gestor**, responsável pelos cadastros e relatórios.

## Tecnologias

| Camada | Tecnologia | Uso |
|---|---|---|
| Frontend | React 19 | Interface em componentes |
| Frontend | Vite 8 e `@vitejs/plugin-react` | Servidor de desenvolvimento e build |
| Frontend | Atkinson Hyperlegible (`@fontsource`) | Fonte pensada para leitura por pessoas com baixa visão, instalada com o projeto |
| Frontend | Web Speech API e Web Audio API | Voz e aviso sonoro do painel, sem arquivos de áudio |
| Backend | Node.js 22 LTS | Ambiente de execução |
| Backend | Express 5 | API REST |
| Backend | `mysql2` | Conexão com o MySQL, com pool e transações |
| Backend | `helmet` e `cors` | Cabeçalhos de segurança e controle de origens |
| Backend | `dotenv` | Variáveis de ambiente |
| Backend | `zod`, `bcrypt` e `jsonwebtoken` | Validação, senhas e autenticação (já instalados para as próximas etapas) |
| Backend | `nodemon` | Reinício automático em desenvolvimento |
| Banco de dados | MySQL 8.0 | Armazenamento |

### Por que Node.js com Express?

A especificação permite Node.js com Express, Java com Spring Boot ou Python com Flask/FastAPI. O grupo escolheu **Node.js com Express** pelos motivos técnicos abaixo:

- **Uma linguagem só no projeto.** Frontend e backend usam JavaScript, o que reduz a curva de aprendizado e facilita a troca de tarefas entre os integrantes.
- **Boa adequação ao padrão de acesso do sistema.** O painel consulta a API com frequência, em requisições curtas. O modelo assíncrono e não bloqueante do Node.js lida bem com muitas requisições pequenas e simultâneas.
- **Ecossistema maduro.** O `mysql2` oferece API com promises, pool de conexões e transações, necessárias para gerar a sequência diária sem repetir números. `helmet`, `cors` e `zod` cobrem segurança e validação.
- **Simplicidade.** O Express é leve e sem muita cerimônia, o que cabe no prazo e no porte da atividade. O Express 5 trata erros de funções assíncronas de forma nativa.

## Estrutura do repositório

```text
nassauTickets/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                 # pool de conexões com o MySQL
│   │   ├── controllers/
│   │   │   └── ticketController.js   # regras de emissão de senha
│   │   ├── routes/
│   │   │   └── ticketRoutes.js       # rotas da API
│   │   └── server.js                 # inicialização do Express
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── branding/                     # identidade visual
│   ├── mer/                          # modelo entidade-relacionamento
│   ├── mockups/                      # mockups e protótipos das telas
│   ├── models/
│   │   └── uml/                      # diagramas UML
│   └── requirements/                 # requisitos e regras de negócio
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/               # TicketTypeButton, TicketCard, StatusMessage,
│   │   │                             # CurrentCall, CallHistory, Clock, SoundToggle
│   │   ├── constants/                # tipos de senha, horário e tempos usados nas telas
│   │   ├── hooks/                    # useCountdown, useCalls, useAnnouncer, useClock
│   │   ├── pages/                    # HomePage, TotemPage, PainelPage
│   │   ├── services/                 # acesso à API (real e simulada)
│   │   ├── styles/                   # estilos globais
│   │   ├── utils/                    # funções de formatação
│   │   ├── App.jsx                   # rotas da aplicação
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── LICENSE
└── README.md
```

## Pré-requisitos

- [Git](https://git-scm.com/)
- [Node.js 22 LTS](https://nodejs.org/) e npm
- [MySQL 8.0](https://dev.mysql.com/downloads/mysql/), instalado ou em contêiner Docker (só necessário para rodar o backend)

## Instalação

1. Clone o repositório e entre na pasta:

   ```bash
   git clone https://github.com/joao06182008-code/nassauTickets.git
   cd nassauTickets
   ```

2. Instale as dependências do frontend:

   ```bash
   cd frontend
   npm install
   cd ..
   ```

3. Instale as dependências do backend (opcional se você só vai usar o frontend com dados simulados):

   ```bash
   cd backend
   npm install
   cd ..
   ```

## Configuração

### Frontend

O frontend usa dados simulados por padrão, então roda sem nenhuma configuração. Para mudar isso, crie o arquivo `frontend/.env`:

```env
# true  = dados simulados no próprio navegador (padrão, não precisa de backend)
# false = usa a API REST de verdade
VITE_USE_MOCK=true

# Endereço base da API
VITE_API_URL=/api
```

| Variável | Descrição | Padrão |
|---|---|---|
| `VITE_USE_MOCK` | Usa a API simulada quando for diferente de `false` | `true` |
| `VITE_API_URL` | Endereço base das chamadas à API | `/api` |

Em desenvolvimento, o `vite.config.js` encaminha as chamadas de `/api` para `http://localhost:3001`. Se o backend usar outra porta, ajuste o `proxy` desse arquivo.

### Backend

Crie o arquivo `backend/.env` (ele não é versionado) com as variáveis abaixo, ajustando os valores ao seu ambiente:

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
DB_HOST=localhost
DB_PORT=3307
DB_USER=root
DB_PASSWORD=sua_senha
DB_NAME=nassautickets
DB_TIMEZONE=-03:00
```

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta da API | `3001` |
| `CORS_ORIGIN` | Origem do frontend permitida no CORS | `http://localhost:5173` |
| `DB_HOST` | Servidor do MySQL | obrigatória |
| `DB_PORT` | Porta do MySQL | `3307` |
| `DB_USER` | Usuário do MySQL | obrigatória |
| `DB_PASSWORD` | Senha do MySQL | obrigatória |
| `DB_NAME` | Nome do banco de dados | obrigatória |
| `DB_TIMEZONE` | Fuso horário da conexão | `-03:00` |

### Banco de dados

O backend usa o MySQL 8.0 e espera encontrar as tabelas abaixo no banco indicado em `DB_NAME`:

| Tabela | Função |
|---|---|
| `tipos_senha` | Tipos de senha (`SP`, `SG` e `SE`), identificados pela coluna `codigo` |
| `sequenciais_diarios` | Último número emitido por tipo e por dia (`data_referencia` e `tipo_codigo`) |
| `senhas` | Senhas emitidas. A coluna `codigo` (padrão `YYMMDD-PPSQ`) é gerada pelo próprio MySQL |

> O script de criação das tabelas ainda precisa ser versionado em `docs/mer/`.

Opcionalmente, você pode subir um MySQL 8.0 com Docker na porta `3307`, que é a porta padrão usada pelo backend:

```bash
docker run --name nassautickets-db \
  -e MYSQL_ROOT_PASSWORD=sua_senha \
  -e MYSQL_DATABASE=nassautickets \
  -p 3307:3306 -d mysql:8.0
```

## Execução

### Frontend com dados simulados

```bash
cd frontend
npm install
npm run dev
```

Abra o endereço mostrado no terminal (normalmente <http://localhost:5173>).

| Endereço | Tela |
|---|---|
| `/` | Central de acesso, com os atalhos para as telas |
| `/totem` | Totem do cliente: emissão de senha, sem login |
| `/painel` | Painel de chamadas, para a TV da recepção |

Para ouvir o áudio do painel, toque uma vez em "Ativar som". Os navegadores só liberam áudio depois de uma interação, e o painel escolhe uma voz em português quando o sistema tem uma instalada.

Outros comandos do frontend:

| Comando | O que faz |
|---|---|
| `npm run build` | Gera a versão de produção na pasta `dist/` |
| `npm run preview` | Serve localmente a versão gerada pelo build |

### Backend

```bash
cd backend
npm run dev     # desenvolvimento, com reinício automático
npm start       # execução simples
```

Com o MySQL no ar e o `.env` configurado, confira se a API e o banco respondem:

```bash
curl http://localhost:3001/api/health
```

### Frontend e backend juntos

1. Em um terminal, suba o MySQL e rode `npm run dev` em `backend/`.
2. Em outro terminal, crie `frontend/.env` com `VITE_USE_MOCK=false` e rode `npm run dev` em `frontend/`.

> A integração completa ainda está em andamento. O frontend espera um formato de resposta diferente do que o backend devolve hoje, e as rotas do painel ainda não existem no backend. Veja [API do backend](#api-do-backend) e o [Roadmap](#roadmap).

## Modo de simulação (mock)

Enquanto o backend não está completo, as telas funcionam com uma API simulada dentro do navegador. Ela numera as senhas no padrão `YYMMDD-PPSQ`, reinicia a sequência a cada dia e não aplica o horário real do expediente, então dá para testar a qualquer hora.

Para ver situações especiais, acrescente `?simular=` ao endereço da tela:

| Tela | Parâmetro | O que simula |
|---|---|---|
| Totem | `?simular=fechado` | Fora do expediente |
| Totem | `?simular=erro` | Falha ao emitir a senha |
| Totem | `?simular=offline` | Backend fora do ar |
| Totem | `?simular=lento` | Emissão que demora 3 segundos |
| Painel | `?simular=fechado` | Fora do expediente |
| Painel | `?simular=vazio` | Nenhuma senha chamada ainda no dia |
| Painel | `?simular=offline` | Backend fora do ar |
| Painel | `?simular=lento` | Respostas que demoram 3 segundos |
| Painel | `?simular=rapido` | Uma chamada nova a cada 4 segundos (bom para testar o som) |
| Painel | `?simular=rechamada` | Rechamadas frequentes, com "Última chamada" |

Exemplo: <http://localhost:5173/painel?simular=rechamada>.

## API do backend

URL base em desenvolvimento: `http://localhost:3001/api`. As respostas são em JSON.

### Rotas implementadas

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/health` | Verifica se a API e o banco de dados respondem |
| `POST` | `/api/tickets` | Emite uma senha (rota pública, usada pelo totem) |

**`GET /api/health`**

```json
{ "status": "ok", "database": "conectada", "test": 2 }
```

Se o banco não responder, a API devolve status `500` com `{ "status": "erro", "message": "..." }`.

**`POST /api/tickets`**

```bash
curl -X POST http://localhost:3001/api/tickets \
  -H "Content-Type: application/json" \
  -d '{ "tipo_codigo": "SG" }'
```

Resposta de sucesso (`201`):

```json
{
  "sucesso": true,
  "mensagem": "Senha emitida com sucesso!",
  "dados": {
    "id": 1,
    "codigo": "261201-SG001",
    "tipo": "SG",
    "estado": "EMITIDA"
  }
}
```

| Status | Quando acontece |
|---|---|
| `201` | Senha emitida |
| `400` | O campo `tipo_codigo` não foi enviado |
| `404` | O tipo de senha não existe |
| `500` | Erro interno ou banco indisponível |

A emissão roda dentro de uma transação. A linha da sequência diária do tipo é travada com `SELECT ... FOR UPDATE`, o que evita números repetidos quando dois totens emitem ao mesmo tempo.

### Contrato esperado pelo frontend

As telas já estão prontas para estas rotas (arquivos `httpTicketsApi.js` e `httpCallsApi.js`, em `frontend/src/services/`). Elas precisam ser alinhadas com o backend para a integração fechar:

| Método | Rota | Corpo ou resposta esperada |
|---|---|---|
| `POST` | `/api/tickets` | Corpo `{ "type": "SG" }`. Resposta `201` com `{ "number", "type", "issuedAt" }`. Resposta `403` quando estiver fora do expediente. |
| `GET` | `/api/status` | `{ "open": true }` ou `{ "open": false }` |
| `GET` | `/api/calls?limit=5` | `{ "current": { ... }, "history": [ ... ] }`, com `current` igual a `null` quando ainda não houve chamada no dia |

## Requisitos não funcionais

| Aspecto | Como está tratado |
|---|---|
| Segurança | `helmet` nos cabeçalhos HTTP, CORS restrito à origem do frontend, consultas SQL parametrizadas e variáveis sensíveis em `.env` (fora do Git). Login com `bcrypt` e JWT planejado. |
| Disponibilidade | O frontend limita cada requisição a 8 segundos e mostra mensagens claras em caso de falha ou fora do expediente. O painel mantém a última chamada na tela, com aviso, quando a conexão cai. A rota `/api/health` permite monitorar a API e o banco. |
| Concorrência | A emissão usa transação com `SELECT ... FOR UPDATE` na sequência diária. A chamada concorrente de atendentes é uma etapa planejada. |
| Auditoria | Planejada: registro de atendente, guichê, senha e horários de chamadas, início e fim do atendimento. |
| Desempenho | O painel consulta a API a cada 2 segundos, sem empilhar requisições quando o backend está lento. O acompanhamento do tempo médio de atendimento está planejado nos relatórios. |
| LGPD | O cliente é anônimo: o totem não pede nem guarda dados pessoais. O tratamento dos dados dos atendentes será documentado em `docs/requirements/`. |
| Acessibilidade | Fonte de alta legibilidade, botões grandes, contraste alto, foco visível, navegação por teclado, anúncio para leitores de tela, respeito à opção "reduzir movimento" e chamada por áudio e visual no painel. |

## Branches e fluxo de trabalho

| Branch | Finalidade |
|---|---|
| `main` | Versão estável. Recebe somente merges vindos da `dev`. |
| `dev` | Integração e desenvolvimento. Recebe as branches de funcionalidade. |
| `atendimento` | Funcionalidade: totem e atendimento ao público. |
| `painel` | Funcionalidade: painel de chamadas e página inicial. |

O desenvolvimento segue este fluxo:

1. Crie a branch da funcionalidade a partir da `dev`:

   ```bash
   git checkout dev
   git pull
   git checkout -b nome-da-funcionalidade
   ```

2. Faça commits pequenos e objetivos, cada um representando uma etapa real do trabalho.
3. Envie a branch e integre na `dev`:

   ```bash
   git push -u origin nome-da-funcionalidade
   ```

4. Quando a `dev` estiver estável, integre na `main` com um merge que preserve o histórico:

   ```bash
   git checkout main
   git merge --no-ff dev
   git push
   ```

### Padrão de commits

As mensagens seguem o padrão `tipo: descrição curta`:

| Tipo | Uso | Exemplo |
|---|---|---|
| `feat` | Nova funcionalidade | `feat: implementa painel de chamadas` |
| `fix` | Correção de erro | `fix: corrige regra de prioridade` |
| `docs` | Documentação | `docs: adiciona requisitos do sistema` |
| `chore` | Estrutura e configuração | `chore: cria estrutura inicial do projeto` |
| `refactor` | Reorganização de código sem mudar o comportamento | `refactor: separa serviços de API` |

## Roadmap

- [x] Estrutura do repositório conforme a atividade (backend, docs, frontend, licença MIT e `.gitignore`)
- [x] Frontend em React com rotas e página inicial
- [x] Totem do cliente, com dados simulados e tratamento de falhas
- [x] Painel de chamadas, com áudio, "Última chamada" e tratamento de falhas
- [x] Backend base: Express, pool do MySQL, `GET /api/health` e emissão de senha com sequência diária e transação
- [ ] Alinhar os contratos da API entre frontend e backend e desligar o modo simulado
- [ ] Rotas do painel no backend (`GET /api/calls` e `GET /api/status`)
- [ ] Login do atendente (JWT e `bcrypt`) e perfil de gestor
- [ ] Tela do guichê: chamar a próxima senha, iniciar, finalizar e chamar novamente
- [ ] Fila com prioridade e controle de concorrência na chamada da próxima senha
- [ ] Máquina de estados, abandono após duas chamadas e descarte das senhas ao fim do expediente
- [ ] Cadastros do gestor
- [ ] Relatórios diário e mensal, relatório detalhado, tempo médio de atendimento e auditoria
- [ ] Artefatos de documentação em `docs/` (requisitos, MER, UML, mockups e identidade visual)
- [ ] Testes das regras de negócio e das telas

## Documentação

Os artefatos do projeto ficam na pasta `docs/`:

| Pasta | Conteúdo |
|---|---|
| `docs/branding/` | Identidade visual do sistema |
| `docs/mer/` | Modelo Entidade-Relacionamento e script do banco de dados |
| `docs/mockups/` | Mockups e protótipos das telas |
| `docs/models/uml/` | Diagramas UML |
| `docs/requirements/` | Requisitos funcionais e não funcionais, regras de negócio e demais documentos de requisitos |

A documentação deve contemplar segurança, disponibilidade, auditoria, desempenho, concorrência, LGPD e acessibilidade.

## Membros

| Nome | Matrícula | Papel |
|---|---|---|
| João Gabriel Araújo | 01904885 | Desenvolvedor/Scrum Master |
| Aldemir Luiz | 01903087 | Desenvolvedor |
| Fabio Renan Gomes Lourenço da Silva | 01877026 | Desenvolvedor |
| João Gabriel da Silva Quirino | 01908927 | Desenvolvedor |
| Leonardo Vila Bela | 01895211 | Testador |
| Geovana Silva Medeiros | 01937520 | Testador |

## Licença

Distribuído sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE) para mais informações.