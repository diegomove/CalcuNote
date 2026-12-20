export type {
  Asignatura,
  Bloque,
  Bonus,
  Componente,
  Escala,
  Hoja,
  Opcion,
  OpcionesEvaluacion,
} from "./esquemas";

/** Qué opción se está aplicando en un nivel (null = el nivel raíz). */
export type OpcionAplicada = { bloqueId: string | null; opcionId: string };

export type ErrorAsignatura = {
  tipo: "pesos_incompletos";
  /** null = el nivel raíz de la asignatura. */
  bloqueId: string | null;
  /** La opción cuyos pesos no llegan a 100, si el nivel tiene opciones. */
  opcionId?: string;
  suma: number;
};

export type MinimoIncumplido = {
  tipo: "minimo_incumplido";
  componenteId: string;
  minimo: number;
  nota: number;
};

/**
 * Una opción que no se aplica por un mínimo incumplido: en modo «mejor», si
 * habría dado más nota; en modo «en orden», siempre que se salte.
 */
export type OpcionDescartada = {
  tipo: "opcion_descartada";
  bloqueId: string | null;
  opcionId: string;
  componenteId: string;
  minimo: number;
  nota: number;
};

/** Explicación de por qué la nota es la que es. El texto lo pone la interfaz. */
export type Motivo = MinimoIncumplido | OpcionDescartada;

/** Por qué ya no se puede llegar al objetivo. */
export type MotivoImposible =
  | MinimoIncumplido
  | { tipo: "objetivo_inalcanzable"; objetivo: number }
  | { tipo: "minimo_inalcanzable"; componenteId: string; minimo: number };

export type EstadoAsignatura = "aprobada" | "suspensa" | "en_curso";

export type NotaNecesaria =
  | { tipo: "sin_huecos" }
  /** Se llega al objetivo saque lo que saque en los huecos. */
  | { tipo: "asegurado" }
  | { tipo: "imposible"; motivo: MotivoImposible }
  | {
      tipo: "por_hueco";
      /** Nota que necesita cada hueco, por id (nunca por debajo del mínimo de la escala). */
      notas: Record<string, number>;
      /** Opciones con las que se ha calculado: la que pide menos en modo «mejor», la rama más exigente aún posible en modo «en orden». */
      opciones: OpcionAplicada[];
    };

export type ResultadoAsignatura =
  | { valida: false; errores: ErrorAsignatura[] }
  | {
      valida: true;
      notaActual: number;
      estado: EstadoAsignatura;
      motivos: Motivo[];
      opcionesAplicadas: OpcionAplicada[];
      /**
       * Niveles «en orden» y las opciones que aún pueden aplicarse en cada
       * uno. Con una sola, la rama ya está decidida aunque falten notas (la
       * condición se cumple seguro o las anteriores ya no se pueden cumplir).
       */
      opcionesPosibles: { bloqueId: string | null; opcionIds: string[] }[];
      notaNecesaria: NotaNecesaria;
    };
