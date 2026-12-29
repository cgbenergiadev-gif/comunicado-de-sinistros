// Regras do servidor. Só este lado conhece a chave de serviço do Supabase e o código da empresa.
import { createHmac, timingSafeEqual } from "node:crypto";
import { setorDe, validar, type Equipe, type Pessoa } from "../shared/comunicado.js";

const COOKIE = "cgb_comunicado";
const DIAS = 180;
const MAX_ERROS = 20; // por origem, a cada 15 minutos
const JANELA_MS = 15 * 60_000;
const MAX_CORPO = 30_000;

class Falha extends Error {
  constructor(public status: number, mensagem: string, public extra: object = {}) {
    super(mensagem);
  }
}

const env = () => {
  const url = (process.env.SUPABASE_URL ?? "").trim().replace(/\/$/, "");
  const chave = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  const codigo = normCodigo(process.env.CODIGO_EMPRESA ?? "");
  if (!url || !chave || !codigo) throw new Falha(500, "O servidor está sem configuração. Avise o administrador.");
  return { url, chave, codigo };
};

/** Aceita o código com ou sem traço, espaço e maiúsculas. */
const normCodigo = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");
const hmac = (texto: string) => createHmac("sha256", env().chave).update(texto).digest("hex");
const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** Muda quando o código da empresa muda: trocar o código encerra o acesso de todos os aparelhos. */
const selo = () => hmac(`acesso:${env().codigo}`);

const json = (corpo: object, status = 200, headers: Record<string, string> = {}) =>
  Response.json(corpo, { status, headers: { "Cache-Control": "no-store", ...headers } });

async function banco(caminho: string, init: RequestInit = {}) {
  const { url, chave } = env();
  const r = await fetch(`${url}/rest/v1/${caminho}`, {
    ...init,
    headers: { apikey: chave, Authorization: `Bearer ${chave}`, "Content-Type": "application/json", ...(init.headers as Record<string, string>) },
    signal: AbortSignal.timeout(12_000),
  });
  if (!r.ok) {
    console.error("supabase", r.status, caminho.split("?")[0], (await r.text()).slice(0, 300));
    throw new Falha(502, "Não foi possível acessar o banco de dados. Tente de novo em instantes.");
  }
  return r;
}

