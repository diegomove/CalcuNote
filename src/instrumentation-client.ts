import { vigilarNavegador } from "@/observabilidad/navegador";

// Next lo ejecuta en el navegador antes de que la página responda (issue #4).
vigilarNavegador();
