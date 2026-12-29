# Comunicado de Sinistros: plano

**Spec:** `docs/superpowers/specs/2026-12-29-comunicado-sinistros-design.md`
**Stack:** React 19, Vite, Bun, funções do Vercel, Supabase.

## Tarefas
1. `supabase/comunicados.sql`: tabela, limite de tentativas, RLS, tempo real.
2. `shared/comunicado.ts`: listas de opções e `validar(corpo, agora)`. Teste: `tests/validar.test.ts`.
3. `server/core.ts`: `acesso`, `busca`, `comunicar` (Request → Response), usados por `api/*.ts` e `server/local.ts`. Teste: `tests/core.test.ts`.
4. `src/`: tela do código, formulário e confirmação com o número.
5. Gestão de Sinistro: `src/lib/comunicados.ts`, `src/lib/comunicadoPdf.ts`, `src/pages/Comunicados.tsx`, menu e título.
6. Teste ponta a ponta, publicação e conferência no ar.

## Casos que precisam de teste
- Data e hora no futuro são recusadas, no fuso do Maranhão.
- Envio repetido devolve o mesmo número.
- Sem o código, busca e envio respondem 401; muitas tentativas erradas respondem 429.
- Nome e cargo de quem está no cadastro vêm do banco, não do que o navegador mandou.
- Descrição longa quebra de página no PDF.
