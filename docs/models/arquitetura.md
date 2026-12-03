# Modelo Arquitetural do Sistema

Este documento descreve a arquitetura de software do **nassauTickets**, a divisão de responsabilidades entre camadas, a topologia dos terminais no laboratório e o padrão de desacoplamento adotado entre frontend e backend.

---

## 1. Visão Geral em Camadas

O sistema adota uma arquitetura **Cliente-Servidor em três camadas** comunicando-se via HTTP/JSON sobre padrão REST:

```mermaid
flowchart TB
    subgraph Terminais["Terminais da Recepção e Retaguarda"]
        T1["Totem Touchscreen (/totem) - AC Anônimo"]
        T2["Smart TV Recepção (/painel) - Público + Áudio"]
        T3["Estação do Guichê (/guiche) - AA Autenticado"]
        T4["Estação da Gestão (/cadastros, /relatorios) - Gestor"]
    end

    subgraph Frontend["Camada de Apresentação · React 19 + Vite 8"]
        Pages["Pages & Components (JSX + CSS Acessível)"]
        Hooks["Custom Hooks (useAuth, useCalls, useAnnouncer, useCountdown)"]
        Facade["Service Facades (*Api.js)"]
        HttpImpl["Cliente HTTP REST (http*Api.js + AbortController)"]
        MockImpl["Simulador Local (mock*Api.js + localStorage)"]
    end

    subgraph Backend["Agente Sistema (AS) · Node.js 22 LTS + Express 5"]
        Security["Middlewares (helmet, cors, rateLimit, JWT auth, requireRole)"]
        Controllers["Controllers + Validação Zod"]
        Services["Domain Services (queueService, adminService, reportService)"]
        DbLayer["Camada de Dados (mysql2 Pool / sqliteAdapter)"]
    end

    subgraph Storage["Persistência Relacional"]
        MySQL[("MySQL 8.0 InnoDB - Produção")]
        SQLite[("SQLite WAL - Desenvolvimento Local")]
    end

    T1 & T2 & T3 & T4 --> Pages
    Pages --> Hooks --> Facade
    Facade -->|"VITE_USE_MOCK=false"| HttpImpl
    Facade -->|"VITE_USE_MOCK=true"| MockImpl
    HttpImpl -->|"JSON + Bearer JWT"| Security
    Security --> Controllers --> Services --> DbLayer
    DbLayer --> MySQL
    DbLayer -.->|"Fallback dev sem Docker"| SQLite
```

---

## 2. Responsabilidades por Camada

### 2.1. Camada de Apresentação (`frontend/`)
Construída como uma *Single Page Application* (SPA) em **React 19** sem bibliotecas externas pesadas de UI ou roteamento:
- **`pages/`**: reúne as 7 telas do sistema (`HomePage`, `TotemPage`, `PainelPage`, `LoginPage`, `GuichePage`, `CadastrosPage`, `RelatoriosPage`).
- **`components/`**: componentes puros e reutilizáveis orientados por `props` (`TicketTypeButton`, `TicketCard`, `CurrentCall`, `CallHistory`, `RestrictedHeader`, `Clock`, `SoundToggle`, `StatusMessage`).
- **`hooks/`**: encapsulam efeitos temporais e APIs nativas do navegador (`useAnnouncer` para Web Audio + Web Speech API, `useCalls` para *polling* resiliente, `useCountdown`, `useEmitCooldown`, `useClock`, `useAuth`).
- **`services/` (Padrão *Adapter / Facade*)**: cada domínio expõe uma fachada (`ticketsApi`, `callsApi`, `authApi`, `deskApi`, `adminApi`, `reportsApi`) que seleciona em tempo de inicialização entre a implementação REST real (`http*Api.js`) e o motor simulado no navegador (`mock*Api.js`). Isso permite demonstrar e avaliar 100% da interface mesmo em máquinas sem MySQL instalado.

### 2.2. Camada de Aplicação e Domínio (`backend/`)
Implementada em **Node.js 22 LTS** com **Express 5** (que captura rejeições de funções `async` nativamente):
- **`middlewares/`**: aplica cabeçalhos `helmet`, CORS, *rate limiting* no totem (`rateLimit.js`) e autenticação/autorização RBAC via JWT (`auth.js`).
- **`controllers/`**: valida entradas com esquemas declarativos `zod`, invoca os serviços de domínio e traduz `DomainError` em respostas HTTP padronizadas (`400`, `401`, `403`, `404`, `409`, `429`).
- **`services/`**: concentra as regras de negócio puras — fila com alternância `[SP] -> [SE|SG]`, máquina de estados transacional (`queueService.js`), regras administrativas (`adminService.js`) e consolidação estatística de TMA/TME e auditoria (`reportService.js`).

### 2.3. Camada de Persistência (`backend/database/` e `backend/src/config/`)
- **Produção / Homologação:** **MySQL 8.0** com motor transacional InnoDB, chaves estrangeiras e bloqueios de linha `SELECT ... FOR UPDATE` e `FOR UPDATE SKIP LOCKED`.
- **Desenvolvimento rápido:** adaptador nativo `node:sqlite` (`sqliteAdapter.js`) que traduz automaticamente cláusulas específicas do MySQL e opera em modo `WAL` com transações `BEGIN IMMEDIATE`.

---

## 3. Índice dos Diagramas UML

Os modelos comportamentais e estruturais detalhados encontram-se em [`docs/models/uml/`](./uml/):

1. [Diagrama e Especificação de Casos de Uso](./uml/01-casos-de-uso.md)
2. [Diagrama de Classes UML](./uml/02-diagrama-classes.md)
3. [Diagramas de Sequência UML](./uml/03-diagramas-sequencia.md)
4. [Máquina de Estados e Diagrama de Atividades](./uml/04-maquina-estados-atividades.md)
