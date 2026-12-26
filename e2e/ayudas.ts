import { execFileSync } from "node:child_process";

import { expect, type Page } from "@playwright/test";

/** SQL en la base local (la del contenedor de Supabase: igual en la CI). */
export function sql(consulta: string): string {
  return execFileSync(
    "docker",
    [
      "exec",
      "supabase_db_CalcuNote",
      "psql",
      "-U",
      "postgres",
      "-At",
      "-c",
      consulta,
    ],
    { encoding: "utf8" },
  ).trim();
}

/**
 * Una cuenta real con el semestre «Zz n» y el alias «zzn», como tras entrar con Google
 * (ver cuenta.spec.ts).
 */
export async function conCuentaReal(page: Page, n: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(`Zz ${n}`);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  sql(`with u as (update auth.users set is_anonymous = false,
         email = 'e2e-' || id || '@ejemplo.test'
         where id = (select usuario_id from public.semestres where nombre = 'Zz ${n}')
         returning id)
       insert into public.perfiles (usuario_id, alias) select id, 'zz${n}' from u`);
}
