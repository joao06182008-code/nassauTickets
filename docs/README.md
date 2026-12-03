# Documentação Técnica — nassauTickets

Bem-vindo ao diretório central de engenharia de software e documentação do **nassauTickets** (*Sistema de Controle de Atendimento para Laboratório de Análises Clínicas*).

A organização abaixo segue rigorosamente a estrutura de diretórios definida na especificação da disciplina:

---

## Sumário dos Artefatos

### 1. Identidade Visual (`docs/branding/`)
- [`branding/identidade-visual.md`](./branding/identidade-visual.md) — Conceito visual inspirado nos tubos de coleta laboratorial, paleta cromática com taxas de contraste WCAG AA/AAA, tipografia acessível (*Atkinson Hyperlegible*) e identidade sonora.
- [`branding/logo-nassautickets.svg`](./branding/logo-nassautickets.svg) e [`branding/paleta-cores.svg`](./branding/paleta-cores.svg) — Ativos vetoriais oficiais.

### 2. Modelo Entidade-Relacionamento (`docs/mer/`)
- [`mer/mer.md`](./mer/mer.md) — Diagrama Entidade-Relacionamento (`erDiagram`), cardinalidades, decisões de modelagem para concorrência/auditoria, dicionário de dados completo das 6 tabelas e índices de desempenho.
- [`mer/schema.sql`](./mer/schema.sql) — Script DDL de criação do esquema e carga inicial para MySQL 8.0.

### 3. Mockups e Protótipos (`docs/mockups/`)
- [`mockups/prototipos-telas.md`](./mockups/prototipos-telas.md) — Fluxo de navegação e protótipos visuais vetoriais do Totem (`01-totem-cliente.svg`), Painel de Chamadas (`02-painel-chamadas.svg`), Guichê (`03-guiche-atendente.svg`) e Cadastros/Relatórios (`04-cadastros-relatorios.svg`).

### 4. Arquitetura e Diagramas UML (`docs/models/` e `docs/models/uml/`)
- [`models/arquitetura.md`](./models/arquitetura.md) — Arquitetura em 3 camadas, topologia dos terminais e padrão *Facade/Adapter* (HTTP REST vs. Mock Local).
- [`models/uml/01-casos-de-uso.md`](./models/uml/01-casos-de-uso.md) — Diagrama de Casos de Uso (`AC`, `AA`, `Gestor`, `AS`) e especificações detalhadas (`UC01` a `UC10`).
- [`models/uml/02-diagrama-classes.md`](./models/uml/02-diagrama-classes.md) — Diagrama de Classes UML das entidades, enumerações e serviços de domínio.
- [`models/uml/03-diagramas-sequencia.md`](./models/uml/03-diagramas-sequencia.md) — Diagramas de Sequência de emissão transacional, chamada concorrente (`SKIP LOCKED`) e rechamada/abandono.
- [`models/uml/04-maquina-estados-atividades.md`](./models/uml/04-maquina-estados-atividades.md) — Máquina de Estados completa da senha e Diagrama de Atividades da regra `[SP] -> [SE|SG]`.

### 5. Engenharia de Requisitos e Conformidade (`docs/requirements/`)
- [`requirements/requisitos-funcionais.md`](./requirements/requisitos-funcionais.md) — Agentes, perfis, catálogo `RF01`–`RF26` e matriz de rastreabilidade com o código-fonte.
- [`requirements/regras-de-negocio.md`](./requirements/regras-de-negocio.md) — Regras `RN01`–`RN13` (tempos médios de referência, formato `YYMMDD-PPSQ`, alternância de fila, expediente 7h–17h, rechamada e relatórios).
- [`requirements/requisitos-nao-funcionais.md`](./requirements/requisitos-nao-funcionais.md) — Requisitos `RNF01`–`RNF18` cobrindo segurança, concorrência, disponibilidade/recuperação de desastres, auditoria e desempenho.
- [`requirements/lgpd-e-acessibilidade.md`](./requirements/lgpd-e-acessibilidade.md) — Adequação à LGPD (*Privacy by Design* e anonimato do paciente) e acessibilidade digital/sensorial (LBI e WCAG 2.1 AA).
