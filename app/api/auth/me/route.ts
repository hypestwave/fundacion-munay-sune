import {NextResponse} from "next/server";import {currentUser} from "@/src/lib/auth";import {apiError} from "@/src/lib/api";export const runtime="nodejs";
export async function GET(){try{return NextResponse.json({user:await currentUser()})}catch(e){return apiError(e)}}
