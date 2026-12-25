#!/usr/bin/env bash
# Sustituye los datos de una base por los de una copia ya descifrada (ver
# docs/copias.md). BORRA los que haya. Se ejecuta dentro del contenedor de
# Postgres; DESTINO es la dirección de la base. O sale todo bien, o no cambia
# nada: va en una sola transacción.
set -euo pipefail
copia=$1

{
  echo "begin;"
  echo "set local client_min_messages = warning;"
  # Sin triggers ni comprobaciones: los datos ya las pasaron.
  echo "set local session_replication_role = replica;"
  echo "truncate auth.users cascade;"
  psql "$DESTINO" -v ON_ERROR_STOP=1 -qAt -c \
    "select format('truncate public.%I cascade;', tablename) from pg_tables where schemaname = 'public'"
  pg_restore --data-only --no-owner --schema=auth -t users -t identities \
    -t sessions -t refresh_tokens -t mfa_amr_claims -f - "$copia"
  pg_restore --data-only --no-owner --schema=public -f - "$copia"
  # Sin esto, los tokens nuevos repetirían id y nadie podría entrar.
  echo "select setval('auth.refresh_tokens_id_seq', (select coalesce(max(id), 0) + 1 from auth.refresh_tokens));"
  echo "commit;"
} | sed '/^SET transaction_timeout/d' |
  psql "$DESTINO" -v ON_ERROR_STOP=1 -q -o /dev/null

echo "Recuperada."
