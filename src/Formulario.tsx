import { useState, type FormEvent } from "react";
import { BriefcaseMedical, Car, CircleCheck, HardHat, Send, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { agoraLocal, GRAVIDADES, SEM_EQUIPE, SETORES, TIPOS, validar, type Envio, type Equipe, type Erros, type Pessoa } from "../shared/comunicado";
import { buscarEquipes, buscarPessoas, enviar, ErroApi } from "./api";
import { Busca, Campo, Escolhido, iniciais, Opcoes } from "./campos";
import Codigo from "./Codigo";
import Moldura, { TEXTO, TITULO } from "./Moldura";

const GESTAO = "https://gestao-de-acidentalidade.vercel.app/#comunicados";

function novoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); // Safari anterior ao 15.4
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("");
}

const vazio = (): Envio => ({
  id: novoId(), responsavelNome: "", responsavelCargo: "", responsavelChapa: null, tipo: "", gravidade: "", local: "", data: "", hora: "",
  colaboradorNome: "", colaboradorChapa: null, setor: "", equipe: "", atividade: "", lesao: "", descricao: "", afastamento: null,
});

const detalhePessoa = (p: Pessoa) => [p.cargo, p.base, p.chapa && `chapa ${p.chapa}`].filter(Boolean).join(" · ");
const detalheEquipe = (e: Equipe) => [e.setor, e.base].filter(Boolean).join(" · ");
const ORDEM: (keyof Envio)[] = ["responsavelNome", "responsavelCargo", "tipo", "gravidade", "local", "data", "hora", "colaboradorNome", "equipe", "setor", "atividade", "lesao", "descricao", "afastamento"];
const ICONES: Record<string, LucideIcon> = { "Sinistro de trânsito": Car, "Típico": HardHat, "Incidente": TriangleAlert, "Primeiros Socorros": BriefcaseMedical };
const ETAPAS: { id: string; nome: string; campos: (keyof Envio)[] }[] = [
  { id: "parte-comunicante", nome: "Comunicante", campos: ["responsavelNome", "responsavelCargo"] },
  { id: "parte-ocorrencia", nome: "Ocorrência", campos: ["tipo", "gravidade", "local", "data", "hora"] },
  { id: "parte-colaborador", nome: "Colaborador", campos: ["colaboradorNome", "equipe", "setor", "atividade"] },
  { id: "parte-relato", nome: "Relato", campos: ["lesao", "descricao", "afastamento"] },
];

