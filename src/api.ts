import type { Envio, Equipe, Erros, Pessoa } from "../shared/comunicado";

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string, public erros: Erros = {}) {
    super(mensagem);
  }
}

async function chamar<T>(caminho: string, corpo?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try {
    r = await fetch(caminho, corpo === undefined ? { signal } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ErroApi(0, "Sem conexão com a internet. Seus dados continuam aqui: tente de novo quando o sinal voltar.");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroApi(r.status, j.erro ?? "Não foi possível concluir. Tente de novo.", j.erros);
  return j as T;
}

export const verAcesso = () => chamar<{ ok: true }>("/api/acesso");
export const entrar = (codigo: string) => chamar<{ ok: true }>("/api/acesso", { codigo });
export const buscarPessoas = (q: string, s: AbortSignal) => chamar<{ itens: Pessoa[] }>("/api/busca", { tipo: "pessoa", q }, s).then((r) => r.itens);
export const buscarEquipes = (q: string, s: AbortSignal) => chamar<{ itens: Equipe[] }>("/api/busca", { tipo: "equipe", q }, s).then((r) => r.itens);
export const enviar = (e: Envio) => chamar<{ numero: number; criadoEm: string }>("/api/comunicados", e);
