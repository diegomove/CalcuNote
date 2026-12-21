export { calcularAsignatura } from "./calculo";
export {
  carreraActual,
  carreraReciente,
  claveAsignatura,
  estadisticasCarrera,
  type EstadisticasCarrera,
  type IntentoCarrera,
  type NotaDestacada,
  type SemestreCarrera,
} from "./carrera";
export {
  esquemaAsignatura,
  esquemaCarrera,
  esquemaComponente,
  esquemaEscala,
  esquemaOpcionesEvaluacion,
  esquemaSemestre,
  type SemestreNuevo,
} from "./esquemas";
export { escalasPredefinidas } from "./escalas-predefinidas";
export { formatearNota } from "./formato";
export { aOtraEscala, convertirNota } from "./cambio-escala";
export { conNotasDe } from "./notas";
export {
  creditosConseguidos,
  desnormalizar,
  estadisticasSemestre,
  mediaSemestre,
  normalizar,
  notasPendientes,
  type EstadisticasSemestre,
} from "./semestre";
export type {
  Asignatura,
  Bloque,
  Bonus,
  Componente,
  ErrorAsignatura,
  EstadoAsignatura,
  Escala,
  Hoja,
  MinimoIncumplido,
  Motivo,
  MotivoImposible,
  NotaNecesaria,
  Opcion,
  OpcionAplicada,
  OpcionDescartada,
  OpcionesEvaluacion,
  ResultadoAsignatura,
} from "./tipos";
export { sinAprobar, vaciarNotas } from "./repetir";
export { posicionEntre, reordenar } from "./posicion";
