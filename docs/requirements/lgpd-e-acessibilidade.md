# Conformidade Legal: LGPD e Acessibilidade

Em atendimento às exigências normativas da especificação do projeto, este documento detalha como o **nassauTickets** observa a **Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 — LGPD)** e a **Legislação Brasileira de Acessibilidade (Lei nº 13.146/2015 — LBI, diretrizes eMAG e WCAG 2.1 nível AA)** no contexto de um Laboratório de Análises Clínicas.

---

## 1. Proteção de Dados e Privacidade (LGPD)

Em ambientes de saúde e análises clínicas, dados relativos a exames e condições médicas ou de prioridade legal podem constituir **dados pessoais sensíveis** (art. 5º, II e art. 11 da LGPD) se vinculados a uma pessoa natural identificada ou identificável. O **nassauTickets** foi projetado sob o princípio de ***Privacy by Design* e *Privacy by Default*** (art. 46, § 2º).

### 1.1. Anonimato Integral do Paciente / Cliente (`AC`)
- **Zero coleta de dados pessoais no Totem e no Painel:** o cliente solicita sua senha (`SP`, `SE` ou `SG`) sem informar nome, CPF, data de nascimento, telefone, convênio ou tipo de exame.
- **Desvinculação de identidade na chamada:** o painel de TV e o anúncio por voz utilizam exclusivamente o código impessoal `YYMMDD-PPSQ` (ex.: `SP002`), evitando expor o nome do paciente na sala de espera do laboratório.
- **Não exposição do motivo específico da prioridade:** a categoria `SP` agrupa todas as hipóteses legais (idosos, gestantes, PcD, etc.) sob um único rótulo genérico, sem registrar qual condição específica motivou o atendimento prioritário.

### 1.2. Tratamento Mínimo de Dados de Colaboradores (`AA` e `GESTOR`)

Os únicos dados pessoais armazenados pelo sistema referem-se aos operadores internos da área restrita (tabela `usuarios`), observando estritamente os princípios do **art. 6º da LGPD**:

| Princípio LGPD | Aplicação no `nassauTickets` |
|---|---|
| **Finalidade e Adequação** | Os dados destinam-se exclusivamente à autenticação de acesso ao guichê/gestão e à responsabilização operacional nos relatórios de auditoria de atendimento. |
| **Necessidade (Minimização)** | Coletam-se apenas `nome`, `matricula` funcional, `email` corporativo e `senha_hash`. Não são coletados endereço, CPF, documentos pessoais ou biometria. |
| **Base Legal (art. 7º)** | Execução de contrato de trabalho/procedimentos operacionais internos (art. 7º, V) e legítimo interesse do controlador para auditoria de qualidade do serviço (art. 7º, IX). |
| **Segurança e Prevenção** | Senhas criptografadas com `scrypt` + sal aleatório, tráfego autenticado via Bearer JWT, controle de acesso estrito (`requireRole('GESTOR')`) e consultas parametrizadas. |
| **Retenção e Descarte Lógico** | Quando um colaborador deixa a operação, sua conta é inativada (`ativo = 0`), bloqueando imediatamente novos logins sem corromper o histórico estatístico de atendimentos passados (`ON DELETE SET NULL` nas chaves estrangeiras caso haja expurgo definitivo). |

---

## 2. Acessibilidade Digital e Inclusão (LBI / WCAG 2.1 AA)

Um laboratório de análises clínicas recebe diariamente idosos, gestantes, pessoas com baixa visão, pessoas com deficiência auditiva, visual ou motora e pacientes em jejum. Por isso, a acessibilidade foi tratada como requisito estrutural da interface desde a base CSS (`frontend/src/styles/global.css`).

### 2.1. Acessibilidade Visual e Baixa Visão
- **Fonte especializada para baixa visão:** todo o sistema utiliza a família tipográfica **Atkinson Hyperlegible** (desenvolvida pelo *Braille Institute*) e **Atkinson Hyperlegible Mono**, projetadas com formas distintas entre caracteres ambíguos (`0` vs `O`, `1` vs `l` vs `I`, `8` vs `B`) para facilitar a leitura rápida à distância.
- **Escala tipográfica fluida:** o tamanho base adapta-se à tela com `clamp(18px, calc(14px + 0.8vw), 28px)`, garantindo letras grandes tanto em totens *touchscreen* quanto em TVs de recepção.
- **Alto contraste cromático (WCAG AA/AAA):**
  - Texto principal `#10292c` sobre fundo `#ffffff` (~15,1:1 — nível AAA) e sobre `#e9f0ef` (~12,9:1 — nível AAA);
  - Cores das categorias (`--sp: #5b3fb0`, `--sg: #1f63a8`, `--se: #14724a`) escolhidas com luminância escura suficiente para texto branco legível (> 5,5:1).
- **Independência de cor (WCAG 1.4.1):** nenhuma informação depende apenas da cor. Toda senha exibe simultaneamente **cor da faixa + sigla em caixa alta (`SP`, `SE`, `SG`) + rótulo descritivo** (*Prioritária*, *Retirada de exames*, *Geral*) e selo textual explícito **"Última chamada"** nas rechamadas.

### 2.2. Acessibilidade Auditiva e Multimodalidade Sensorial
- **Duplo canal no Painel de Chamadas:**
  - **Pessoas cegas ou com baixa visão severa** contam com sinal sonoro (*chime* gerado via Web Audio API) seguido da locução em português via Web Speech API anunciando prioridade, letras soletradas, número sequencial e guichê (ex.: *"Última chamada! Senha Prioritária, S P 2, guichê 1"*).
  - **Pessoas surdas ou ensurdecidas** contam com destaque visual de alto contraste na chamada atual, indicação explícita do número do guichê em dois dígitos (`01`) e histórico permanente das últimas 5 chamadas.

### 2.3. Acessibilidade Motora, Cognitiva e Tecnologias Assistivas
- **Alvos de toque amplos (WCAG 2.5.5):** botões principais possuem altura mínima de `4rem` (~72 px em telas padrão) e `touch-action: manipulation`, facilitando o toque por pessoas com tremores ou mobilidade reduzida nos membros superiores.
- **Navegação integral por teclado:** todos os controles interativos possuem indicador de foco de alta visibilidade (`outline: 0.25rem solid var(--ink)` em `:focus-visible`).
- **Leitores de tela (NVDA / VoiceOver / Orca):** uso de HTML semântico (`<main>`, `<header>`, `<nav>`, `<section aria-labelledby>`, `role="tablist"`, `aria-selected`, `aria-current="page"`), regiões vivas (`role="alert"`, `role="status"`, `aria-live="polite"`) e classe utilitária `.sr-only` para descrições contextuais.
- **Respeito à sensibilidade vestibular:** animações visuais respeitam a preferência do sistema operacional `@media (prefers-reduced-motion: reduce)`.
- **Linguagem simples e previsível:** textos curtos, diretos e sem jargões técnicos nas telas públicas do totem e do painel.
