import { useCallback, useEffect, useState } from "react";
import { ErroApi, verAcesso } from "./api";
import Codigo from "./Codigo";
import Formulario from "./Formulario";
import { Logo } from "./campos";

type Estado = "verificando" | "codigo" | "liberado" | "falha";

export default function App() {
  const [estado, setEstado] = useState<Estado>("verificando");
  const [falha, setFalha] = useState("");

  const verificar = useCallback(async () => {
    setEstado("verificando");
    try {
      await verAcesso();
      setEstado("liberado");
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) return setEstado("codigo");
      setFalha((e as Error).message);
      setEstado("falha");
    }
  }, []);
  useEffect(() => void verificar(), [verificar]);

  if (estado === "verificando") return <main className="centro" role="status">Carregando…</main>;
  if (estado === "falha")
    return (
      <main className="centro">
        <div className="caixa">
          <Logo />
          <p>{falha}</p>
          <button className="btn" onClick={verificar}>Tentar de novo</button>
        </div>
      </main>
    );
  if (estado === "codigo") return <Codigo aoEntrar={() => setEstado("liberado")} />;
  return <Formulario />;
}
