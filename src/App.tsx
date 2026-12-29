import { useCallback, useEffect, useState } from "react";
import { ErroApi, verAcesso } from "./api";
import Codigo from "./Codigo";
import Formulario from "./Formulario";
import Moldura, { TEXTO, TITULO } from "./Moldura";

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

  if (estado === "liberado") return <Formulario />;
  return (
    <Moldura titulo={TITULO} texto={TEXTO}>
      <div className="meio">
        {estado === "verificando" && <p role="status" className="ajuda">Carregando…</p>}
        {estado === "codigo" && <Codigo aoEntrar={() => setEstado("liberado")} />}
        {estado === "falha" && (
          <div className="caixa" role="alert">
            <h2>Não foi possível abrir</h2>
            <p>{falha}</p>
            <button className="btn primario" onClick={verificar}>Tentar de novo</button>
          </div>
        )}
      </div>
    </Moldura>
  );
}
