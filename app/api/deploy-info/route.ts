import { NextResponse } from "next/server";

export const dynamic="force-dynamic";
export function GET(){
  const productionDomain=process.env.VERCEL_PROJECT_PRODUCTION_URL||"fundacion-munay-sune.vercel.app";
  const deploymentDomain=process.env.VERCEL_URL||productionDomain;
  return NextResponse.json({version:"1.2.2",commit:process.env.VERCEL_GIT_COMMIT_SHA?.slice(0,7)||"local",deploymentUrl:"https://"+deploymentDomain,productionUrl:"https://"+productionDomain},{headers:{"Cache-Control":"no-store"}});
}
