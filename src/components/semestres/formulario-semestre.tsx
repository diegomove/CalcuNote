"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { Boton, Campo } from "@/components/ui";
import {
  crearSemestre,
  type EstadoCrearSemestre,
} from "@/server/semestres/acciones";

const inicial: EstadoCrearSemestre = { creados: 0 };

/**
 * Formulario para crear un semestre. Funciona también sin JavaScript (es un
 * <form> con una Server Action). Si hay un error, lo escrito se conserva.
 */
export function FormularioSemestre() {
  const t = useTranslations("Semestres");
  const [estado, enviar, enviando] = useActionState(crearSemestre, inicial);
  const { errores, valores } = estado;

  return (
    <form action={enviar} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-4">
        <Campo
          id="semestre-nombre"
          name="nombre"
          etiqueta={t("nombre")}
          defaultValue={valores?.nombre}
          error={errores?.nombre && t("errores.nombre")}
          autoComplete="off"
          maxLength={80}
          required
        />
        <Campo
          id="semestre-curso"
          className="sm:max-w-sm"
          name="cursoAcademico"
          etiqueta={t("curso")}
          ayuda={t("cursoAyuda")}
          defaultValue={valores?.cursoAcademico}
          error={errores?.cursoAcademico && t("errores.cursoAcademico")}
          // Sin inputMode="numeric": el teclado numérico del iPhone no tiene guion.
          autoComplete="off"
        />
      </div>
      {errores?.general && (
        <p role="alert" className="text-md text-alerta">
          {t("errores.guardar")}
        </p>
      )}
      <Boton type="submit" disabled={enviando} className="self-start">
        {enviando ? t("creando") : t("crear")}
      </Boton>
    </form>
  );
}
