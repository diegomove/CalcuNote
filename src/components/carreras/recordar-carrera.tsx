"use client";

import { useEffect } from "react";

import { COOKIE_CARRERA } from "./cookie";

/** Al ver una carrera en «Mi carrera», la recuerda un año. */
export function RecordarCarrera({ id }: { id: string }) {
  useEffect(() => {
    document.cookie = `${COOKIE_CARRERA}=${encodeURIComponent(id)}; path=/; max-age=31536000; samesite=lax`;
  }, [id]);
  return null;
}
