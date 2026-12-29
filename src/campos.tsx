import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, X } from "lucide-react";

export const Logo = ({ altura = 44 }: { altura?: number }) => (
  <picture>
    <source srcSet="/logo-cgb-escuro.png" media="(prefers-color-scheme: dark)" />
    <img src="/logo-cgb-claro.png" alt="CGB" height={altura} style={{ height: altura, width: "auto", display: "block" }} />
  </picture>
);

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

/** Escolha única com as opções sempre à vista. */
export function Opcoes({ id, rotulo, opcoes, valor, aoMudar, erro, ajuda }: { id: string; rotulo: string; opcoes: readonly string[]; valor: string; aoMudar: (v: string) => void; erro?: string; ajuda?: string }) {
  return (
    <fieldset className="campo" id={id} tabIndex={-1} aria-describedby={erro ? `${id}-erro` : undefined}>
      <legend>{rotulo}</legend>
      <div className="opcoes">
        {opcoes.map((o) => (
          <label key={o} className={valor === o ? "opcao on" : "opcao"}>
            <input type="radio" name={id} checked={valor === o} onChange={() => aoMudar(o)} />
            {o}
          </label>
        ))}
      </div>
      {ajuda && !erro && <p className="ajuda">{ajuda}</p>}
      {erro && <p className="erro" id={`${id}-erro`}>{erro}</p>}
    </fieldset>
  );
}

interface BuscaProps<T> {
  id: string;
  valor: string;
  /** item escolhido no cadastro: mostra a marca de confirmado */
  confirmado: boolean;
  buscar: (q: string, s: AbortSignal) => Promise<T[]>;
  chave: (x: T) => string;
  titulo: (x: T) => string;
  detalhe: (x: T) => string;
  aoEscolher: (x: T) => void;
  /** texto digitado (ainda não escolhido na lista) */
  aoDigitar: (v: string) => void;
  dica: string;
  erro?: string;
  desativado?: boolean;
}

/** Campo com busca no cadastro. O texto digitado também vale, para quem ainda não está cadastrado. */
export function Busca<T>({ id, valor, confirmado, buscar, chave, titulo, detalhe, aoEscolher, aoDigitar, dica, erro, desativado }: BuscaProps<T>) {
  const lista = useId();
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<T[]>([]);
  const [ativo, setAtivo] = useState(-1);
  const [situacao, setSituacao] = useState<"" | "buscando" | "pronto" | "falha">("");
  const entrada = useRef<HTMLInputElement>(null);
  const termo = valor.trim();

  useEffect(() => {
    if (!aberto || confirmado || termo.length < 2) {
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
  }, [termo, aberto, confirmado, buscar]);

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
  const mostra = aberto && !confirmado && termo.length >= 2;

  return (
    <div className="busca">
      <input
        ref={entrada} id={id} className="entrada" type="text" role="combobox" autoComplete="off" spellCheck={false} maxLength={120}
        aria-expanded={mostra} aria-controls={lista} aria-autocomplete="list" aria-activedescendant={ativo >= 0 ? `${lista}-${ativo}` : undefined}
        aria-invalid={!!erro} aria-describedby={erro ? `${id}-erro` : undefined}
        value={valor} placeholder={dica} disabled={desativado}
        onChange={(e) => { aoDigitar(e.target.value); setAberto(true); }}
        onFocus={() => setAberto(true)} onBlur={() => setAberto(false)} onKeyDown={tecla}
      />
      {confirmado && <Check className="marca" size={18} aria-label="Encontrado no cadastro" />}
      {valor && !desativado && <button type="button" className="limpar" aria-label="Limpar" onClick={() => { aoDigitar(""); entrada.current?.focus(); }}><X size={16} /></button>}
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
