import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { EMPRESA } from "../shared/comunicado";

export const TITULO = "Comunicado de Sinistros";
export const TEXTO = `Empresa: ${EMPRESA}. O comunicado chega na hora ao Gestão de Sinistro.`;

/** O losango da marca CGB, em facetas. */
const Losango = () => (
  <svg className="losango" viewBox="0 0 200 260" aria-hidden="true">
    <path fill="#b3354f" d="M100 0 0 130h58l42-55z" />
    <path fill="#8c1c3d" d="M100 0v75l42 55h58z" />
    <path fill="#5c1129" d="M200 130h-58l-42 55v75z" />
    <path fill="#d9485f" d="M0 130l100 130v-75l-42-55z" />
  </svg>
);

export interface Etapa {
  id: string;
  nome: string;
  faltam: number;
}

/** Painel da marca ao lado (computador) ou no topo (celular), com o andamento do preenchimento. */
export default function Moldura({ titulo, texto, etapas, children }: { titulo: string; texto: string; etapas?: Etapa[]; children: ReactNode }) {
  return (
    <div className="moldura">
      <header className="painel">
        <Losango />
        <img src="/logo-cgb-escuro.png" alt="CGB" className="logo" />
        <div className="painel-texto">
          <h1>{titulo}</h1>
          <p>{texto}</p>
        </div>
      </header>
      {etapas && (
        <nav className="etapas" aria-label="Partes do comunicado">
          {etapas.map((e) => (
            <button key={e.id} type="button" className={e.faltam ? "etapa" : "etapa feita"} onClick={() => document.getElementById(e.id)?.scrollIntoView({ block: "start" })}>
              <span className="bola">{!e.faltam && <Check size={14} strokeWidth={3} />}</span>
              <b>{e.nome}</b>
              <small>{e.faltam === 0 ? "Completo" : e.faltam === 1 ? "Falta 1 campo" : `Faltam ${e.faltam} campos`}</small>
            </button>
          ))}
        </nav>
      )}
      <main className="conteudo">{children}</main>
    </div>
  );
}
