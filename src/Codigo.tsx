import { useState, type FormEvent } from "react";
import { entrar } from "./api";
import { Logo } from "./campos";

/** Pede o código da empresa. `compacto` aparece dentro do formulário quando o acesso expira, sem perder o que foi digitado. */
export default function Codigo({ aoEntrar, compacto = false }: { aoEntrar: () => void; compacto?: boolean }) {
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!codigo.trim()) return setErro("Digite o código da empresa.");
    setEnviando(true);
    setErro("");
    try {
      await entrar(codigo);
      aoEntrar();
    } catch (x) {
      setErro((x as Error).message);
      setEnviando(false);
    }
  }

  const form = (
    <form className="caixa" onSubmit={enviar} noValidate>
      {!compacto && <Logo />}
      <div>
        <h1>{compacto ? "Informe o código de novo" : "Comunicado de Sinistros"}</h1>
        <p>{compacto ? "O acesso deste aparelho expirou. O que você preencheu está guardado." : "Digite o código da empresa. Ele é pedido só uma vez neste aparelho."}</p>
      </div>
      <div className="campo">
        <label htmlFor="codigo">Código da empresa</label>
        <input id="codigo" className="entrada codigo" value={codigo} onChange={(e) => setCodigo(e.target.value)} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} aria-invalid={!!erro} aria-describedby={erro ? "codigo-erro" : undefined} />
        {erro && <p className="erro" id="codigo-erro" role="alert">{erro}</p>}
      </div>
      <button className="btn primario" disabled={enviando}>{enviando ? "Conferindo…" : "Continuar"}</button>
    </form>
  );
  return compacto ? <div className="sobre" role="dialog" aria-modal="true" aria-label="Código da empresa">{form}</div> : <main className="centro">{form}</main>;
}
