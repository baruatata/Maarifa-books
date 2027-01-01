import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";
import { createOtp } from "@/lib/otp";
import { sendSms } from "@/lib/sms";
import { normalizeTanzanianPhone } from "@/lib/phone";
export const runtime="nodejs";
const schema=z.object({phone:z.string().trim().min(9).max(20)});
export async function POST(request:NextRequest){
 const session=await readSession();
 if(!session||session.role!=="admin")return NextResponse.json({error:"Ingia kama Admin kwanza."},{status:401});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Weka namba sahihi."},{status:400});
 const phone=normalizeTanzanianPhone(parsed.data.phone);
 if(!phone)return NextResponse.json({error:"Weka namba ya Tanzania, mfano 0712345678."},{status:400});
 const pool=getPool();const client=await pool.connect();let id:string|null=null;
 try{
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))",["admin-recovery-phone:"+phone]);
  const used=await client.query("select id from accounts where phone=$1 and id<>$2 limit 1",[phone,session.id]);
  if(used.rowCount){await client.query("rollback");return NextResponse.json({error:"Namba hii tayari imetumika kwenye akaunti nyingine."},{status:409});}
  const recent=await client.query("select count(*)::int total from otp_challenges where phone=$1 and purpose='phone_verification' and created_at>now()-interval '15 minutes'",[phone]);
  if(recent.rows[0].total>=3){await client.query("rollback");return NextResponse.json({error:"Umeomba OTP nyingi. Subiri dakika 15."},{status:429});}
  const {code,digest}=createOtp(phone);
  const result=await client.query("insert into otp_challenges(phone,purpose,code_hash,expires_at) values($1,'phone_verification',$2,now()+interval '5 minutes') returning id",[phone,digest]);id=result.rows[0].id;
  await client.query("commit");
  const sent=await sendSms(phone,`Thibitisha namba ya Admin wa MaarifaBooks kwa OTP ${code}. Muda wa matumizi dakika 5.`);
  if(!sent){await pool.query("update otp_challenges set consumed_at=now() where id=$1",[id]);return NextResponse.json({error:"SMS haikutumwa. Jaribu tena baadaye."},{status:503});}
  return NextResponse.json({ok:true,message:"OTP imetumwa. Ingiza msimbo uliopokea."});
 }catch{await client.query("rollback").catch(()=>undefined);return NextResponse.json({error:"Huduma haipatikani."},{status:503});}
 finally{client.release();}
}
