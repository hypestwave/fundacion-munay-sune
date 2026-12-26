import { cookies } from "next/headers";
import { createHash,randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { getPool } from "./db";
export type Role="ADMIN"|"EDITOR"|"ANALYST"|"READER";
export type AuthUser={id:number;email:string;displayName:string;role:Role};
const cookieName="munay_observatorio_session";
const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
export async function currentUser():Promise<AuthUser|null>{const token=(await cookies()).get(cookieName)?.value;if(!token)return null;const [rows]=await getPool().execute<any[]>("SELECT u.id,u.email,u.display_name AS displayName,u.role FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>NOW() AND u.active=1 LIMIT 1",[hash(token)]);return rows[0]||null;}
export async function loginUser(email:string,password:string){const [rows]=await getPool().execute<any[]>("SELECT id,email,display_name AS displayName,role,password_hash AS passwordHash,active FROM users WHERE email=? LIMIT 1",[email.trim().toLowerCase()]);const u=rows[0];if(!u?.active||!(await bcrypt.compare(password,u.passwordHash)))return null;const token=randomBytes(32).toString("base64url");const expires=new Date(Date.now()+8*60*60*1000);await getPool().execute("INSERT INTO auth_sessions(user_id,token_hash,expires_at) VALUES(?,?,?)",[u.id,hash(token),expires]);return{token,expires,user:{id:u.id,email:u.email,displayName:u.displayName,role:u.role as Role}};}
export async function removeSession(token:string|undefined){if(token)await getPool().execute("DELETE FROM auth_sessions WHERE token_hash=?",[hash(token)]);}
export async function canWrite(required:Role[]=["ADMIN","EDITOR"]){const u=await currentUser();return u&&required.includes(u.role)?u:null;}
export async function audit(userId:number,action:string,entity?:string,entityId?:string,details?:unknown){await getPool().execute("INSERT INTO audit_logs(user_id,action,entity,entity_id,details) VALUES(?,?,?,?,?)",[userId,action,entity||null,entityId||null,details?JSON.stringify(details):null]);}
export const sessionCookieName=cookieName;
