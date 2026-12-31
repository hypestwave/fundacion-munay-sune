import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd(), true);
const {normalizeCatalogBatch,captureObservatorySnapshot}=await import("../src/lib/observatory-monitoring");
const result=process.argv.includes("--snapshot-only")?{skipped:true}:await normalizeCatalogBatch();
console.log(JSON.stringify(await captureObservatorySnapshot(result),null,2));
const {getPool}=await import("../src/lib/db");
await getPool().end();
