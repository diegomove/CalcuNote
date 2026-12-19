export type Escala = {
  tipo: "numerica_lineal";
  min: number;
  max: number;
  aprobado: number;
  decimales: number;
};

export type Hoja = {
  id: string;
  nombre: string;
  peso: number;
  minimo?: number;
  /** null = hueco (todavía sin nota). */
  nota: number | null;
};

export type Bloque = {
  id: string;
  nombre: string;
  /** Con opciones de evaluación en el padre, el peso lo da cada opción y este no se usa. */
  peso: number;
  minimo?: number;
  hijos: Componente[];
  /** Varias formas de ponderar a los hijos (p. ej. continua o final). */
  evaluacion?: OpcionesEvaluacion;
};

/** Una forma de evaluar un nivel: pesos (y mínimos) para sus hijos. */
export type Opcion = {
  id: string;
  nombre: string;
  /** Peso de cada hijo, por id. Un hijo que no aparece pesa 0: no cuenta. */
  pesos: Record<string, number>;
  /**
   * Mínimos propios de esta opción, por id de hijo. Si un hijo no aparece,
   * hereda su mínimo; null quita el mínimo en esta opción.
   */
  minimos?: Record<string, number | null>;
};

export type OpcionesEvaluacion = {
  /** mejor: cuenta la que más nota da. elegida: la que el alumno escogió. */
  modo: "mejor" | "elegida";
  /** Id de la opción escogida (modo elegida). */
  elegida?: string;
  opciones: Opcion[];
};

/** Qué opción se está aplicando en un nivel (null = el nivel raíz). */
export type OpcionAplicada = { bloqueId: string | null; opcionId: string };

export type Componente = Hoja | Bloque;

export type Asignatura = {
  escala: Escala;
  creditos: number;
  objetivo?: number;
  tope?: number;
  componentes: Componente[];
  evaluacion?: OpcionesEvaluacion;
};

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

/** En modo «mejor», una opción que habría dado más nota pero incumple un mínimo. */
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
      /** Opciones con las que se ha calculado (la que pide menos, en modo «mejor»). */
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
      notaNecesaria: NotaNecesaria;
    };
