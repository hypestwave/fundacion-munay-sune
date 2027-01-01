import { NextRequest, NextResponse } from "next/server";
import { getAtlasDay, latestAtlasDate } from "@/src/lib/energy-atlas";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
  try{
    const latest=await latestAtlasDate();
    const date=req.nextUrl.searchParams.get("date")||latest;
    const earliest=new Date(Date.parse(latest)-6*86400000).toISOString().slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<earliest||date>latest)
      return NextResponse.json({error:"Selecciona una fecha dentro de los siete días disponibles."},{status:400});
    return NextResponse.json({latest,day:await getAtlasDay(date)});
  }catch(error){const code=error instanceof Error?error.message:"ATLAS_SOURCE_ERROR";return NextResponse.json({error:code==="DATABASE_URL_MISSING"||code==="MYSQL_SSL_CA_REQUIRED"?"El Atlas requiere la conexión segura a MySQL.":"No fue posible consultar las series de XM."},{status:503});}
}
