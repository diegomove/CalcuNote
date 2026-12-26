import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const {
  VERCEL_ENV,
  VERCEL_TARGET_ENV,
  VERCEL_GIT_COMMIT_REF,
  SENTRY_AUTH_TOKEN,
} = process.env;

/**
 * Para todas las páginas (ADR-0032). La CSP no limita los scripts: harían
 * falta los de Next, Google, Cloudflare y Vercel, y la app no pinta HTML ajeno.
 */
const cabeceras = [
  // Nadie puede meter la app en un marco para engañar con los clics.
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // A otras webs, solo el dominio: nunca qué semestre se estaba viendo.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: cabeceras }],
  env: {
    // Para separar en Sentry los errores de cada entorno (issue #4).
    SENTRY_ENTORNO:
      VERCEL_ENV === "production"
        ? "production"
        : VERCEL_GIT_COMMIT_REF === "staging"
          ? "staging"
          : (VERCEL_TARGET_ENV ?? VERCEL_ENV ?? "local"),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// El plugin conecta next-intl con Next.js (lee src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin();

export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: SENTRY_AUTH_TOKEN,
  telemetry: false,
  silent: !SENTRY_AUTH_TOKEN,
  // Con el token se suben los source maps y se borran: nunca se publican. Sin
  // él (en local, en la CI) ni se generan.
  sourcemaps: SENTRY_AUTH_TOKEN
    ? { delete: true }
    : { upload: false, injectDebugIds: false },
  // Solo errores: nada de medir el rendimiento.
  buildTimeInstrumentation: false,
  routeManifestInjection: false,
  suppressOnRouterTransitionStartWarning: true,
  bundleSizeOptimizations: {
    excludeTracing: true,
    excludeDebugStatements: true,
  },
});
