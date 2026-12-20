import type { Asignatura, Escala } from "@/domain";

// Asignaturas de ejemplo para la página de muestra del design system.

const escala: Escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
};

export type AsignaturaDeMuestra = {
  id: string;
  nombre: string;
  /** Código corto con el que muchos alumnos conocen la asignatura. Opcional. */
  codigo?: string;
  abierta: boolean;
  asignatura: Asignatura;
};

export const asignaturasDeMuestra: AsignaturaDeMuestra[] = [
  {
    id: "calculo",
    nombre: "Cálculo I",
    codigo: "CAL1",
    abierta: true,
    asignatura: {
      escala,
      creditos: 6,
      componentes: [
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 60,
          hijos: [
            { id: "parcial-1", nombre: "Parcial 1", peso: 40, nota: 7 },
            {
              id: "final",
              nombre: "Examen final",
              peso: 60,
              minimo: 4,
              nota: null,
            },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 30, nota: 8 },
        { id: "participacion", nombre: "Participación", peso: 10, nota: null },
      ],
    },
  },
  {
    id: "algebra",
    nombre: "Álgebra lineal",
    codigo: "ALG",
    abierta: false,
    asignatura: {
      escala,
      creditos: 6,
      componentes: [
        { id: "parcial-1", nombre: "Parcial 1", peso: 30, nota: 6.5 },
        { id: "parcial-2", nombre: "Parcial 2", peso: 30, nota: 8 },
        { id: "final", nombre: "Examen final", peso: 40, nota: 7.2 },
      ],
    },
  },
  {
    id: "fisica",
    nombre: "Física I",
    codigo: "FIS1",
    abierta: false,
    asignatura: {
      escala,
      creditos: 6,
      componentes: [
        { id: "laboratorio", nombre: "Laboratorio", peso: 20, nota: 9 },
        { id: "examen", nombre: "Examen", peso: 80, minimo: 5, nota: null },
      ],
    },
  },
  {
    id: "programacion",
    nombre: "Programación",
    codigo: "PRO",
    abierta: true,
    asignatura: {
      escala,
      creditos: 6,
      componentes: [
        {
          id: "practicas",
          nombre: "Prácticas",
          peso: 40,
          hijos: [
            { id: "practica-1", nombre: "Práctica 1", peso: 50, nota: 9.5 },
            { id: "practica-2", nombre: "Práctica 2", peso: 50, nota: null },
          ],
        },
        { id: "examen", nombre: "Examen", peso: 60, minimo: 4, nota: null },
      ],
    },
  },
  {
    id: "quimica",
    nombre: "Química",
    abierta: false,
    asignatura: {
      escala,
      creditos: 6,
      componentes: [
        { id: "parcial", nombre: "Parcial", peso: 50, minimo: 3.5, nota: 2 },
        { id: "final", nombre: "Examen final", peso: 50, nota: null },
      ],
    },
  },
];
