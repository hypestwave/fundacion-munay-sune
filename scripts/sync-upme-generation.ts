import { loadEnvConfig } from "@next/env";
import { syncUpmeGenerationProjects } from "../src/lib/energy-upme";

loadEnvConfig(process.cwd(), true);
syncUpmeGenerationProjects().then((result) => {
  console.log(JSON.stringify({ ...result, sourceUrl: result.sourceUrl }, null, 2));
}).catch((error) => {
  console.error(error instanceof Error ? error.message : "No se pudo sincronizar el registro UPME.");
  process.exitCode = 1;
});
