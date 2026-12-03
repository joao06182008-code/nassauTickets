



# nassauTickets

[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-padr%C3%A3o-003B57?logo=sqlite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)



https://github.com/user-attachments/assets/1f8fa1e2-9113-4b67-b946-acc7a2dabf25


> Sistema de Controle de Atendimento para um Laboratório de Análises Clínicas: o cliente retira uma senha no totem, acompanha a chamada em um painel e é atendido em um guichê. A gestão cadastra usuários e guichês e acompanha relatórios com auditoria.

Projeto acadêmico desenvolvido em grupo e mantido neste repositório público.

## Índice

- [Sobre o projeto](#sobre-o-projeto)
- [Objetivo](#objetivo)
- [Funcionalidades e status](#funcionalidades-e-status)
- [Telas e rotas](#telas-e-rotas)
- [Visão geral do sistema](#visão-geral-do-sistema)
- [Regras de negócio](#regras-de-negócio)
- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Pré-requisitos](#pré-requisitos)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Execução](#execução)
- [Usuários de demonstração](#usuários-de-demonstração)
- [Modo de simulação (mock)](#modo-de-simulação-mock)
- [API do backend](#api-do-backend)
- [Requisitos não funcionais](#requisitos-não-funcionais)
- [Branches e fluxo de trabalho](#branches-e-fluxo-de-trabalho)
- [Roadmap](#roadmap)
- [Documentação](#documentação)
- [Membros](#membros)
- [Licença](#licença)

## Membros

| Nome | Matrícula | Papel |
|---|---|---|
| João Gabriel Araújo | 01904885 | Desenvolvedor/Scrum Master |
| Aldemir Luiz | 01903087 | Desenvolvedor |
| Fabio Renan Gomes Lourenço da Silva | 01877026 | Desenvolvedor |
| João Gabriel da Silva Quirino | 01908927 | Desenvolvedor |
| Leonardo Vila Bela | 01895211 | Testador |
| Geovana Silva Medeiros | 01937520 | Testador |

## Sobre o projeto

O nassauTickets organiza o atendimento de um laboratório de análises clínicas. Ele cuida da emissão, da fila, da chamada e do atendimento das senhas, seguindo as regras de prioridade definidas na especificação do projeto, e oferece à gestão cadastros, relatórios e trilha de auditoria.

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
- Dar à gestão visibilidade do atendimento, com relatórios, tempos médios e auditoria dos eventos.
- Praticar organização de projeto, versionamento com Git/GitHub, documentação e desenvolvimento Web com React integrado a uma API REST e a um banco de dados.

## Funcionalidades e status

| Funcionalidade | Frontend | Backend |
|---|---|---|
| Totem: emissão anônima de senha SP, SG e SE | Pronto | Pronto: `POST /api/tickets` |
| Trava contra emissões repetidas no totem (8 s) | Pronto: contagem regressiva | Pronto: limite por cliente ou IP |
| Painel de chamadas: chamada atual em destaque e histórico | Pronto | Pronto: `GET /api/calls` |
| Áudio da chamada em português (tipo, senha e guichê) e "Última chamada" | Pronto | Não se aplica |
| Tratamento de falhas e de fora do expediente | Pronto no totem e no painel | Pronto: `GET /api/status` e erro `CLOSED` |
| Login por e-mail ou matrícula, com perfis de atendente e gestor | Pronto | Pronto: JWT e senhas com `scrypt` |
| Tela do guichê: chamar próxima, iniciar, chamar novamente, não compareceu e finalizar | Pronto | Pronto: rotas `/api/desk/*` |
| Fila com prioridade `[SP] → [SE\|SG] → [SP] → [SE\|SG]` e controle de concorrência | Não se aplica | Pronto |
| Máquina de estados e abandono após duas chamadas | Pronto | Pronto |
| Descarte das senhas pendentes | Pronto: ação do gestor | Parcial: ao iniciar um novo dia ou pela ação do gestor |
| Cadastros do gestor: atendentes e gestores, guichês e tipos de senha | Pronto | Pronto: rotas `/api/admin/*` |
| Relatórios diário e mensal, tempo médio de espera e de atendimento, auditoria, exportação em CSV e impressão | Pronto | Pronto: `GET /api/reports/summary` |
| Modo de simulação no navegador (sem backend) | Pronto | Não se aplica |
| Documentação em `docs/` (requisitos, MER, UML, mockups e identidade visual) | Não se aplica | Em andamento |
| Testes automatizados | Planejado | Planejado |

## Telas e rotas

| Rota | Tela | Acesso | O que faz |
|---|---|---|---|
| `/` | Central de acesso | Público | Atalhos para as demais telas e horário de expediente. |
| `/totem` | Totem do cliente | Público | Emite senha SP, SG ou SE, sem login, e exibe o comprovante. |
| `/painel` | Painel de chamadas | Público | Mostra a chamada atual e as anteriores, com aviso sonoro e voz. |
| `/login` | Login | Público | Entrada por e-mail ou matrícula e senha. Aceita `?next=/rota` para voltar à tela de origem. |
| `/guiche` | Guichê | Atendente e gestor | Escolhe o guichê, vê a fila por tipo, chama a próxima senha e conduz o atendimento. |
| `/relatorios` | Relatórios | Atendente e gestor | Relatório diário ou mensal, com filtros por tipo e estado, tempos médios, auditoria, exportação em CSV e impressão. |
| `/cadastros` | Cadastros | Somente gestor | Gerencia atendentes e gestores, guichês e tipos de senha, e descarta as senhas pendentes. |

As rotas restritas redirecionam para `/login` quando não há sessão. A sessão fica no `sessionStorage` do navegador e é encerrada ao fechar a aba ou ao clicar em sair.

## Visão geral do sistema

```mermaid
flowchart LR
    AC["AC · Cliente"] --> TOTEM["Totem<br/>/totem"]
    AC --> PAINEL["Painel<br/>/painel"]
    AA["AA · Atendente"] --> LOGIN["Login<br/>/login"]
    AA --> GUICHE["Guichê<br/>/guiche"]
    GE["Gestor"] --> CAD["Cadastros<br/>/cadastros"]
    AA --> REL["Relatórios<br/>/relatorios"]
    GE --> REL

    subgraph FRONT["Frontend · React 19 + Vite"]
        TOTEM
        PAINEL
        LOGIN
        GUICHE
        CAD
        REL
    end

    FRONT -->|"HTTP + JSON<br/>(JWT nas rotas restritas)"| API["API REST<br/>Node.js + Express"]
    API --> DB[("SQLite (padrão)<br/>ou MySQL 8.0")]
```

A aplicação é dividida em três camadas:

- **Frontend (`frontend/`)**: aplicação React que reúne as telas. Cada aparelho abre a sua: o totem na recepção, o painel na TV e o guichê no computador do atendente.
- **Backend (`backend/`)**: API REST em Node.js com Express. Aplica as regras de negócio, autentica os usuários e é o único que acessa o banco de dados. O número da senha é sempre gerado no servidor.
- **Banco de dados**: SQLite para desenvolvimento local, sem instalar nada, ou MySQL 8.0. Guarda tipos de senha, sequências diárias, senhas, usuários, guichês e a auditoria das chamadas.

Juntos, a API e o banco de dados fazem o papel do Agente Sistema (AS).

### Fluxo de uma senha

1. O cliente toca em um tipo de senha no totem.
2. O frontend envia o pedido à API. A API confere o expediente e o limite de emissões, abre uma transação, atualiza a sequência do dia daquele tipo, grava a senha como `AGUARDANDO` e registra o evento de emissão na auditoria.
3. A API devolve o código no padrão `YYMMDD-PPSQ`. O totem exibe o comprovante e bloqueia uma nova emissão por alguns segundos.
4. O atendente entra no sistema, escolhe o guichê e aciona **Chamar próxima senha**. A API escolhe a senha pela regra de prioridade, trava a linha escolhida para que outro guichê não pegue a mesma e a marca como `CHAMADA`.
5. O painel consulta a API a cada 2 segundos e, quando há uma chamada nova, mostra a senha com o guichê e a anuncia por áudio.
6. O cliente vai ao guichê e o atendente inicia e finaliza o atendimento. Se o cliente não aparecer, o atendente usa **Chamar novamente**. Se continuar ausente após a segunda chamada, registra **Não compareceu**.
7. O gestor acompanha tudo em **Relatórios** e administra usuários, guichês e tipos de senha em **Cadastros**.

## Regras de negócio

As regras abaixo vêm da especificação do projeto.

### Tipos de senha

| Código | Tipo | Observação |
|---|---|---|
| `SP` | Senha Prioritária | Maior prioridade. Atende idosos, gestantes, pessoas com deficiência e outros casos previstos em lei. |
| `SE` | Senha para retirada de Exames | Atendimento operacional especial, chamada após uma SP quando houver. |
| `SG` | Senha Geral | Menor prioridade. |

### Numeração

O número da senha segue o padrão `YYMMDD-PPSQ`:

| Parte | Significado |
|---|---|
| `YY` | Ano da emissão, com dois dígitos |
| `MM` | Mês, com dois dígitos |
| `DD` | Dia do mês, com dois dígitos |
| `PP` | Tipo da senha (`SP`, `SG` ou `SE`) |
| `SQ` | Sequência por tipo, com três dígitos e reinício diário |

Exemplo: `261201-SG001` é a primeira senha geral emitida em 01/12/2026. A data é calculada no fuso `America/Sao_Paulo`, para que a virada do dia não dependa do fuso do servidor.

### Ordem de atendimento

```text
[SP] → [SE|SG] → [SP] → [SE|SG]
```

O backend aplica a regra olhando o tipo da última senha chamada no dia:

| Última senha chamada | Ordem de busca na fila |
|---|---|
| `SP` | `SE`, depois `SG`, depois `SP` |
| Qualquer outra, ou nenhuma | `SP`, depois `SE`, depois `SG` |

- Dentro de cada tipo, a senha mais antiga é chamada primeiro.
- Qualquer guichê atende qualquer tipo de senha.
- Se uma fila estiver vazia, o sistema segue para o próximo tipo da ordem acima.
- Um atendente só chama a próxima senha depois de concluir ou marcar como "não compareceu" a senha atual.
- Uma senha que não for atendida após duas chamadas é considerada abandonada. A segunda chamada só é possível a partir da primeira, e o "não compareceu" só é aceito depois da segunda chamada.
- Aproximadamente 5% das senhas emitidas são consideradas não atendidas, conforme a especificação. Os relatórios mostram a taxa real de não comparecimento.

### Expediente

- O expediente vai das **7h às 17h**, no fuso de Brasília. Fora dele, a emissão de senhas é recusada com o código `CLOSED`.
- Os atendimentos iniciados devem ser concluídos e encerrados pelo atendente.
- As senhas que permanecerem na fila são descartadas (`DESCARTADA`). O descarte acontece de duas formas: automaticamente, quando o primeiro atendente chama uma senha em um novo dia, e manualmente, pelo gestor, na tela de **Cadastros**.
- Para testes fora do horário, a variável `BYPASS_BUSINESS_HOURS=true` desliga a checagem de expediente no backend. Veja [Configuração](#configuração).

### Máquina de estados da senha

```mermaid
stateDiagram-v2
    direction LR
    [*] --> AGUARDANDO: emissão no totem
    AGUARDANDO --> CHAMADA: chamar próxima
    AGUARDANDO --> DESCARTADA: descarte
    CHAMADA --> EM_ATENDIMENTO: iniciar
    CHAMADA --> CHAMADA_NOVAMENTE: chamar novamente
    CHAMADA_NOVAMENTE --> EM_ATENDIMENTO: iniciar
    CHAMADA_NOVAMENTE --> NAO_COMPARECEU: não compareceu
    EM_ATENDIMENTO --> ATENDIDA: finalizar
    ATENDIDA --> [*]
    NAO_COMPARECEU --> [*]
    DESCARTADA --> [*]
    NAO_COMPARECEU : NÃO_COMPARECEU
```

O banco também aceita o estado `EMITIDA`, tratado pela fila da mesma forma que `AGUARDANDO`. Na prática, o backend já grava a senha como `AGUARDANDO` no momento da emissão.

### Painel de chamadas

- Mostra a chamada atual em destaque e o histórico das chamadas anteriores do dia.
- **Não exibe a próxima senha**, porque uma nova senha pode ser emitida entre o fim de um atendimento e o acionamento do próximo.
- Ao chamar uma senha, toca um aviso sonoro e fala o tipo, a senha e o guichê.
- Em uma rechamada ("Chamar Novamente"), repete o áudio e mostra a indicação "Última chamada".

### Perfis

| Perfil | Valor no sistema | O que pode fazer |
|---|---|---|
| Cliente | sem login | Usa o totem e olha o painel, de forma anônima. |
| Atendente | `ATENDENTE` | Entra por login, opera o guichê e consulta os relatórios. |
| Gestor | `GESTOR` | Tudo o que o atendente faz, e também os cadastros (atendentes e gestores, guichês e tipos de senha) e o descarte de senhas pendentes. |

A especificação prevê um atendente com perfil adicional de gestor. A implementação aceita vários usuários de cada perfil, cadastrados pelo gestor.

## Tecnologias

| Camada | Tecnologia | Uso |
|---|---|---|
| Frontend | React 19 | Interface em componentes |
| Frontend | Vite 8 e `@vitejs/plugin-react` | Servidor de desenvolvimento e build |
| Frontend | Roteamento próprio com a History API | Navegação entre as telas, sem biblioteca de rotas |
| Frontend | Atkinson Hyperlegible (`@fontsource`) | Fonte pensada para leitura por pessoas com baixa visão, instalada com o projeto e funcionando offline |
| Frontend | Web Speech API e Web Audio API | Voz e aviso sonoro do painel, sem arquivos de áudio |
| Backend | Node.js 22.13 ou superior | Ambiente de execução |
| Backend | Express 5 | API REST |
| Backend | `node:sqlite` (módulo nativo do Node.js) | Banco SQLite local, sem instalar nada |
| Backend | `mysql2` | Conexão com o MySQL, com pool e transações |
| Backend | `jsonwebtoken` | Sessão por token JWT (8 horas por padrão) |
| Backend | `crypto.scrypt` (módulo nativo do Node.js) | Hash de senhas com sal, comparado em tempo constante |
| Backend | `zod` | Validação dos dados recebidos |
| Backend | `helmet` e `cors` | Cabeçalhos de segurança e controle de origens |
| Backend | `dotenv` | Variáveis de ambiente |
| Backend | `nodemon` | Reinício automático em desenvolvimento |
| Banco de dados | SQLite (padrão) ou MySQL 8.0 | Armazenamento |

### Por que Node.js com Express?

A especificação permite Node.js com Express, Java com Spring Boot ou Python com Flask/FastAPI. O grupo escolheu **Node.js com Express** pelos motivos técnicos abaixo:

- **Uma linguagem só no projeto.** Frontend e backend usam JavaScript, o que reduz a curva de aprendizado e facilita a troca de tarefas entre os integrantes.
- **Boa adequação ao padrão de acesso do sistema.** O painel consulta a API com frequência, em requisições curtas. O modelo assíncrono e não bloqueante do Node.js lida bem com muitas requisições pequenas e simultâneas.
- **Ecossistema maduro e poucas dependências.** O `mysql2` oferece API com promises, pool de conexões e transações, necessárias para gerar a sequência diária sem repetir números e para chamar a próxima senha sem que dois guichês peguem a mesma. SQLite e hash de senhas vêm no próprio Node.js, e `helmet`, `cors` e `zod` cobrem segurança e validação.
- **Simplicidade.** O Express é leve e sem muita cerimônia, o que cabe no prazo e no porte da atividade. O Express 5 trata erros de funções assíncronas de forma nativa.

## Estrutura do repositório

```text
nassauTickets/
├── backend/
│   ├── database/
│   │   ├── schema.sql                  # criação das tabelas no MySQL
│   │   └── seed.sql                    # tipos de senha e guichês iniciais (MySQL)
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                   # escolhe SQLite ou MySQL e expõe o pool
│   │   │   └── sqliteAdapter.js        # adaptador do node:sqlite com a mesma interface do mysql2
│   │   ├── controllers/                # ticket, auth, desk, admin e report
│   │   ├── database/
│   │   │   └── initDb.js               # npm run db:init: cria o banco e os dados iniciais
│   │   ├── middlewares/
│   │   │   ├── auth.js                 # authenticate (JWT) e requireRole
│   │   │   └── rateLimit.js            # limite de emissões no totem
│   │   ├── routes/                     # ticket, auth, desk, admin e report
│   │   ├── services/
│   │   │   ├── queueService.js         # fila, prioridade, chamadas e transições de estado
│   │   │   ├── adminService.js         # cadastros e descarte de pendentes
│   │   │   └── reportService.js        # agregações dos relatórios
│   │   ├── utils/
│   │   │   ├── businessHours.js        # expediente e data no fuso de Brasília
│   │   │   └── password.js             # hash e verificação de senha com scrypt
│   │   └── server.js                   # inicialização do Express
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── branding/                       # identidade visual
│   ├── mer/                            # modelo entidade-relacionamento
│   ├── mockups/                        # mockups e protótipos das telas
│   ├── models/
│   │   └── uml/                        # diagramas UML
│   └── requirements/                   # requisitos e regras de negócio
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/                 # TicketTypeButton, TicketCard, StatusMessage, CurrentCall,
│   │   │                               # CallHistory, Clock, SoundToggle, RestrictedHeader
│   │   ├── constants/                  # tipos de senha, expediente e tempos usados nas telas
│   │   ├── hooks/                      # useAuth, useCalls, useAnnouncer, useClock,
│   │   │                               # useCountdown, useEmitCooldown
│   │   ├── pages/                      # HomePage, TotemPage, PainelPage, LoginPage,
│   │   │                               # GuichePage, CadastrosPage, RelatoriosPage
│   │   ├── services/                   # acesso à API: xxxApi (escolhe), httpXxxApi (real),
│   │   │                               # mockXxxApi (simulada) e mockStore
│   │   ├── styles/                     # estilos globais
│   │   ├── utils/                      # funções de formatação
│   │   ├── App.jsx                     # rotas da aplicação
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
- [Node.js](https://nodejs.org/) **22.13 ou superior** (de preferência a versão LTS mais recente) e npm. O backend usa o módulo nativo `node:sqlite`, que só está disponível sem opções extras a partir dessa versão. Ele é carregado mesmo quando o banco escolhido é o MySQL.
- [MySQL 8.0](https://dev.mysql.com/downloads/mysql/), instalado ou em contêiner Docker. **Opcional:** só é necessário se você quiser usar `DB_CLIENT=mysql`. Por padrão, o backend usa SQLite e não precisa de nenhuma instalação extra.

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

3. Instale as dependências do backend (pode pular se você só vai usar o frontend com dados simulados):

   ```bash
   cd backend
   npm install
   cd ..
   ```

## Configuração

### Frontend

O frontend usa dados simulados por padrão, então roda sem nenhuma configuração. Para usar o backend de verdade, crie o arquivo `frontend/.env`:

```env
# true  = dados simulados no próprio navegador (padrão, não precisa de backend)
# false = usa a API REST de verdade
VITE_USE_MOCK=false

# Endereço base da API
VITE_API_URL=/api
```

| Variável | Descrição | Padrão |
|---|---|---|
| `VITE_USE_MOCK` | Usa a API simulada quando for diferente de `false` | `true` |
| `VITE_API_URL` | Endereço base das chamadas à API | `/api` |

Em desenvolvimento, o `vite.config.js` encaminha as chamadas de `/api` para `http://localhost:3001`. Se o backend usar outra porta, ajuste o `proxy` desse arquivo.

### Backend

Copie o arquivo de exemplo para `backend/.env` (ele não é versionado) e ajuste os valores ao seu ambiente:

```bash
cd backend
cp .env.example .env        # no Windows (cmd): copy .env.example .env
```

O arquivo de exemplo traz:

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173

# Use 'sqlite' para rodar localmente sem instalar MySQL, ou 'mysql' para MySQL 8.0
DB_CLIENT=sqlite
SQLITE_PATH=./database/nassautickets.db

# Configuracao usada quando DB_CLIENT=mysql
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=nassautickets
DB_TIMEZONE=-03:00

JWT_SECRET=troque-esta-chave-secreta-em-producao
JWT_EXPIRES_IN=8h

# Em desenvolvimento (ex.: testes fora do horario 7h-17h), defina como true
BYPASS_BUSINESS_HOURS=true

# Intervalo minimo (em segundos) entre emissoes no totem pelo mesmo cliente/IP
TOTEM_COOLDOWN_SECONDS=8
```

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta da API | `3001` |
| `CORS_ORIGIN` | Origem do frontend permitida no CORS | `http://localhost:5173` |
| `DB_CLIENT` | Banco usado: `sqlite` ou `mysql`. Se não for definida, o backend usa MySQL quando `DB_HOST` existe e SQLite nos demais casos | conforme descrito |
| `SQLITE_PATH` | Arquivo do SQLite, relativo à pasta de onde o backend é iniciado | `backend/database/nassautickets.db` |
| `DB_HOST` | Servidor do MySQL | `localhost` |
| `DB_PORT` | Porta do MySQL | `3306` |
| `DB_USER` | Usuário do MySQL | `root` |
| `DB_PASSWORD` | Senha do MySQL | vazia |
| `DB_NAME` | Nome do banco de dados | `nassautickets` |
| `DB_TIMEZONE` | Fuso horário da conexão com o MySQL | `-03:00` |
| `JWT_SECRET` | Chave que assina os tokens de login | valor fixo de desenvolvimento |
| `JWT_EXPIRES_IN` | Validade do token | `8h` |
| `BYPASS_BUSINESS_HOURS` | Com `true`, ignora o horário de expediente (7h às 17h) | desligado se a variável não existir |
| `TOTEM_COOLDOWN_SECONDS` | Intervalo mínimo entre duas emissões do mesmo totem | `8` |

> **Atenção:** o `.env.example` traz `BYPASS_BUSINESS_HOURS=true` para facilitar os testes. Com isso o totem emite senhas em qualquer horário. Para validar a regra das 7h às 17h, remova a variável ou use `false`. Em qualquer ambiente real, troque também o `JWT_SECRET`.

### Banco de dados

O backend funciona com dois bancos, escolhidos pela variável `DB_CLIENT`:

| Modo | Quando usar | Como as tabelas são criadas |
|---|---|---|
| `sqlite` (padrão) | Desenvolvimento local, sem instalar nada. Grava em `backend/database/nassautickets.db`, arquivo ignorado pelo Git. | O backend cria as tabelas ao iniciar. O comando `npm run db:init` insere os dados iniciais. |
| `mysql` | Ambiente mais próximo do real. É nele que as travas por linha (`FOR UPDATE`) são aplicadas pelo banco. | O comando `npm run db:init` executa `backend/database/schema.sql` e depois insere os dados iniciais. |

As tabelas são as mesmas nos dois modos:

| Tabela | Função |
|---|---|
| `tipos_senha` | Tipos de senha (`SP`, `SG` e `SE`), com nome, descrição e peso de prioridade |
| `sequenciais_diarios` | Último número emitido por tipo e por dia |
| `senhas` | Senhas emitidas, com estado, guichê, atendente e horários de cada etapa |
| `usuarios` | Atendentes e gestores, com matrícula, e-mail, perfil, situação e hash da senha |
| `guiches` | Guichês de atendimento, com número, descrição e situação |
| `auditoria_chamadas` | Um registro por evento: emissão, chamada, nova chamada, início, finalização, não comparecimento e descarte |

Para usar o MySQL 8.0 com Docker:

```bash
docker run --name nassautickets-db \
  -e MYSQL_ROOT_PASSWORD=sua_senha \
  -p 3306:3306 -d mysql:8.0
```

Depois, em `backend/.env`, defina `DB_CLIENT=mysql` e `DB_PASSWORD=sua_senha`, e rode `npm run db:init` dentro de `backend/`. Se a porta 3306 já estiver em uso, publique em outra (por exemplo `-p 3307:3306`) e ajuste `DB_PORT`.

## Execução

### Frontend com dados simulados

Não precisa de backend nem de banco de dados.

```bash
cd frontend
npm install
npm run dev
```

Abra o endereço mostrado no terminal (normalmente <http://localhost:5173>). As rotas disponíveis estão em [Telas e rotas](#telas-e-rotas).

Para ouvir o áudio do painel, toque uma vez em "Ativar som". Os navegadores só liberam áudio depois de uma interação, e o painel escolhe uma voz em português quando o sistema tem uma instalada.

Outros comandos do frontend:

| Comando | O que faz |
|---|---|
| `npm run build` | Gera a versão de produção na pasta `dist/` |
| `npm run preview` | Serve localmente a versão gerada pelo build |

### Frontend e backend juntos

Use dois terminais.

**Terminal 1: backend**

```bash
cd backend
cp .env.example .env        # no Windows (cmd): copy .env.example .env
npm install
npm run db:init             # cria o banco e os dados iniciais (primeira vez)
npm run dev
```

Confira se a API e o banco respondem:

```bash
curl http://localhost:3001/api/health
```

**Terminal 2: frontend**

Crie `frontend/.env` com `VITE_USE_MOCK=false` e rode:

```bash
cd frontend
npm install
npm run dev
```

Comandos do backend:

| Comando | O que faz |
|---|---|
| `npm run dev` | Inicia a API com reinício automático (`nodemon`) |
| `npm start` | Inicia a API normalmente |
| `npm run db:init` | Cria o banco (no MySQL, executa o `schema.sql`) e insere tipos de senha, guichês e usuários de demonstração. Pode ser repetido sem duplicar dados |

> O `npm run db:init` também redefine a senha dos usuários de demonstração para `123456`.

Em produção, gere o frontend com `npm run build`, sirva a pasta `dist/` e encaminhe o caminho `/api` para o backend. O proxy do Vite só existe em desenvolvimento.

## Usuários de demonstração

Criados pelo `npm run db:init` e também disponíveis no modo de simulação:

| Perfil | Matrícula | E-mail | Senha |
|---|---|---|---|
| Atendente | `1001` | `atendente@nassautickets.com` | `123456` |
| Gestor | `1000` | `gestor@nassautickets.com` | `123456` |

O login aceita e-mail ou matrícula. O `db:init` também cria os guichês 01 a 04.

> **Atenção:** esses usuários e a senha `123456` servem apenas para desenvolvimento e demonstração. Antes de qualquer uso real, cadastre usuários próprios na tela de Cadastros, desative os de demonstração e defina um `JWT_SECRET` forte.

## Modo de simulação (mock)

Com `VITE_USE_MOCK` diferente de `false` (o padrão), todas as telas funcionam com uma API simulada dentro do navegador. Os dados ficam no `localStorage` e são compartilhados entre as abas, então dá para testar o ciclo completo em um só computador: emitir uma senha no totem, chamar no guichê, ver o painel atualizar e conferir tudo nos relatórios. O modo simulado numera as senhas no padrão `YYMMDD-PPSQ`, reinicia a sequência a cada dia e não aplica o horário real do expediente, então dá para testar a qualquer hora.

Enquanto ninguém opera o guichê, o painel simula chamadas sozinho (uma a cada 10 segundos). Assim que alguém usa a tela do guichê, o painel passa a seguir o guichê. Para zerar os dados simulados, limpe os dados do site (armazenamento local) no navegador.

Para ver situações especiais, acrescente `?simular=` ao endereço da tela:

| Tela | Parâmetro | O que simula |
|---|---|---|
| Totem | `?simular=fechado` | Fora do expediente |
| Totem | `?simular=erro` | Falha ao emitir a senha |
| Totem | `?simular=offline` | Backend fora do ar |
| Totem | `?simular=lento` | Emissão que demora 3 segundos |
| Totem | `?simular=limite` | Bloqueio por emissões repetidas |
| Painel | `?simular=fechado` | Fora do expediente |
| Painel | `?simular=vazio` | Nenhuma senha chamada ainda no dia |
| Painel | `?simular=offline` | Backend fora do ar |
| Painel | `?simular=lento` | Respostas que demoram 3 segundos |
| Painel | `?simular=rapido` | Uma chamada nova a cada 4 segundos (bom para testar o som) |
| Painel | `?simular=rechamada` | Rechamadas frequentes, com "Última chamada" |

Exemplo: <http://localhost:5173/painel?simular=rechamada>.

## API do backend

URL base em desenvolvimento: `http://localhost:3001/api`. As requisições e as respostas são em JSON.

- **Autenticação:** as rotas restritas exigem o cabeçalho `Authorization: Bearer <token>`, com o token devolvido por `POST /api/auth/login`.
- **Erros:** têm o formato `{ "erro": "mensagem", "code": "CODIGO" }`. O campo `code` aparece nos erros de regra de negócio e de autenticação.
- **Validação:** os corpos das requisições são validados com `zod`. Dados inválidos retornam `400`.

### Resumo das rotas

| Grupo | Método | Rota | Acesso | Descrição |
|---|---|---|---|---|
| Sistema | `GET` | `/api/health` | Público | Verifica se a API e o banco respondem |
| Totem e painel | `GET` | `/api/status` | Público | Informa se o atendimento está aberto |
| Totem e painel | `POST` | `/api/tickets` | Público | Emite uma senha |
| Totem e painel | `GET` | `/api/calls` | Público | Chamada atual e histórico do dia |
| Autenticação | `POST` | `/api/auth/login` | Público | Entra com e-mail ou matrícula e senha |
| Autenticação | `GET` | `/api/auth/me` | Autenticado | Dados da sessão e guichês ativos |
| Autenticação | `GET` | `/api/desks` | Autenticado | Lista os guichês ativos |
| Guichê | `GET` | `/api/desk/state` | Autenticado | Senha em atendimento do usuário e tamanho da fila por tipo |
| Guichê | `POST` | `/api/desk/call-next` | Autenticado | Chama a próxima senha da fila |
| Guichê | `POST` | `/api/desk/tickets/:id/recall` | Autenticado | Chama a senha novamente |
| Guichê | `POST` | `/api/desk/tickets/:id/start` | Autenticado | Inicia o atendimento |
| Guichê | `POST` | `/api/desk/tickets/:id/finish` | Autenticado | Finaliza o atendimento |
| Guichê | `POST` | `/api/desk/tickets/:id/no-show` | Autenticado | Registra que o cliente não compareceu |
| Relatórios | `GET` | `/api/reports/summary` | Autenticado | Relatório diário ou mensal, com auditoria |
| Cadastros | `GET` `POST` | `/api/admin/users` | Gestor | Lista e cria usuários |
| Cadastros | `PUT` | `/api/admin/users/:id` | Gestor | Edita um usuário |
| Cadastros | `PATCH` | `/api/admin/users/:id/status` | Gestor | Ativa ou desativa um usuário |
| Cadastros | `GET` `POST` | `/api/admin/desks` | Gestor | Lista e cria guichês |
| Cadastros | `PUT` | `/api/admin/desks/:id` | Gestor | Edita um guichê |
| Cadastros | `PATCH` | `/api/admin/desks/:id/status` | Gestor | Ativa ou desativa um guichê |
| Cadastros | `GET` | `/api/admin/ticket-types` | Gestor | Lista os tipos de senha |
| Cadastros | `PUT` | `/api/admin/ticket-types/:code` | Gestor | Edita um tipo de senha |
| Cadastros | `POST` | `/api/admin/discard-pending` | Gestor | Descarta as senhas pendentes |

### Rotas públicas

**`GET /api/health`**

```json
{ "status": "ok", "database": "sqlite", "test": 2 }
```

O campo `database` informa o banco em uso (`sqlite` ou `mysql`). Se o banco não responder, a API devolve status `500` com `{ "status": "erro", "message": "..." }`.

**`GET /api/status`**

```json
{ "open": true }
```

**`POST /api/tickets`**

```bash
curl -X POST http://localhost:3001/api/tickets \
  -H "Content-Type: application/json" \
  -d '{ "type": "SG" }'
```

O campo do tipo pode ser `type` ou `tipo_codigo`. Resposta de sucesso (`201`):

```json
{
  "id": 1,
  "number": "261201-SG001",
  "type": "SG",
  "status": "AGUARDANDO",
  "issuedAt": "2026-12-01T10:15:00.000Z"
}
```

| Status | Código | Quando acontece |
|---|---|---|
| `201` | | Senha emitida |
| `400` | | O tipo não foi enviado ou é inválido |
| `403` | `CLOSED` | Fora do expediente (7h às 17h) |
| `404` | | O tipo de senha não existe no banco |
| `429` | `RATE_LIMITED` | O mesmo totem tentou emitir antes do intervalo mínimo. A resposta traz `retryAfter` (em segundos) e o cabeçalho `Retry-After` |
| `500` | | Erro interno ou banco indisponível |

A emissão roda dentro de uma transação. A linha da sequência diária do tipo é travada com `SELECT ... FOR UPDATE`, o que evita números repetidos quando dois totens emitem ao mesmo tempo. O limite de emissões identifica o totem pelo cabeçalho `X-Totem-Client` (enviado pelo frontend) ou, na falta dele, pelo IP.

**`GET /api/calls?limit=5`**

Devolve a chamada mais recente (`current`) e as anteriores do dia (`history`). O `limit` define quantas chamadas anteriores vêm no histórico, de 1 a 20 (padrão 5). Quando ainda não houve chamada no dia, `current` é `null`.

```json
{
  "current": {
    "id": 12,
    "number": "261201-SP002",
    "type": "SP",
    "desk": 2,
    "calledAt": "2026-12-01T10:20:00.000Z",
    "status": "CHAMADA",
    "isRecall": false
  },
  "history": []
}
```

### Autenticação

**`POST /api/auth/login`**

```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "identifier": "1001", "password": "123456" }'
```

Resposta de sucesso (`200`):

```json
{
  "token": "eyJhbGciOi...",
  "user": {
    "id": 2,
    "name": "Atendente Guichê",
    "registration": "1001",
    "email": "atendente@nassautickets.com",
    "role": "ATENDENTE"
  },
  "desks": [
    { "id": 1, "number": 1, "label": "Guichê 01", "attendantId": null }
  ]
}
```

Credenciais erradas retornam `401` com o código `INVALID_CREDENTIALS`. Usuários desativados não conseguem entrar. Um token ausente, inválido ou expirado retorna `401` com o código `UNAUTHORIZED`, e uma rota restrita acessada sem permissão retorna `403` com o código `FORBIDDEN`.

### Guichê

Todas as rotas abaixo exigem login e agem sobre as senhas do usuário autenticado.

**`POST /api/desk/call-next`** recebe o guichê em uso e devolve a senha chamada, a senha em atendimento e o resumo da fila:

```bash
curl -X POST http://localhost:3001/api/desk/call-next \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "deskId": 1 }'
```

```json
{
  "ticket": { "id": 7, "number": "261201-SP001", "type": "SP", "status": "CHAMADA", "desk": 1, "callCount": 1 },
  "activeTicket": { "id": 7, "number": "261201-SP001", "type": "SP", "status": "CHAMADA", "desk": 1, "callCount": 1 },
  "queueSummary": { "SP": 0, "SE": 1, "SG": 3, "total": 4 }
}
```

(O objeto da senha traz ainda `deskId`, `isRecall`, `issuedAt`, `calledAt`, `startedAt` e `finishedAt`, omitidos acima.)

As ações sobre uma senha respondem com o mesmo formato e só são aceitas a partir de certos estados:

| Rota | Estado de origem | Estado de destino |
|---|---|---|
| `/recall` | `CHAMADA` | `CHAMADA_NOVAMENTE` |
| `/start` | `CHAMADA` ou `CHAMADA_NOVAMENTE` | `EM_ATENDIMENTO` |
| `/finish` | `EM_ATENDIMENTO` | `ATENDIDA` |
| `/no-show` | `CHAMADA_NOVAMENTE` | `NAO_COMPARECEU` |

Erros de regra de negócio do guichê:

| Status | Código | Quando acontece |
|---|---|---|
| `404` | `DESK_NOT_FOUND` | O guichê não existe ou está inativo |
| `404` | `QUEUE_EMPTY` | Não há senhas aguardando |
| `404` | `TICKET_NOT_FOUND` | A senha não existe |
| `403` | `FORBIDDEN` | A senha está vinculada a outro atendente |
| `409` | `ACTIVE_TICKET_EXISTS` | O atendente ainda tem uma senha em andamento |
| `409` | `INVALID_STATE` | A ação não é permitida no estado atual da senha |

A chamada da próxima senha usa `SELECT ... FOR UPDATE SKIP LOCKED` dentro de uma transação, então dois guichês que clicam ao mesmo tempo recebem senhas diferentes. Cada passo grava um evento em `auditoria_chamadas`.

### Relatórios

**`GET /api/reports/summary`**

| Parâmetro | Valores | Descrição |
|---|---|---|
| `mode` | `daily` (padrão) ou `monthly` | Período do relatório |
| `date` | `AAAA-MM-DD` | Dia do relatório diário |
| `month` | `AAAA-MM` | Mês do relatório mensal |
| `type` | `SP`, `SE` ou `SG` | Filtra a lista de senhas por tipo |
| `status` | Qualquer estado da senha | Filtra a lista de senhas por estado |

A resposta traz `period`, `summary` (totais, atendidas, não comparecimentos, descartadas, taxas de atendimento e de não comparecimento, tempo médio de espera e de atendimento), `byType`, `byAttendant`, `timeline`, `tickets` e `audit`.

### Cadastros

Todas as rotas `/api/admin/*` exigem o perfil `GESTOR`. Regras de destaque:

- Matrícula e e-mail de usuário não podem repetir (`409`: `DUPLICATE_REGISTRATION` e `DUPLICATE_EMAIL`).
- O número do guichê não pode repetir (`409`: `DUPLICATE_DESK`).
- O gestor não pode desativar o próprio usuário (`400`: `SELF_DEACTIVATE`).
- A senha de um usuário tem no mínimo 6 caracteres e é guardada somente como hash.
- `POST /api/admin/discard-pending` marca como `DESCARTADA` as senhas ainda aguardando, do dia e de dias anteriores, grava a auditoria e devolve `{ "discardedCount": 0 }` com o total descartado.

## Requisitos não funcionais

| Aspecto | Como está tratado |
|---|---|
| Segurança | `helmet` nos cabeçalhos HTTP, CORS restrito à origem do frontend, consultas SQL parametrizadas e variáveis sensíveis em `.env` (fora do Git). Senhas guardadas com `scrypt` e sal, comparadas em tempo constante. Login com token JWT, rotas de cadastro exclusivas do perfil gestor, validação dos dados com `zod` e limite de emissões no totem. |
| Disponibilidade | O frontend limita cada requisição a 8 segundos e mostra mensagens claras em caso de falha ou fora do expediente. O painel mantém a última chamada na tela, com aviso, quando a conexão cai. A rota `/api/health` permite monitorar a API e o banco. |
| Concorrência | A emissão usa transação com `SELECT ... FOR UPDATE` na sequência diária. A chamada da próxima senha usa `FOR UPDATE SKIP LOCKED`, e as mudanças de estado travam a linha da senha. No SQLite, o adaptador remove essas cláusulas e usa uma única conexão local com `BEGIN IMMEDIATE`, que serializa as gravações. Para validar o comportamento sob carga real, use o MySQL. |
| Auditoria | A tabela `auditoria_chamadas` registra senha, atendente, guichê, tipo de evento e horário de cada etapa. A consulta é feita na tela de Relatórios. |
| Desempenho | O painel consulta a API a cada 2 segundos, sem empilhar requisições quando o backend está lento. Os relatórios calculam o tempo médio de espera e de atendimento. |
| LGPD | O cliente é anônimo: o totem não pede nem guarda dados pessoais. Dos usuários do sistema ficam apenas nome, matrícula, e-mail e o hash da senha. O detalhamento completo está em [`docs/requirements/lgpd-e-acessibilidade.md`](docs/requirements/lgpd-e-acessibilidade.md). |
| Acessibilidade | Fonte de alta legibilidade, botões grandes, contraste alto, foco visível, navegação por teclado, anúncio para leitores de tela, respeito à opção "reduzir movimento" e chamada por áudio e visual no painel. |

## Branches e fluxo de trabalho

| Branch | Finalidade |
|---|---|
| `main` | Versão estável. Hoje reúne o projeto completo. |
| `dev` | Integração e desenvolvimento. Recebe as branches de funcionalidade. |
| `atendimento` | Funcionalidade: totem e atendimento ao público. |
| `painel` | Funcionalidade: painel de chamadas e página inicial. |
| `guiche-auth-db` | Funcionalidade: login, guichê, banco de dados, cadastros e relatórios. Integrada na `main` pelo Pull Request #2. |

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

> **Nota:** como o Pull Request #2 entrou direto na `main`, a `dev` ficou atrás dela. Antes de abrir novas branches, atualize a `dev` com `git checkout dev && git merge main && git push`.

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
- [x] Totem do cliente, com trava contra emissões repetidas e tratamento de falhas
- [x] Painel de chamadas, com áudio, "Última chamada" e tratamento de falhas
- [x] Backend: Express, pool de conexões, `GET /api/health` e emissão de senha com sequência diária e transação
- [x] Rotas públicas alinhadas ao frontend (`/api/tickets`, `/api/status` e `/api/calls`) e modo simulado desligável
- [x] Login do atendente e do gestor, com JWT e senhas com `scrypt`
- [x] Tela do guichê: chamar a próxima senha, iniciar, finalizar, chamar novamente e registrar não comparecimento
- [x] Fila com prioridade e controle de concorrência na chamada da próxima senha
- [x] Máquina de estados, abandono após duas chamadas e descarte das senhas pendentes
- [x] Cadastros do gestor: atendentes e gestores, guichês e tipos de senha
- [x] Relatórios diário e mensal, tempo médio de espera e de atendimento, auditoria, exportação em CSV e impressão
- [x] Banco de dados com SQLite para desenvolvimento, MySQL 8.0 e script de inicialização
- [x] Artefatos de documentação em `docs/` (requisitos, MER, UML, mockups e identidade visual)
- [ ] Testes das regras de negócio, da API e das telas
- [ ] Descarte automático das senhas pendentes ao fim do expediente (hoje acontece ao iniciar o dia seguinte ou pela ação do gestor)
- [ ] Definir quem pode consultar os relatórios e aplicar a regra no backend (hoje, qualquer usuário autenticado)
- [ ] Remover a dependência `bcrypt`, que não é mais usada, e atualizar o comentário do `seed.sql`
- [ ] Sincronizar a `dev` com a `main` e voltar a integrar as funcionalidades pela `dev`
- [ ] Substituir o texto padrão do Vite em `frontend/README.md`

## Documentação

Os artefatos de engenharia de software estão organizados em [`docs/`](docs/README.md):

| Pasta | Artefatos principais |
|---|---|
| [`docs/branding/`](docs/branding/identidade-visual.md) | Guia de identidade visual, paleta cromática com contraste WCAG, tipografia acessível e ativos vetoriais (`logo-nassautickets.svg`, `paleta-cores.svg`) |
| [`docs/mer/`](docs/mer/mer.md) | Modelo Entidade-Relacionamento (`erDiagram`), dicionário de dados das 6 tabelas, índices e script DDL [`schema.sql`](docs/mer/schema.sql) |
| [`docs/mockups/`](docs/mockups/prototipos-telas.md) | Fluxo de navegação e protótipos vetoriais do Totem, Painel de Chamadas, Guichê, Cadastros e Relatórios |
| [`docs/models/`](docs/models/arquitetura.md) e [`docs/models/uml/`](docs/models/uml/01-casos-de-uso.md) | Arquitetura em camadas e diagramas UML: Casos de Uso, Classes, Sequência (concorrência `SKIP LOCKED`), Máquina de Estados e Atividades |
| [`docs/requirements/`](docs/requirements/requisitos-funcionais.md) | Requisitos funcionais (`RF01`–`RF26`), [regras de negócio](docs/requirements/regras-de-negocio.md) (`RN01`–`RN13`), [requisitos não funcionais](docs/requirements/requisitos-nao-funcionais.md) (segurança, disponibilidade, auditoria, desempenho e concorrência) e [LGPD e acessibilidade](docs/requirements/lgpd-e-acessibilidade.md) |

                    
## Licença

Distribuído sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE) para mais informações.
