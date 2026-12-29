import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";

export function Campo({ id, rotulo, erro, ajuda, children }: { id: string; rotulo: string; erro?: string; ajuda?: ReactNode; children: ReactNode }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {children}
      {ajuda && !erro && <p className="ajuda">{ajuda}</p>}
      {erro && <p className="erro" id={`${id}-erro`}>{erro}</p>}
    </div>
  );
}

/** Escolha única com as opções sempre à vista. `estilo` muda o desenho; o comportamento é o de botões de opção comuns. */
export function Opcoes({ id, rotulo, opcoes, valor, aoMudar, erro, ajuda, estilo = "simples", icones }: { id: string; rotulo: string; opcoes: readonly string[]; valor: string; aoMudar: (v: string) => void; erro?: string; ajuda?: string; estilo?: "simples" | "blocos" | "escala"; icones?: Record<string, LucideIcon> }) {
  return (
    <fieldset className="campo" id={id} tabIndex={-1} aria-describedby={erro ? `${id}-erro` : undefined}>
      <legend>{rotulo}</legend>
      <div className={`opcoes ${estilo}${erro ? " com-erro" : ""}`}>
        {opcoes.map((o) => {
          const Icone = icones?.[o];
          return (
            <label key={o} className={valor === o ? "opcao on" : "opcao"} data-valor={o}>
              <input type="radio" name={id} checked={valor === o} onChange={() => aoMudar(o)} />
              {Icone && <Icone size={24} strokeWidth={1.75} aria-hidden />}
              <span>{o}</span>
            </label>
          );
        })}
      </div>
      {ajuda && !erro && <p className="ajuda">{ajuda}</p>}
      {erro && <p className="erro" id={`${id}-erro`}>{erro}</p>}
    </fieldset>
  );
}

/** Item encontrado no cadastro, no lugar do campo de busca. */
export function Escolhido({ id, marca, titulo, detalhe, aoTrocar }: { id: string; marca: ReactNode; titulo: string; detalhe: string; aoTrocar: () => void }) {
  return (
    <div className="escolhido">
      <span className="marca" aria-hidden>{marca}</span>
      <div>
        <b>{titulo}</b>
        <small>{detalhe}</small>
      </div>
      <button type="button" id={id} className="trocar" onClick={aoTrocar} aria-label={`Trocar ${titulo}`}>Trocar</button>
    </div>
  );
}
export const iniciais = (nome: string) => {
  const p = nome.split(" ").filter(Boolean);
  return (p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "");
};

interface BuscaProps<T> {
  id: string;
  valor: string;
  buscar: (q: string, s: AbortSignal) => Promise<T[]>;
  chave: (x: T) => string;
  titulo: (x: T) => string;
  detalhe: (x: T) => string;
  aoEscolher: (x: T) => void;
  /** texto digitado (ainda não escolhido na lista) */
  aoDigitar: (v: string) => void;
  dica: string;
  erro?: string;
  /** recebe o foco ao aparecer (depois de "Trocar") */
  focar?: boolean;
}

/** Campo com busca no cadastro. O texto digitado também vale, para quem ainda não está cadastrado. */
export function Busca<T>({ id, valor, buscar, chave, titulo, detalhe, aoEscolher, aoDigitar, dica, erro, focar }: BuscaProps<T>) {
  const lista = useId();
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<T[]>([]);
  const [ativo, setAtivo] = useState(-1);
  const [situacao, setSituacao] = useState<"" | "buscando" | "pronto" | "falha">("");
  const entrada = useRef<HTMLInputElement>(null);
  const termo = valor.trim();

  useEffect(() => {
    if (!aberto || termo.length < 2) {
      setItens([]);
      setSituacao("");
      return;
    }
    const c = new AbortController();
    setSituacao("buscando");
    const t = setTimeout(async () => {
      try {
        const r = await buscar(termo, c.signal);
        if (c.signal.aborted) return;
        setItens(r);
        setAtivo(-1);
        setSituacao("pronto");
      } catch {
        if (!c.signal.aborted) {
          setItens([]);
          setSituacao("falha");
        }
      }
    }, 220);
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [termo, aberto, buscar]);

  const escolher = (x: T) => {
    aoEscolher(x);
    setAberto(false);
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.key === "Escape") return setAberto(false);
    if (!itens.length || !aberto) return;
    if (e.key === "ArrowDown") e.preventDefault(), setAtivo((a) => (a + 1) % itens.length);
    else if (e.key === "ArrowUp") e.preventDefault(), setAtivo((a) => (a <= 0 ? itens.length - 1 : a - 1));
    else if (e.key === "Enter") e.preventDefault(), escolher(itens[Math.max(ativo, 0)]);
  };
  const mostra = aberto && termo.length >= 2;

  return (
    <div className="busca">
      <input
        ref={entrada} id={id} className="entrada" type="text" role="combobox" autoComplete="off" spellCheck={false} maxLength={120}
        aria-expanded={mostra} aria-controls={lista} aria-autocomplete="list" aria-activedescendant={ativo >= 0 ? `${lista}-${ativo}` : undefined}
        aria-invalid={!!erro} aria-describedby={erro ? `${id}-erro` : undefined}
        value={valor} placeholder={dica} autoFocus={focar}
        onChange={(e) => { aoDigitar(e.target.value); setAberto(true); }}
        onFocus={() => setAberto(true)} onBlur={() => setAberto(false)} onKeyDown={tecla}
      />
      {valor && <button type="button" className="limpar" aria-label="Limpar" onClick={() => { aoDigitar(""); entrada.current?.focus(); }}><X size={16} /></button>}
      {mostra && (
        <div className="lista" id={lista} role="listbox" onMouseDown={(e) => e.preventDefault()}>
          {itens.map((x, i) => (
            <div key={chave(x)} id={`${lista}-${i}`} role="option" aria-selected={i === ativo} className={i === ativo ? "item on" : "item"} onClick={() => escolher(x)}>
              <b>{titulo(x)}</b>
              <small>{detalhe(x)}</small>
            </div>
          ))}
          {!itens.length && (
            <p role="status">
              {situacao === "falha" ? "A busca não respondeu. Você pode digitar e continuar." : situacao === "pronto" ? "Nada encontrado. Confira a escrita ou siga com o que digitou." : "Buscando…"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
