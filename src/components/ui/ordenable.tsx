"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslations } from "next-intl";
import {
  useId,
  useState,
  useTransition,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";

import { unir } from "./unir";

/** Lo que recibe cada elemento para pintarse ordenable. */
export type PropsOrdenable = {
  /** Para el elemento que se mueve (la fila o el panel entero). */
  ref: Ref<HTMLElement>;
  style: CSSProperties;
  /** El asa: el botón con el que se arrastra (o se mueve con el teclado). */
  asa: ReactNode;
  arrastrando: boolean;
};

/**
 * Una lista que se reordena arrastrando un asa (issue #12): con el ratón, con
 * el dedo o con el teclado (Espacio para cogerla, flechas, Espacio para
 * soltarla), con avisos para lectores de pantalla. Se mueve en pantalla al
 * momento; si el servidor no lo guarda, vuelve a su sitio.
 */
export function Ordenable<T extends { id: string }>({
  elementos,
  nombre,
  alMover,
  rejilla = false,
  children,
}: {
  elementos: T[];
  /** El nombre de cada elemento, para el asa y los avisos. */
  nombre: (elemento: T) => string;
  /** Guarda el movimiento: el id y el del que queda justo antes (o null). */
  alMover: (id: string, despuesDe: string | null) => Promise<{ ok: boolean }>;
  /** En rejilla (varias columnas) o en lista vertical. */
  rejilla?: boolean;
  children: (elemento: T, props: PropsOrdenable) => ReactNode;
}) {
  const t = useTranslations("Ordenar");
  // El orden en pantalla. Si llega otro del servidor (se añade o se borra
  // algo, o se guarda un movimiento), manda ese.
  const clave = elementos.map((e) => e.id).join();
  const [orden, setOrden] = useState({
    clave,
    ids: elementos.map((e) => e.id),
  });
  if (orden.clave !== clave)
    setOrden({ clave, ids: elementos.map((e) => e.id) });
  const porId = new Map(elementos.map((e) => [e.id, e]));
  const lista = orden.ids.flatMap((id) => porId.get(id) ?? []);
  const [, empezar] = useTransition();
  // Un id estable: si no, dnd-kit genera uno distinto en el servidor y en el
  // navegador, y la hidratación no cuadra.
  const idContexto = useId();

  const sensores = useSensors(
    // Unos píxeles de margen: un toque en el asa no empieza a arrastrar.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const nombreDe = (id: string | number) => {
    const e = porId.get(String(id));
    return e ? nombre(e) : "";
  };
  const posicionDe = (id: string | number) => orden.ids.indexOf(String(id)) + 1;

  const alSoltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const antes = orden.ids;
    const ids = arrayMove(
      antes,
      antes.indexOf(String(active.id)),
      antes.indexOf(String(over.id)),
    );
    const indice = ids.indexOf(String(active.id));
    setOrden({ clave: orden.clave, ids });
    empezar(async () => {
      const { ok } = await alMover(String(active.id), ids[indice - 1] ?? null);
      if (!ok) setOrden({ clave: orden.clave, ids: antes });
    });
  };

  return (
    <DndContext
      id={idContexto}
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragEnd={alSoltar}
      accessibility={{
        // Los avisos, fuera de la lista: dentro de un <ul> solo caben <li>.
        container: typeof document === "undefined" ? undefined : document.body,
        screenReaderInstructions: { draggable: t("instrucciones") },
        announcements: {
          onDragStart: ({ active }) =>
            t("cogido", {
              nombre: nombreDe(active.id),
              posicion: posicionDe(active.id),
              total: orden.ids.length,
            }),
          // Sin aviso mientras sigue en su sitio: taparía el de «cogido».
          onDragOver: ({ active, over }) =>
            over && over.id !== active.id
              ? t("encima", {
                  nombre: nombreDe(active.id),
                  posicion: posicionDe(over.id),
                  total: orden.ids.length,
                })
              : undefined,
          onDragEnd: ({ active, over }) =>
            over
              ? t("soltado", {
                  nombre: nombreDe(active.id),
                  posicion: posicionDe(over.id),
                  total: orden.ids.length,
                })
              : t("cancelado", { nombre: nombreDe(active.id) }),
          onDragCancel: ({ active }) =>
            t("cancelado", { nombre: nombreDe(active.id) }),
        },
      }}
    >
      <SortableContext
        items={orden.ids}
        strategy={rejilla ? rectSortingStrategy : verticalListSortingStrategy}
      >
        {lista.map((e) => (
          <Elemento
            key={e.id}
            id={e.id}
            etiqueta={t("mover", { nombre: nombre(e) })}
            // Con uno solo no hay nada que ordenar: sin asa.
            conAsa={lista.length > 1}
          >
            {(props) => children(e, props)}
          </Elemento>
        ))}
      </SortableContext>
    </DndContext>
  );
}

function Elemento({
  id,
  etiqueta,
  conAsa,
  children,
}: {
  id: string;
  etiqueta: string;
  conAsa: boolean;
  children: (props: PropsOrdenable) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  return children({
    ref: setNodeRef,
    style: {
      transform: CSS.Translate.toString(transform),
      transition,
      // El que se arrastra, por encima de los demás.
      ...(isDragging ? { position: "relative", zIndex: 10 } : {}),
    },
    arrastrando: isDragging,
    asa: conAsa ? (
      <button
        type="button"
        ref={setActivatorNodeRef}
        aria-label={etiqueta}
        {...attributes}
        {...listeners}
        className={unir(
          "flex h-11 w-full min-w-0 shrink-0 touch-none items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-texto",
          isDragging ? "cursor-grabbing" : "cursor-grab",
        )}
      >
        <IconoAsa />
      </button>
    ) : null,
  });
}

/** Seis puntos: lo que se coge para arrastrar. */
function IconoAsa() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="currentColor"
    >
      {[6, 10, 14].flatMap((y) =>
        [7.5, 12.5].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />
        )),
      )}
    </svg>
  );
}
