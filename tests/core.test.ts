import { beforeEach, expect, test } from "bun:test";
import { buscar, comunicar, entrar, limparCadastro, verAcesso } from "../server/core";
import { valido } from "./validar.test";

process.env.SUPABASE_URL = "https://banco.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "chave-de-teste";
process.env.CODIGO_EMPRESA = "CGB-AB12";

// banco de mentira, em memória
let tentativas = 0;
let gravados: any[] = [];
let fora = false;
const COLAB = [
  { id: "1", dados: { matricula: "1", nome: "JOÃO DA SILVA", funcao: "ELETRICISTA", gerencia: "GOMAN", base: "BCB", situacao: "ATIVO" } },
  { id: "2", dados: { matricula: "2", nome: "MARIA DA SILVA", funcao: "ENCARREGADA", gerencia: "SESMT", base: "PDT", situacao: "FÉRIAS" } },
  { id: "3", dados: { matricula: "3", nome: "JOÃO ANTIGO", funcao: "MOTORISTA", gerencia: "FROTA", base: "BCB", situacao: "DESLIGADO" } },
];
globalThis.fetch = (async (u: string, init: RequestInit = {}) => {
  if (fora) return new Response("erro", { status: 500 });
  const tabela = new URL(u).pathname.split("/").pop();
  const post = init.method === "POST";
  if (tabela === "comunicados_tentativas") {
    if (post) return tentativas++, new Response(null, { status: 201 });
    return Response.json(Array(tentativas).fill({}));
  }
  if (tabela === "colaboradores") return Response.json(COLAB);
  if (tabela === "equipes") return Response.json([{ prefixo: "OFI001", base: "BCB", gerencia: "FROTA" }, { prefixo: "MA-BCB-O001M", base: "BCB", gerencia: "GOMAN" }]);
  if (post) return gravados.push(JSON.parse(String(init.body))), Response.json([{ numero: gravados.length, criado_em: "x" }]);
  const i = gravados.findIndex((g) => u.includes(g.id));
  return Response.json(i < 0 ? [] : [{ numero: i + 1, criado_em: "x" }]);
}) as unknown as typeof fetch;

const pedido = (corpo: unknown, cookie = "") => new Request("https://site.test/api", { method: "POST", body: JSON.stringify(corpo), headers: { cookie } });
const acesso = async () => (await entrar(pedido({ codigo: "cgb ab12" }))).headers.get("set-cookie")!.split(";")[0];

beforeEach(() => {
  tentativas = 0;
  gravados = [];
  fora = false;
  limparCadastro();
});

test("sem o código, nada responde", async () => {
  expect((await buscar(pedido({ tipo: "pessoa", q: "silva" }))).status).toBe(401);
  expect((await comunicar(pedido(valido))).status).toBe(401);
  expect((await verAcesso(new Request("https://site.test/api", { headers: { cookie: "cgb_comunicado=falso" } }))).status).toBe(401);
});
test("código certo libera; errado conta tentativa e bloqueia", async () => {
  expect((await verAcesso(new Request("https://site.test/api", { headers: { cookie: await acesso() } }))).status).toBe(200);
  for (let i = 0; i < 20; i++) expect((await entrar(pedido({ codigo: "nada" }))).status).toBe(403);
  expect((await entrar(pedido({ codigo: "CGB-AB12" }))).status).toBe(429);
});
test("trocar o código encerra o acesso antigo", async () => {
  const c = await acesso();
  process.env.CODIGO_EMPRESA = "CGB-NOVO";
  expect((await buscar(pedido({ tipo: "pessoa", q: "silva" }, c))).status).toBe(401);
  process.env.CODIGO_EMPRESA = "CGB-AB12";
});
test("busca sem acento, fora de ordem, sem desligados", async () => {
  const c = await acesso();
  const itens = async (tipo: string, q: string) => ((await (await buscar(pedido({ tipo, q }, c))).json()) as any).itens;
  expect((await itens("pessoa", "silva joao")).map((p: any) => p.nome)).toEqual(["JOÃO DA SILVA"]);
  expect((await itens("pessoa", "joao")).length).toBe(1);
  expect(await itens("pessoa", "j")).toEqual([]);
  expect(await itens("equipe", "ofi")).toEqual([{ prefixo: "OFI001", setor: "OFI", base: "BCB" }]);
});
test("nome e cargo do cadastro prevalecem; repetir não duplica", async () => {
  const c = await acesso();
  const envio = { ...valido, data: "2026-01-02", responsavelChapa: "2", responsavelNome: "Falso", responsavelCargo: "Falso", colaboradorChapa: "1" };
  const a = await comunicar(pedido(envio, c));
  expect(a.status).toBe(201);
  expect(gravados[0]).toMatchObject({ responsavel_nome: "MARIA DA SILVA", responsavel_cargo: "ENCARREGADA", colaborador_nome: "JOÃO DA SILVA", base: "BCB" });
  expect(((await (await comunicar(pedido(envio, c))).json()) as any).numero).toBe(1);
  expect(gravados.length).toBe(1);
});
test("pessoa fora do cadastro pode ser digitada", async () => {
  await comunicar(pedido({ ...valido, data: "2026-01-02" }, await acesso()));
  expect(gravados[0]).toMatchObject({ responsavel_nome: "ANA TESTE", responsavel_chapa: null });
});
test("campos inválidos voltam apontados; banco fora do ar não vira sucesso", async () => {
  const c = await acesso();
  const r = await comunicar(pedido({ ...valido, local: "" }, c));
  expect(r.status).toBe(422);
  expect(((await r.json()) as any).erros.local).toBeDefined();
  fora = true;
  expect((await comunicar(pedido({ ...valido, data: "2026-01-02" }, c))).status).toBe(502);
});
