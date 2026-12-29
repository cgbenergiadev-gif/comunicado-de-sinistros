# CGB · Comunicado de Sinistros

Formulário para comunicar sinistros. Os comunicados são acompanhados na aba **Comunicados** do Gestão de Sinistro, onde há filtros e PDF.

React + Vite + TypeScript, com Bun. A API roda em funções do Vercel e grava no Supabase.

```bash
bun install
cp .env.example .env.local   # preencha as variáveis do servidor
bun run build && bun run start   # http://localhost:3001
bun test
```

Para desenvolver, rode `bun run api` e `bun run dev` em dois terminais e abra http://localhost:5174.

## Configuração

1. No Supabase, rode `supabase/comunicados.sql` uma vez no SQL Editor.
2. No Vercel, defina `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `CODIGO_EMPRESA`. São variáveis só do servidor: nunca use o prefixo `VITE_` nelas.

## Código da empresa

Cada aparelho informa o código uma vez e fica liberado por 180 dias. Para trocar o código, mude `CODIGO_EMPRESA` no Vercel e publique de novo: todos os aparelhos passam a pedir o código novo.
