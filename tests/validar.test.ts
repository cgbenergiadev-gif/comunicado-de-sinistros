import { expect, test } from "bun:test";
import { setorDe, validar } from "../shared/comunicado";

export const valido = {
  id: "3f0e8b7a-1c2d-4e5f-8a9b-0c1d2e3f4a5b",
  responsavelNome: "Ana Teste", responsavelCargo: "Supervisor", responsavelChapa: null,
  tipo: "Típico", gravidade: "Leve", local: "Bacabal", data: "2026-12-29", hora: "14:00",
  colaboradorNome: "Beto Teste", colaboradorChapa: null, setor: "GOMAN", equipe: "MA-BCB-O001M",
  atividade: "Poda", lesao: "Corte na mão", descricao: "Relato", afastamento: false,
};
const agora = new Date("2026-12-29T17:30:00Z"); // 14:30 no Maranhão

test("aceita um comunicado completo", () => expect(validar(valido, agora).erros).toEqual({}));
test("aponta todos os campos vazios", () => expect(Object.keys(validar({}, agora).erros).length).toBe(15));
test("espaços não contam como preenchido", () => expect(validar({ ...valido, local: "   " }, agora).erros.local).toBeDefined());
test("recusa futuro no fuso do Maranhão", () => {
  expect(validar({ ...valido, hora: "14:31" }, agora).erros.hora).toBeDefined();
  expect(validar({ ...valido, data: "2026-12-30" }, agora).erros.data).toBeDefined();
  // 22h no Maranhão já é o dia seguinte em UTC
  expect(validar({ ...valido, data: "2026-12-30", hora: "01:00" }, new Date("2026-12-30T01:00:00Z")).erros.data).toBeDefined();
  expect(validar({ ...valido, data: "2026-12-28", hora: "23:59" }, agora).erros).toEqual({});
});
test("recusa data que não existe", () => expect(validar({ ...valido, data: "2026-02-30" }, agora).erros.data).toBeDefined());
test("recusa opção fora da lista e afastamento sem resposta", () => {
  const { erros } = validar({ ...valido, tipo: "Outro", gravidade: "x", setor: "RH", afastamento: null }, agora);
  expect(Object.keys(erros).sort()).toEqual(["afastamento", "gravidade", "setor", "tipo"]);
});
test("FROTA vira OFI e gerência desconhecida fica em branco", () => {
  expect(setorDe("FROTA")).toBe("OFI");
  expect(setorDe("goman")).toBe("GOMAN");
  expect(setorDe("SESMT")).toBe("");
});
