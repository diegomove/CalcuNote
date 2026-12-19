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

export type EstadoAsignatura = "aprobada" | "suspensa" | "en_curso";

export type NotaNecesaria = {
  tipo: "por_hueco";
  /** Nota que necesita cada hueco, por id de hueco. */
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