export default function Formulario() {
  const [d, setD] = useState<Envio>(vazio);
  // itens escolhidos no cadastro; null = texto digitado
  const [resp, setResp] = useState<Pessoa | null>(null);
  const [colab, setColab] = useState<Pessoa | null>(null);
  const [equipe, setEquipe] = useState<Equipe | null>(null);
  const [trocando, setTrocando] = useState<keyof Envio | null>(null);
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [expirou, setExpirou] = useState(false);
  const [feito, setFeito] = useState<{ numero: number; criadoEm: string } | null>(null);

  const mudar = (m: Partial<Envio>) => {
    setD((a) => ({ ...a, ...m }));
    setFalha("");
    setErros((e) => {
      const r = { ...e };
      for (const k of Object.keys(m) as (keyof Envio)[]) delete r[k];
      return r;
    });
  };

  const apontar = (e: Erros) => {
    setErros(e);
    const n = Object.keys(e).length;
    setFalha(n === 1 ? "Falta conferir 1 campo." : `Falta conferir ${n} campos.`);
    const primeiro = ORDEM.find((k) => e[k]);
    if (primeiro) setTimeout(() => {
      const el = document.getElementById(primeiro);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });
  };

  async function mandar(ev?: FormEvent) {
    ev?.preventDefault();
    if (enviando) return;
    const { dados, erros: e } = validar(d);
    if (Object.keys(e).length) return apontar(e);
    setEnviando(true);
    setFalha("");
    try {
      setFeito(await enviar(dados));
      window.scrollTo(0, 0);
    } catch (x) {
      if (x instanceof ErroApi && x.status === 401) setExpirou(true);
      else if (x instanceof ErroApi && Object.keys(x.erros).length) apontar(x.erros);
      else setFalha((x as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  function recomecar() {
    // mantém quem está comunicando; o resto começa em branco
    setD((a) => ({ ...vazio(), responsavelNome: a.responsavelNome, responsavelCargo: a.responsavelCargo, responsavelChapa: a.responsavelChapa }));
    setColab(null);
    setEquipe(null);
    setTrocando(null);
    setErros({});
    setFalha("");
    setFeito(null);
    window.scrollTo(0, 0);
  }

  if (feito)
    return (
      <Moldura titulo="Comunicado enviado" texto="Ele já aparece no Gestão de Sinistro, onde você pode acompanhar e baixar o PDF.">
        <div className="meio">
          <div className="caixa recibo" role="status">
            <CircleCheck className="ok" size={56} strokeWidth={1.5} />
            <p className="numero"><small>Número do comunicado</small>{String(feito.numero).padStart(4, "0")}/{feito.criadoEm.slice(0, 4)}</p>
            <dl>
              <dt>Colaborador</dt><dd>{d.colaboradorNome}</dd>
              <dt>Tipo</dt><dd>{d.tipo}, {d.gravidade.toLowerCase()}</dd>
              <dt>Quando</dt><dd>{d.data.split("-").reverse().join("/")} às {d.hora}</dd>
            </dl>
            <a className="btn primario" href={GESTAO}>Abrir o Gestão de Sinistro</a>
            <button className="btn" onClick={recomecar}>Fazer outro comunicado</button>
          </div>
        </div>
      </Moldura>
    );

  const texto = (k: "local" | "atividade" | "lesao" | "responsavelCargo", max: number, dica = "") => (
    <input id={k} className="entrada" value={d[k]} maxLength={max} placeholder={dica} onChange={(e) => mudar({ [k]: e.target.value })} aria-invalid={!!erros[k]} aria-describedby={erros[k] ? `${k}-erro` : undefined} />
  );
  const semEquipe = d.equipe === SEM_EQUIPE;
  const pendentes = validar(d).erros;
  const etapas = ETAPAS.map((e) => ({ id: e.id, nome: e.nome, faltam: e.campos.filter((k) => pendentes[k]).length }));

  return (
    <Moldura titulo={TITULO} texto={TEXTO} etapas={etapas}>
      <form className="folha" onSubmit={mandar} noValidate>
        <section id="parte-comunicante">
          <h2>Quem está comunicando</h2>
          <Campo id="responsavelNome" rotulo="Nome do responsável" erro={erros.responsavelNome}>
            {resp ? (
              <Escolhido id="responsavelNome" marca={iniciais(resp.nome)} titulo={resp.nome} detalhe={detalhePessoa(resp)} aoTrocar={() => { setResp(null); setTrocando("responsavelNome"); mudar({ responsavelNome: "", responsavelChapa: null, responsavelCargo: "" }); }} />
            ) : (
              <Busca<Pessoa> id="responsavelNome" valor={d.responsavelNome} focar={trocando === "responsavelNome"} buscar={buscarPessoas} chave={(p) => p.chapa!} titulo={(p) => p.nome} detalhe={detalhePessoa} dica="Digite o nome ou a chapa" erro={erros.responsavelNome}
                aoDigitar={(v) => mudar({ responsavelNome: v })}
                aoEscolher={(p) => { setResp(p); mudar({ responsavelNome: p.nome, responsavelChapa: p.chapa, responsavelCargo: p.cargo }); }} />
            )}
          </Campo>
          {!resp?.cargo && <Campo id="responsavelCargo" rotulo="Cargo do responsável" erro={erros.responsavelCargo}>{texto("responsavelCargo", 120, "Preenchido ao escolher o nome")}</Campo>}
        </section>

        <section id="parte-ocorrencia">
          <h2>O que aconteceu</h2>
          <Opcoes id="tipo" rotulo="Tipo" estilo="blocos" icones={ICONES} opcoes={TIPOS} valor={d.tipo} aoMudar={(tipo) => mudar({ tipo })} erro={erros.tipo} />
          <Opcoes id="gravidade" rotulo="Gravidade" estilo="escala" opcoes={GRAVIDADES} valor={d.gravidade} aoMudar={(gravidade) => mudar({ gravidade })} erro={erros.gravidade} />
          <Campo id="local" rotulo="Local" erro={erros.local}>{texto("local", 200, "Cidade, endereço ou ponto de referência")}</Campo>
          <div className="grade">
            <Campo id="data" rotulo="Data" erro={erros.data}>
              <input id="data" type="date" className="entrada" value={d.data} max={agoraLocal().data} onChange={(e) => mudar({ data: e.target.value })} aria-invalid={!!erros.data} aria-describedby={erros.data ? "data-erro" : undefined} />
            </Campo>
            <Campo id="hora" rotulo="Hora" erro={erros.hora}>
              <input id="hora" type="time" className="entrada" value={d.hora} onChange={(e) => mudar({ hora: e.target.value.slice(0, 5) })} aria-invalid={!!erros.hora} aria-describedby={erros.hora ? "hora-erro" : undefined} />
            </Campo>
          </div>
        </section>

        <section id="parte-colaborador">
          <h2>Colaborador envolvido</h2>
          <Campo id="colaboradorNome" rotulo="Nome do colaborador" erro={erros.colaboradorNome}>
            {colab ? (
              <Escolhido id="colaboradorNome" marca={iniciais(colab.nome)} titulo={colab.nome} detalhe={detalhePessoa(colab)} aoTrocar={() => { setColab(null); setTrocando("colaboradorNome"); mudar({ colaboradorNome: "", colaboradorChapa: null }); }} />
            ) : (
              <Busca<Pessoa> id="colaboradorNome" valor={d.colaboradorNome} focar={trocando === "colaboradorNome"} buscar={buscarPessoas} chave={(p) => p.chapa!} titulo={(p) => p.nome} detalhe={detalhePessoa} dica="Digite o nome ou a chapa" erro={erros.colaboradorNome}
                aoDigitar={(v) => mudar({ colaboradorNome: v })}
                aoEscolher={(p) => { setColab(p); mudar({ colaboradorNome: p.nome, colaboradorChapa: p.chapa, ...(!equipe && p.setor ? { setor: p.setor } : {}) }); }} />
            )}
          </Campo>
          <Campo id="equipe" rotulo="Equipe" erro={erros.equipe}>
            {equipe ? (
              <Escolhido id="equipe" marca={<Users size={20} />} titulo={equipe.prefixo} detalhe={detalheEquipe(equipe)} aoTrocar={() => { setEquipe(null); setTrocando("equipe"); mudar({ equipe: "" }); }} />
            ) : (
              <>
                {!semEquipe && (
                  <Busca<Equipe> id="equipe" valor={d.equipe} focar={trocando === "equipe"} buscar={buscarEquipes} chave={(e) => e.prefixo} titulo={(e) => e.prefixo} detalhe={detalheEquipe} dica="Digite parte do prefixo" erro={erros.equipe}
                    aoDigitar={(v) => mudar({ equipe: v })}
                    aoEscolher={(e) => { setEquipe(e); mudar({ equipe: e.prefixo, ...(e.setor ? { setor: e.setor } : {}) }); }} />
                )}
                <label className="caixinha">
                  <input type="checkbox" checked={semEquipe} onChange={(e) => { setTrocando(null); mudar({ equipe: e.target.checked ? SEM_EQUIPE : "" }); }} />
                  O colaborador não faz parte de uma equipe
                </label>
              </>
            )}
          </Campo>
          <Opcoes id="setor" rotulo="Setor" opcoes={SETORES} valor={d.setor} aoMudar={(setor) => mudar({ setor })} erro={erros.setor} ajuda="Preenchido pela equipe. Mude se estiver diferente." />
          <Campo id="atividade" rotulo="Tipo de atividade" erro={erros.atividade}>{texto("atividade", 200, "Ex.: poda, deslocamento, troca de poste")}</Campo>
        </section>

        <section id="parte-relato">
          <h2>Lesão e relato</h2>
          <Campo id="lesao" rotulo="Tipo e local da lesão" erro={erros.lesao}>{texto("lesao", 300, "Ex.: corte na mão direita, ou sem lesão")}</Campo>
          <Campo id="descricao" rotulo="Descrição do acidente" erro={erros.descricao} ajuda={d.descricao.length > 4000 ? `${5000 - d.descricao.length} caracteres restantes` : undefined}>
            <textarea id="descricao" className="entrada" rows={7} maxLength={5000} value={d.descricao} placeholder="Conte o que aconteceu, na ordem dos fatos" onChange={(e) => mudar({ descricao: e.target.value })} aria-invalid={!!erros.descricao} aria-describedby={erros.descricao ? "descricao-erro" : undefined} />
          </Campo>
          <Opcoes id="afastamento" rotulo="Houve afastamento?" opcoes={["Sim", "Não"]} valor={d.afastamento === null ? "" : d.afastamento ? "Sim" : "Não"} aoMudar={(v) => mudar({ afastamento: v === "Sim" })} erro={erros.afastamento} />
        </section>

        <div className="envio">
          {falha && <p className="erro" role="alert">{falha}</p>}
          <button className="btn primario grande" disabled={enviando}><Send size={18} /> {enviando ? "Enviando…" : "Enviar comunicado"}</button>
        </div>
      </form>
      {expirou && <Codigo compacto aoEntrar={() => { setExpirou(false); void mandar(); }} />}
    </Moldura>
  );
}
