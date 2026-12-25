# Copias de seguridad

El plan gratuito de Supabase no hace copias, así que se hacen a mano (ADR-0033). **Una vez a la semana**, y siempre antes de publicar un cambio de la base de datos.

## Preparación (una vez)

1. En el panel de Supabase, pulsa **Connect** y copia la dirección del **Session pooler**. La conexión directa no vale: el plan gratuito solo la ofrece por IPv6.
2. Crea el archivo de ajustes, fuera del repo:

   ```bash
   mkdir -p ~/.config/calcunote && chmod 700 ~/.config/calcunote
   (umask 077; printf 'COPIA_BD="postgresql://…"\nCOPIA_CLAVE="%s"\n' "$(openssl rand -hex 24)" > ~/.config/calcunote/copias.env)
   ```

3. Abre `~/.config/calcunote/copias.env` con un editor y pon la dirección, con la contraseña de la base de datos en su sitio. Se escribe tal cual, sin corchetes y sin codificar los símbolos.
4. Guarda `COPIA_CLAVE` en un gestor de contraseñas. **Sin ella, las copias no se pueden abrir.**

## Hacer una copia

Con el Supabase local en marcha (`npm run db:start`):

```bash
npm run copia                 # la guarda en ~/copias-calcunote
npm run copia -- comprobar    # restaura la última en una base aparte, y la borra
```

Las de más de 30 días se borran al hacer otra. Conviene guardar la última también fuera del ordenador. Esas hay que borrarlas a mano antes de 30 días: es lo que promete la página de privacidad.

## Recuperar los datos

Solo si se han perdido. **Borra lo que haya en la base de destino**, así que antes hay que hacer una copia de su estado y comprobar la que se va a restaurar.

1. Aplica las migraciones en el proyecto de destino, para que tenga las tablas.
2. Descifra la copia y ponla en el contenedor de Postgres. Pide la clave:

   ```bash
   gpg --decrypt ~/copias-calcunote/calcunote-….dump.gpg |
     docker exec -i supabase_db_CalcuNote sh -c 'cat > /tmp/copia.dump'
   ```

3. Sustituye los datos. `DESTINO` es la dirección del **Session pooler** del proyecto de destino, con su contraseña. Aquí los símbolos sí van codificados (`@` es `%40`, `#` es `%23`):

   ```bash
   read -rs DESTINO && export DESTINO   # pegarla y pulsar Intro: no queda en el historial
   docker exec -i -e DESTINO supabase_db_CalcuNote bash -s /tmp/copia.dump < scripts/recuperar-copia.sh
   ```

   Va en una sola transacción: si algo falla, no cambia nada.

4. Borra la copia sin cifrar: `docker exec supabase_db_CalcuNote rm /tmp/copia.dump`.
5. Borra otra vez las cuentas que se hubieran borrado después de la copia.

Ensayado el 2026-12-25 en local con el usuario `postgres`, el mismo que da Supabase. Hay que repetir el ensayo si cambian las tablas de `auth`.
