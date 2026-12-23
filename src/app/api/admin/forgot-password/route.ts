import { NextRequest,NextResponse } from "next/server";
import { createHash,randomBytes } from "node:crypto";
import { z } from "zod";
import { getPool } from "@/lib/db";
export const runtime="nodejs";
const schema=z.object({email:z.string().trim().email().max(254)});
const ADMIN_EMAIL="maarifabooks55@gmail.com";
export async function POST(request:NextRequest){
 const appUrl=process.env.NEXT_PUBLIC_APP_URL;const origin=request.headers.get("origin");
 if(!appUrl||!origin||origin!==new URL(appUrl).origin)return NextResponse.json({error:"Ombi halijaruhusiwa."},{status:403});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success||parsed.data.email.toLowerCase()!==ADMIN_EMAIL)return NextResponse.json({ok:true,message:"Ikiwa barua pepe hii ni ya Admin, utapokea kiungo cha kubadilisha nenosiri."});
 const email=parsed.data.email.toLowerCase();const client=await getPool().connect();
 try{
  const admin=await client.query("select id from accounts where role='admin' and lower(email)=$1 limit 1",[email]);
  if(!admin.rowCount)return NextResponse.json({ok:true,message:"Ikiwa barua pepe hii ni ya Admin, utapokea kiungo cha kubadilisha nenosiri."});
  const recent=await client.query("select count(*)::int as total from admin_password_resets where email=$1 and created_at>now()-interval '1 hour'",[email]);
  if(recent.rows[0].total>=3)return NextResponse.json({ok:true,message:"Ombi limepokelewa. Subiri kidogo kabla ya kujaribu tena."});
  const token=randomBytes(32).toString("hex");const tokenHash=createHash("sha256").update(token).digest("hex");
  await client.query("begin");
  await client.query("update admin_password_resets set used_at=now() where email=$1 and used_at is null",[email]);
  await client.query("insert into admin_password_resets(email,token_hash,expires_at) values($1,$2,now()+interval '30 minutes')",[email,tokenHash]);
  await client.query("commit");
  const resetUrl=new URL("/admin/reset-password",appUrl);resetUrl.searchParams.set("token",token);
  const from=process.env.RESEND_FROM_EMAIL||"MaarifaBooks <onboarding@resend.dev>";
  const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from,to:[email],subject:"Badilisha nenosiri la Admin - MaarifaBooks",html:`<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033"><h2>MaarifaBooks</h2><p>Tumepokea ombi la kubadilisha nenosiri la akaunti ya Admin.</p><p><a href="${resetUrl.toString()}" style="display:inline-block;padding:12px 20px;background:#b91c1c;color:#fff;text-decoration:none;border-radius:8px">Weka nenosiri jipya</a></p><p>Kiungo kitaisha baada ya dakika 30. Ikiwa hukuomba mabadiliko haya, puuza ujumbe huu.</p></div>`})});
  if(!mail.ok){await client.query("update admin_password_resets set used_at=now() where token_hash=$1",[tokenHash]);return NextResponse.json({error:"Barua pepe haikutumwa. Hakiki mipangilio ya Resend."},{status:502});}
  return NextResponse.json({ok:true,message:"Ikiwa barua pepe hii ni ya Admin, utapokea kiungo cha kubadilisha nenosiri."});
 }catch{await client.query("rollback").catch(()=>undefined);return NextResponse.json({error:"Huduma haipatikani kwa sasa."},{status:503});}finally{client.release();}
}