async function todas<T>(tabela: string, colunas: string, ordem: string): Promise<T[]> {
  const saida: T[] = [];
  for (let de = 0; ; de += 1000) {
    const parte = (await (await banco(`${tabela}?select=${colunas}&order=${ordem}&limit=1000&offset=${de}`)).json()) as T[];
    saida.push(...parte);
    if (parte.length < 1000) return saida;
  }
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const limpo = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

interface Cadastro {
  pessoas: Pessoa[];
  equipes: Equipe[];
}
let guardado: { em: number; cadastro: Promise<Cadastro> } | null = null;
export const limparCadastro = () => void (guardado = null);

/** Cadastro lido do banco e mantido por 5 minutos: a busca responde rápido sem consultar a cada letra. */
function cadastro(): Promise<Cadastro> {
  if (guardado && Date.now() - guardado.em < 5 * 60_000) return guardado.cadastro;
  const promessa = (async () => {
    const [cols, eqs] = await Promise.all([
      todas<{ id: string; dados: Record<string, unknown> }>("colaboradores", "id,dados", "id"),
      todas<{ prefixo: string; base: string; gerencia: string }>("equipes", "prefixo,base,gerencia", "prefixo"),
    ]);
    const base = (b: unknown) => (limpo(b).toUpperCase() === "SIT" ? "STI" : limpo(b).toUpperCase());
    return {
      pessoas: cols
        .map(({ id, dados: d }) => ({ situacao: norm(limpo(d?.situacao)), chapa: limpo(d?.matricula ?? id), nome: limpo(d?.nome).toUpperCase(), cargo: limpo(d?.funcao).toUpperCase(), setor: setorDe(d?.gerencia), base: base(d?.base) }))
        .filter((p) => p.nome && p.nome !== "TESTE" && p.situacao !== "DESLIGADO")
        .map(({ situacao: _, ...p }) => p),
      equipes: eqs.map((e) => ({ prefixo: limpo(e.prefixo).toUpperCase(), setor: setorDe(e.gerencia), base: base(e.base) })),
    };
  })();
  guardado = { em: Date.now(), cadastro: promessa };
  promessa.catch(() => (guardado = null)); // falha não fica guardada
  return promessa;
}

/** Todas as palavras digitadas precisam aparecer; quem começa com o texto vem primeiro. */
export function procurar<T>(lista: T[], q: string, campo: (x: T) => string, max = 8): T[] {
  const alvo = norm(q);
  const palavras = alvo.split(" ").filter(Boolean);
  if (!palavras.length) return [];
  return lista
    .map((x) => ({ x, t: norm(campo(x)) }))
    .filter(({ t }) => palavras.every((p) => t.includes(p)))
    .sort((a, b) => Number(b.t.startsWith(alvo)) - Number(a.t.startsWith(alvo)) || a.t.localeCompare(b.t))
    .slice(0, max)
    .map(({ x }) => x);
}

function exigirAcesso(req: Request) {
  const cookie = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  if (!cookie || !igual(cookie.slice(COOKIE.length + 1), selo())) throw new Falha(401, "Informe o código da empresa para continuar.");
}

async function corpoDe(req: Request): Promise<Record<string, unknown>> {
  const t = await req.text();
  if (t.length > MAX_CORPO) throw new Falha(413, "O comunicado está grande demais.");
  try {
    const c = JSON.parse(t);
    if (c && typeof c === "object") return c;
  } catch {
    /* cai no erro abaixo */
  }
  throw new Falha(400, "Pedido inválido.");
}

const rota = (f: (req: Request) => Promise<Response>) => async (req: Request) => {
  try {
    return await f(req);
  } catch (e) {
    if (e instanceof Falha) return json({ erro: e.message, ...e.extra }, e.status);
    console.error(e);
    return json({ erro: "Algo deu errado no servidor. Tente de novo em instantes." }, 500);
  }
};

/** Diz se este aparelho já informou o código. */
export const verAcesso = rota(async (req) => {
  exigirAcesso(req);
  return json({ ok: true });
});

export const entrar = rota(async (req) => {
  const { codigo } = await corpoDe(req);
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const origem = hmac(`ip:${ip}`).slice(0, 32);
  const desde = new Date(Date.now() - JANELA_MS).toISOString();
  const erradas = (await (await banco(`comunicados_tentativas?select=id&origem=eq.${origem}&em=gte.${desde}&limit=${MAX_ERROS}`)).json()) as unknown[];
  if (erradas.length >= MAX_ERROS) throw new Falha(429, "Muitas tentativas erradas. Aguarde 15 minutos e tente de novo.");
  if (!igual(hmac(`codigo:${normCodigo(String(codigo ?? ""))}`), hmac(`codigo:${env().codigo}`))) {
    await banco("comunicados_tentativas", { method: "POST", body: JSON.stringify({ origem }) });
    throw new Falha(403, "Código incorreto. Confira com quem enviou o link e tente de novo.");
  }
  return json({ ok: true }, 200, { "Set-Cookie": `${COOKIE}=${selo()}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Strict` });
});

export const buscar = rota(async (req) => {
  exigirAcesso(req);
  const { tipo, q } = await corpoDe(req);
  const termo = String(q ?? "").slice(0, 80);
  if (termo.trim().length < 2) return json({ itens: [] });
  const { pessoas, equipes } = await cadastro();
  if (tipo === "equipe") return json({ itens: procurar(equipes, termo, (e) => e.prefixo) });
  if (tipo === "pessoa") return json({ itens: procurar(pessoas, termo, (p) => `${p.nome} ${p.chapa}`) });
  throw new Falha(400, "Busca inválida.");
});

export const comunicar = rota(async (req) => {
  exigirAcesso(req);
  const { dados: d, erros } = validar(await corpoDe(req));
  if (Object.keys(erros).length) throw new Falha(422, "Confira os campos destacados.", { erros });

  const existente = async () => ((await (await banco(`comunicados?select=numero,criado_em&id=eq.${d.id}`)).json()) as { numero: number; criado_em: string }[])[0];
  const jaEnviado = await existente();
  if (jaEnviado) return json({ numero: jaEnviado.numero, criadoEm: jaEnviado.criado_em });

  // quem está no cadastro tem nome e cargo gravados como estão no banco
  const { pessoas, equipes } = await cadastro();
  const porChapa = (chapa: string | null) => (chapa ? pessoas.find((p) => p.chapa === chapa) : undefined);
  const resp = porChapa(d.responsavelChapa);
  const colab = porChapa(d.colaboradorChapa);
  const equipe = equipes.find((e) => e.prefixo === d.equipe.toUpperCase());

  const linha = {
    id: d.id,
    responsavel_nome: resp?.nome ?? d.responsavelNome.toUpperCase(),
    responsavel_cargo: resp?.cargo || d.responsavelCargo.toUpperCase(),
    responsavel_chapa: resp?.chapa ?? null,
    tipo: d.tipo,
    gravidade: d.gravidade,
    local: d.local,
    data: d.data,
    hora: d.hora,
    colaborador_nome: colab?.nome ?? d.colaboradorNome.toUpperCase(),
    colaborador_cargo: colab?.cargo ?? "",
    colaborador_chapa: colab?.chapa ?? null,
    setor: d.setor,
    equipe: equipe?.prefixo ?? d.equipe,
    base: equipe?.base || colab?.base || "",
    atividade: d.atividade,
    lesao: d.lesao,
    descricao: d.descricao,
    afastamento: d.afastamento,
  };
  const r = await banco("comunicados?on_conflict=id&select=numero,criado_em", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify(linha),
  });
  const novo = ((await r.json()) as { numero: number; criado_em: string }[])[0] ?? (await existente());
  return json({ numero: novo.numero, criadoEm: novo.criado_em }, 201);
});
