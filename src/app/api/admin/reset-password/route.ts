import { NextRequest,NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getPool } from "@/lib/db";
export const runtime="nodejs";
const schema=z.object({token:z.string().regex(/^[a-f0-9]{64}$/),password:z.string().min(16).max(128)});
export async function POST(request:NextRequest){
 const appUrl=process.env.NEXT_PUBLIC_APP_URL;const origin=request.headers.get("origin");
 if(!appUrl||!origin||origin!==new URL(appUrl).origin)return NextResponse.json({error:"Ombi halijaruhusiwa."},{status:403});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Weka nenosiri lenye angalau herufi 16 na kiungo halali."},{status:400});
 const tokenHash=createHash("sha256").update(parsed.data.token).digest("hex");const passwordHash=await hash(parsed.data.password,12);const client=await getPool().connect();
 try{
  await client.query("begin");
  const found=await client.query("select id,email from admin_password_resets where token_hash=$1 and used_at is null and expires_at>now() for update",[tokenHash]);const reset=found.rows[0];
  if(!reset||reset.email!=="maarifabooks55@gmail.com"){await client.query("rollback");return NextResponse.json({error:"Kiungo kimeisha muda au tayari kimetumika. Omba kiungo kipya."},{status:400});}
  const updated=await client.query("update accounts set password_hash=$1 where role='admin' and lower(email)=$2 returning id",[passwordHash,reset.email]);
  if(!updated.rowCount){await client.query("rollback");return NextResponse.json({error:"Akaunti ya Admin haijapatikana."},{status:404});}
  await client.query("update admin_password_resets set used_at=now() where email=$1 and used_at is null",[reset.email]);
  await client.query("delete from password_login_attempts where role='admin' and email=$1",[reset.email]);
  await client.query("commit");return NextResponse.json({ok:true,message:"Nenosiri limebadilishwa. Sasa unaweza kuingia."});
 }catch{await client.query("rollback").catch(()=>undefined);return NextResponse.json({error:"Imeshindikana kubadilisha nenosiri. Jaribu tena."},{status:503});}finally{client.release();}
}