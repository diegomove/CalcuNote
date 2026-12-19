import type mensajes from "../../messages/es.json";

// Le dice a next-intl qué claves existen: t("tiutlo") falla al compilar.
declare module "next-intl" {
  interface AppConfig {
    Locale: "es";
    Messages: typeof mensajes;
  }
}
