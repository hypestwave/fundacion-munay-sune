import{NextRequest,NextResponse}from"next/server";
import{currentUser}from"@/src/lib/auth";
import{getPool}from"@/src/lib/db";
import{apiError}from"@/src/lib/api";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const adminEmail="darioalejandrovv@gmail.com";
const isAdmin=(user:{email:string;role:string}|null)=>Boolean(user&&user.role==="ADMIN"&&user.email.toLowerCase()===adminEmail);

export async function POST(request:NextRequest){
  try{
    let body:any;try{body=await request.json()}catch{return NextResponse.json({error:"Envía el formulario en formato JSON."},{status:400})}
    if(String(body?.website||"").trim())return NextResponse.json({ok:true});
    const name=String(body?.name||"").trim().slice(0,160),email=String(body?.email||"").trim().toLowerCase().slice(0,190),organization=String(body?.organization||"").trim().slice(0,220)||null,subject=String(body?.subject||"").trim().slice(0,220),message=String(body?.message||"").trim().slice(0,5000),kind=["API","COLLABORATION","GENERAL"].includes(body?.inquiryType)?body.inquiryType:"GENERAL";
    if(name.length<2||!/^[-+\w.]+@[-\w.]+\.[A-Za-z]{2,}$/.test(email)||subject.length<3||message.length<20)return NextResponse.json({error:"Revisa nombre, correo, asunto y mensaje (mínimo 20 caracteres)."},{status:400});
    const [result]:any=await getPool().execute("INSERT INTO fms_contact_inquiries(name,email,organization,inquiry_type,subject,message) VALUES(?,?,?,?,?,?)",[name,email,organization,kind,subject,message]);
    const id=Number(result.insertId),key=process.env.RESEND_API_KEY,from=process.env.RESEND_FROM_EMAIL;
    if(key&&from){
      try{const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({from,to:[adminEmail],subject:`[Munay Sune] ${kind}: ${subject}`,text:`Nuevo mensaje desde el formulario de Fundación Munay Sune\n\nNombre: ${name}\nCorreo: ${email}\nOrganización: ${organization||"No informada"}\nTipo: ${kind}\n\n${message}\n\nBandeja: https://fundacion-munay-sune.vercel.app/observatorio`}),signal:AbortSignal.timeout(9000)});if(sent.ok)await getPool().execute("UPDATE fms_contact_inquiries SET notified_at=CURRENT_TIMESTAMP WHERE id=?",[id])}catch{}
    }
    return NextResponse.json({ok:true,message:"Tu mensaje quedó registrado. La Fundación Munay Sune se pondrá en contacto contigo."},{status:201});
  }catch(error){return apiError(error)}
}

export async function GET(){
  try{const user=await currentUser();if(!isAdmin(user))return NextResponse.json({error:"No tienes acceso a esta bandeja."},{status:403});const [rows]:any=await getPool().execute("SELECT id,name,email,organization,inquiry_type inquiryType,subject,message,read_at readAt,notified_at notifiedAt,created_at createdAt FROM fms_contact_inquiries ORDER BY read_at IS NULL DESC,created_at DESC LIMIT 50");const unreadCount=rows.filter((row:any)=>!row.readAt).length;return NextResponse.json({unreadCount,rows},{headers:{"Cache-Control":"no-store"}})}catch(error){return apiError(error)}
}
