# Comunicado de Sinistros: desenho aprovado em 29/12/2026

**Objetivo:** o responsável abre um link, comunica o sinistro e a empresa acompanha no Gestão de Sinistro, com filtros e PDF.

**Partes**
1. Formulário próprio (React + Bun), pensado para celular, com nome, cargo, equipe e setor buscados no banco.
2. Tabela `comunicados`, separada de `registros`: não altera indicadores nem taxas.
3. Aba **Comunicados** no Gestão de Sinistro: total, quantidade por comunicador, filtros, detalhes e PDF, para todo usuário com login.

**Abordagens de acesso avaliadas**
- Link aberto: mais simples, mas expõe nomes de funcionários e aceita comunicados falsos.
- Login do Gestão: mais seguro, mas poucas pessoas têm conta.
- **Código da empresa (escolhido):** digitado uma vez por aparelho.

**Decisões da construção**
- A chave `service_role` fica só no servidor. O navegador nunca fala direto com o banco.
- FROTA no cadastro de equipes aparece como OFI. A equipe escolhida preenche o setor, que continua editável.
- Quem não está no cadastro pode ser digitado: um sinistro não pode deixar de ser comunicado por isso.
- A base (BCB, STI...) é guardada a partir da equipe ou do colaborador, para filtrar no Gestão.
- O envio usa um identificador gerado no aparelho: repetir o envio não duplica o comunicado.

**Fora do escopo:** fotos, edição de comunicados, conversão automática em registro de sinistro.
