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
  esquemaCurso,
  esquemaEscala,
  esquemaOpcionesEvaluacion,
  esquemaSemestre,
  type SemestreNuevo,
} from "./esquemas";
export { escalasPredefinidas } from "./escalas-predefinidas";
export { formatearNota } from "./formato";
export { aOtraEscala, convertirNota } from "./cambio-escala";
export {
  cambiosDelPanel,
  combinarCambios,
  conNotasDe,
  conValores,
  valoresDelPanel,
  type Cambios,
  type Conflicto,
  type ValoresPanel,
  type ValorPanel,
} from "./notas";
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
export { firmaEstructura, sinAprobar, vaciarNotas } from "./repetir";
export { posicionEntre, reordenar } from "./posicion";
export { aliasValido, FORMATO_ALIAS, sugerirAlias } from "./alias";
export { esquemaEntradaCatalogo, type EntradaCatalogo } from "./catalogo";
export { paraPublicar } from "./publicar";
export {
  esquemaReporte,
  MAXIMO_DETALLE,
  MOTIVOS_REPORTE,
  type MotivoReporte,
} from "./reportes";
export { diferencias, type Diferencia } from "./diferencias";
export {
  aCsv,
  DECIMALES,
  esquemaDatosExportados,
  expedientes,
  SEPARADORES,
  tablaAsignaturas,
  tablaCarreras,
  tablaNotas,
  tablaSemestres,
  type Celda,
  type DatosExportados,
  type FormatoCsv,
  type HojaDeLectura,
  type Tabla,
} from "./exportar";
