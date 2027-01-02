import {NextRequest,NextResponse} from "next/server";
import {getPool} from "@/src/lib/db";
import {currentUser} from "@/src/lib/auth";
import {apiError} from "@/src/lib/api";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){try{const user=await currentUser();if(!user||!(["ADMIN","EDITOR"].includes(user.role)))return NextResponse.json({error:"Se requiere rol editor."},{status:403});const id=Number((await params).id);if(!Number.isSafeInteger(id)||id<1)return NextResponse.json({error:"Fuente inválida."},{status:400});const [rows]:any=await getPool().execute("SELECT id,title,original_url originalUrl,byte_size byteSize,sha256,fetched_at fetchedAt FROM fms_source_documents WHERE source_id=? ORDER BY fetched_at DESC,id DESC",[id]);return NextResponse.json({documents:rows},{headers:{"Cache-Control":"no-store, max-age=0"}})}catch(error){return apiError(error)}}
