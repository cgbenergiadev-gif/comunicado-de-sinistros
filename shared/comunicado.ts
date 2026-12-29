// Regras do comunicado, usadas pelo formulário e pelo servidor.

export const TIPOS = ["Sinistro de trânsito", "Típico", "Incidente", "Primeiros Socorros"] as const;
export const GRAVIDADES = ["Leve", "Moderado", "Grave", "Fatal"] as const;
export const SETORES = ["ADM", "OFI", "LOG", "GSTC", "GERE", "GOMAN", "SPOT"] as const;
export const EMPRESA = "CGB";
export const SEM_EQUIPE = "Sem equipe";

export interface Pessoa {
  chapa: string | null; // null = digitada, fora do cadastro
  nome: string;
  cargo: string;
  setor: string;
  base: string;
}
export interface Equipe {
  prefixo: string;
  setor: string;
  base: string;
}

/** O que o formulário envia. */
export interface Envio {
  id: string;
  responsavelNome: string;
  responsavelCargo: string;
  responsavelChapa: string | null;
  tipo: string;
  gravidade: string;
  local: string;
  data: string; // AAAA-MM-DD
  hora: string; // HH:MM
  colaboradorNome: string;
  colaboradorChapa: string | null;
  setor: string;
  equipe: string;
  atividade: string;
  lesao: string;
  descricao: string;
  afastamento: boolean | null;
}
export type Erros = Partial<Record<keyof Envio, string>>;

/** O cadastro chama a oficina de FROTA; o comunicado usa OFI. Gerência fora da lista fica em branco para escolha manual. */
export const setorDe = (gerencia: unknown) => {
  const g = String(gerencia ?? "").trim().toUpperCase();
  const s = g === "FROTA" ? "OFI" : g;
  return (SETORES as readonly string[]).includes(s) ? s : "";
};

/** Data e hora atuais no Maranhão (UTC-3, sem horário de verão). */
export function agoraLocal(agora = new Date()) {
  const iso = new Date(agora.getTime() - 3 * 3600_000).toISOString();
  return { data: iso.slice(0, 10), hora: iso.slice(11, 16) };
}

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function dataValida(d: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(d + "T00:00:00Z");
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

export function validar(corpo: unknown, agora = new Date()): { dados: Envio; erros: Erros } {
  const c = (corpo && typeof corpo === "object" ? corpo : {}) as Record<string, unknown>;
  const dados: Envio = {
    id: texto(c.id),
    responsavelNome: texto(c.responsavelNome),
    responsavelCargo: texto(c.responsavelCargo),
    responsavelChapa: texto(c.responsavelChapa) || null,
    tipo: texto(c.tipo),
    gravidade: texto(c.gravidade),
    local: texto(c.local),
    data: texto(c.data),
    hora: texto(c.hora),
    colaboradorNome: texto(c.colaboradorNome),
    colaboradorChapa: texto(c.colaboradorChapa) || null,
    setor: texto(c.setor),
    equipe: texto(c.equipe),
    atividade: texto(c.atividade),
    lesao: texto(c.lesao),
    descricao: texto(c.descricao),
    afastamento: typeof c.afastamento === "boolean" ? c.afastamento : null,
  };
  const erros: Erros = {};
  const obrigatorio = (k: keyof Envio, max: number, msg: string) => {
    const v = String(dados[k] ?? "");
    if (!v) erros[k] = msg;
    else if (v.length > max) erros[k] = `Use no máximo ${max} caracteres.`;
  };
  if (!UUID.test(dados.id)) erros.id = "Identificador inválido.";
  obrigatorio("responsavelNome", 120, "Informe quem está comunicando.");
  obrigatorio("responsavelCargo", 120, "Informe o cargo.");
  obrigatorio("local", 200, "Informe onde aconteceu.");
  obrigatorio("colaboradorNome", 120, "Informe o colaborador envolvido.");
  obrigatorio("equipe", 60, "Escolha a equipe ou marque “Sem equipe”.");
  obrigatorio("atividade", 200, "Informe a atividade que estava sendo feita.");
  obrigatorio("lesao", 300, "Informe a lesão ou escreva “Sem lesão”.");
  obrigatorio("descricao", 5000, "Descreva o que aconteceu.");
  if (!(TIPOS as readonly string[]).includes(dados.tipo)) erros.tipo = "Escolha o tipo.";
  if (!(GRAVIDADES as readonly string[]).includes(dados.gravidade)) erros.gravidade = "Escolha a gravidade.";
  if (!(SETORES as readonly string[]).includes(dados.setor)) erros.setor = "Escolha o setor.";
  if (dados.afastamento === null) erros.afastamento = "Informe se houve afastamento.";
  const hoje = agoraLocal(agora);
  const horaOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(dados.hora);
  if (!dataValida(dados.data) || dados.data < "2000-01-01") erros.data = "Informe a data.";
  else if (dados.data > hoje.data) erros.data = "A data não pode ser no futuro.";
  if (!horaOk) erros.hora = "Informe a hora.";
  else if (dados.data === hoje.data && dados.hora > hoje.hora) erros.hora = "A hora não pode ser no futuro.";
  return { dados, erros };
}
