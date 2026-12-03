# Mockups, Protótipos e Fluxo de Telas

Este documento apresenta os protótipos visuais das interfaces do **nassauTickets**, o mapa de navegação entre áreas públicas e restritas e o comportamento visual previsto para estados especiais e falhas.

---

## 1. Mapa de Navegação das Telas

```mermaid
flowchart TB
    Home["/ · Central de Acesso"]

    subgraph Publico["Acesso Público (Sem Login)"]
        Totem["/totem · Totem do Cliente<br/>Emitir SP, SG ou SE"]
        Painel["/painel · Painel de Chamadas<br/>Atual + 5 últimas + Áudio"]
    end

    subgraph Restrito["Área Restrita (Com Login JWT)"]
        Login["/login · Autenticação<br/>Matrícula ou E-mail + Senha"]
        Guiche["/guiche · Operação do Guichê<br/>Chamar, Rechamar, Iniciar, Finalizar"]
        Relatorios["/relatorios · Relatórios e Auditoria<br/>Diário, Mensal, TMA/TME, CSV"]
        Cadastros["/cadastros · Cadastros Administrativos<br/>Somente Gestor (Usuários, Guichês, Tipos)"]
    end

    Home --> Totem
    Home --> Painel
    Home --> Login
    Login -->|"ATENDENTE ou GESTOR"| Guiche
    Login -->|"ATENDENTE ou GESTOR"| Relatorios
    Login -->|"Somente GESTOR"| Cadastros
    Guiche <--> Relatorios
    Guiche <--> Cadastros
    Relatorios <--> Cadastros
```

---

## 2. Totem do Cliente (`/totem`)

Projetado para uso em pé em terminal *touchscreen* na entrada do laboratório. Possui botões largos com código, nome e descrição de cada prioridade (`SP`, `SG`, `SE`), sem qualquer solicitação de dados pessoais. Após o toque, exibe o comprovante temporizado por 20 segundos.

![Mockup Totem do Cliente](./01-totem-cliente.svg)

**Estados contemplados na implementação (`TotemPage.jsx`):**
- **Disponível:** grade com os três botões de emissão e trava anti-repetição (*cooldown* de 8s).
- **Comprovante emitido:** cartão destacado na cor da categoria com contagem regressiva automática.
- **Fora do expediente (`7h às 17h`):** tela informativa bloqueando emissões fora do horário.
- **Indisponível / Erro de rede:** aviso claro (`StatusMessage`) com botão de nova tentativa.

---

## 3. Painel de Chamadas (`/painel`)

Projetado para exibição contínua em Smart TV na recepção. Destaca a senha chamada mais recentemente e o número do guichê em dois dígitos (`01`), acompanhados da lista das **5 últimas senhas chamadas** (nunca exibe a próxima senha da fila).

![Mockup Painel de Chamadas](./02-painel-chamadas.svg)

**Estados contemplados na implementação (`PainelPage.jsx`):**
- **Chamada normal (`CHAMADA`):** sinal sonoro + leitura vocalizada da senha e guichê.
- **Rechamada (`CHAMADA_NOVAMENTE`):** selo âmbar **"Última chamada"** e locução iniciada por *"Última chamada!"*.
- **Aguardando primeira chamada do dia:** mensagem neutra de expediente aberto sem chamadas realizadas.
- **Recuperação de falha:** caso a API falhe temporariamente, mantém a última senha visível na TV e apresenta barra de aviso discreta até a reconexão automática.

---

## 4. Operação do Guichê (`/guiche`)

Estação de trabalho do Agente Atendente (`AA`). Exibe em tempo real a fila aguardando por categoria (`SP`, `SG`, `SE`), permite selecionar o guichê ativo e apresenta apenas as ações permitidas pelo estado atual da senha.

![Mockup Tela do Guichê](./03-guiche-atendente.svg)

**Estados contemplados na implementação (`GuichePage.jsx`):**
- **Guichê livre:** botão primário *"Chamar próxima senha"* (habilitado quando `queueSummary.total > 0`).
- **Em `CHAMADA`:** botões *"Iniciar atendimento"* e *"Chamar novamente"*.
- **Em `CHAMADA_NOVAMENTE`:** botões *"Iniciar atendimento"* e *"Não compareceu"* (abandono após 2ª chamada).
- **Em `EM_ATENDIMENTO`:** botão *"Finalizar atendimento"*.

---

## 5. Cadastros do Gestor (`/cadastros`) e Relatórios (`/relatorios`)

Telas voltadas à gestão operacional do laboratório, compartilhando o cabeçalho `RestrictedHeader`:

- **Cadastros (`/cadastros` — exclusivo `GESTOR`):** abas para gerenciar equipe (atendentes/gestores), guichês ativos/inativos, textos dos tipos de senha e botão com confirmação para descarte das senhas pendentes ao encerrar o expediente.
- **Relatórios (`/relatorios`):** alternância entre visão **Diária** e **Mensal**, cartões de KPIs (emitidas, atendidas, taxa de abandono ~5%, TMA e TME), barras comparativas por tipo e por hora/dia, desempenho por atendente, tabela detalhada (com campos de atendimento em branco para senhas não atendidas), aba de **Auditoria de eventos**, exportação CSV e layout otimizado para impressão (`@media print`).

![Mockup Cadastros e Relatórios](./04-cadastros-relatorios.svg)
