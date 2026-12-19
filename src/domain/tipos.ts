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
  peso: number;
  minimo?: number;
  hijos: Componente[];
};

export type Componente = Hoja | Bloque;

export type Asignatura = {
  escala: Escala;
  creditos: number;
  objetivo?: number;
  tope?: number;
  componentes: Componente[];
};

export type ErrorAsignatura = {
  tipo: "pesos_incompletos";
  /** null = el nivel raíz de la asignatura. */
  bloqueId: string | null;
  suma: number;
};

/** Explicación de por qué la nota es la que es. El texto lo pone la interfaz. */
export type Motivo = {
  tipo: "minimo_incumplido";
  componenteId: string;
  minimo: number;
  nota: number;
};

/** Por qué ya no se puede llegar al objetivo. */
export type MotivoImposible =
  | Motivo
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
    };

export type ResultadoAsignatura =
  | { valida: false; errores: ErrorAsignatura[] }
  | {
      valida: true;
      notaActual: number;
      estado: EstadoAsignatura;
      motivos: Motivo[];
      notaNecesaria: NotaNecesaria;
    };
