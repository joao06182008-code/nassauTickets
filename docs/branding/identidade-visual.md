# Identidade Visual e Guia de Estilo (Branding)

Este documento define a identidade visual, o conceito cromático, a tipografia acessível e os padrões de interface adotados no sistema **nassauTickets**.

![Logotipo nassauTickets](./logo-nassautickets.svg)

---

## 1. Conceito da Marca

O **nassauTickets** atende à recepção de um **Laboratório de Análises Clínicas**, um ambiente em que pacientes muitas vezes encontram-se em jejum, idosos ou ansiosos. A identidade visual foi construída sobre três pilares:

1. **Calma clínica sem brilho ofuscante:** em vez de um fundo branco puro na tela inteira (que gera fadiga ocular em TVs grandes e totens iluminados), o sistema usa um verde-água mineral suave (`#E9F0EF`) combinado a cartões brancos (`#FFFFFF`) e tinta petróleo profunda (`#10292C`).
2. **Referência direta aos tubos de coleta laboratorial:** as três categorias de senha adotam cores inspiradas no padrão universal das tampas dos tubos de coleta a vácuo usados em análises clínicas:
   - **Roxo (`#5B3FB0` — tubo EDTA):** reservado para **SP (Senha Prioritária)**;
   - **Verde (`#14724A` — tubo Heparina):** reservado para **SE (Retirada de Exames)**;
   - **Azul (`#1F63A8` — tubo Citrato):** reservado para **SG (Senha Geral)**.
3. **Leitura imediata à distância (Design Inclusivo):** tipografia desenvolvida especificamente para baixa visão, números monoespaçados de grande porte e alto contraste WCAG AA/AAA em todos os elementos.

---

## 2. Paleta de Cores

![Paleta de Cores nassauTickets](./paleta-cores.svg)

Todas as cores estão centralizadas em variáveis CSS (`:root` em `frontend/src/styles/global.css`):

| Token CSS | Valor HEX | Uso Semântico | Contraste com Texto |
|---|---|---|---|
| `--bg` | `#E9F0EF` | Fundo global das páginas | `12,9 : 1` com `--ink` (WCAG AAA) |
| `--surface` | `#FFFFFF` | Cartões, cabeçalhos, tabelas e comprovante | `15,1 : 1` com `--ink` (WCAG AAA) |
| `--ink` | `#10292C` | Títulos, textos principais, botões primários e contorno de foco | `15,1 : 1` sobre branco |
| `--ink-soft` | `#3F5A5D` | Rótulos auxiliares, horários e legendas | `7,4 : 1` sobre branco (WCAG AAA) |
| `--line` | `#C3D3D1` | Bordas de cartões (`2px`), inputs e divisores de tabela | Estrutural |
| `--sp` | `#5B3FB0` | Identificação visual da **Senha Prioritária (SP)** | `7,1 : 1` com `#FFFFFF` (WCAG AAA) |
| `--se` | `#14724A` | Identificação visual de **Retirada de Exames (SE)** e ações de conclusão | `5,9 : 1` com `#FFFFFF` (WCAG AA) |
| `--sg` | `#1F63A8` | Identificação visual da **Senha Geral (SG)** | `6,2 : 1` com `#FFFFFF` (WCAG AA) |
| `--danger` | `#A8261C` | Erros, alertas críticos e ação "Não compareceu" | `6,8 : 1` com `#FFFFFF` (WCAG AA) |
| `--warning-bg` / `--warning-ink` | `#FEF3C7` / `#78350F` | Selo de **"Última chamada"** (rechamada no painel e guichê) | `8,9 : 1` entre fundo e texto (WCAG AAA) |

---

## 3. Tipografia

O projeto empacota localmente via `@fontsource` (sem depender de CDN externa caso o laboratório opere em rede local isolada) duas famílias do *Braille Institute*:

| Variável CSS | Fonte | Pesos | Aplicação |
|---|---|---|---|
| `--font` | `'Atkinson Hyperlegible'`, `system-ui`, `sans-serif` | `400` (Regular), `700` (Bold) | Títulos, botões, instruções, formulários e tabelas |
| `--font-mono` | `'Atkinson Hyperlegible Mono'`, `ui-monospace`, `monospace` | `400` (Regular), `700` (Bold) | Códigos de senha (`261202-SP001`), números de guichê (`01`), relógio, matrículas e KPIs |

### Escala Tipográfica Responsiva
```css
html {
  font-size: clamp(18px, calc(14px + 0.8vw), 28px);
}
```
- Em notebooks/monitores de atendente (`1366px`): base próxima de `20px–22px`;
- Em TVs Full HD / 4K de recepção (`1920px+`): escala automática até `28px`, mantendo a senha atual legível a vários metros de distância.

---

## 4. Diretrizes de Componentes e Sinalização Sonora

- **Bordas e Raios:** raio padrão `--radius: 1rem` e bordas sólidas de `2px` para delimitação nítida em telas com reflexo ambiente. Cartões de categoria utilizam faixa lateral ou superior (`0.4rem` a `0.45rem`) na cor do tipo (`--sp`, `--se`, `--sg`).
- **Botões Táteis (`.btn`):** altura mínima de `4rem`, fonte em negrito e retorno tátil sutil (`transform: scale(0.98)` no clique ativo).
- **Identidade Sonora do Painel (`useAnnouncer.js`):**
  1. **Sinal acústico (*Chime*):** acorde ascendente suave sintetizado via *Web Audio API* (duas notas senoidais encadeadas, sem arquivos MP3 externos);
  2. **Voz em Português (*Web Speech API*):** leitura pausada informando tipo por extenso, letras soletradas, número sequencial e guichê — precedida por *"Última chamada!"* nas rechamadas.
