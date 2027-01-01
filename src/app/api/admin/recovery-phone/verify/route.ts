import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";
import { verifyOtp } from "@/lib/otp";
import { normalizeTanzanianPhone } from "@/lib/phone";
const schema=z.object({phone:z.string().trim().min(9).max(20),code:z.string().regex(/^[0-9]{6}$/)});
export async function POST(request:NextRequest){
 const session=await readSession();
 if(!session||session.role!=="admin")return NextResponse.json({error:"Ingia kama Admin kwanza."},{status:401});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Taarifa ulizoingiza si sahihi."},{status:400});
 const phone=normalizeTanzanianPhone(parsed.data.phone);
 if(!phone)return NextResponse.json({error:"Namba si sahihi."},{status:400});
 const client=await getPool().connect();
 try{
  await client.query("begin");
  const challenge=await client.query("select id,code_hash,attempts from otp_challenges where phone=$1 and purpose='phone_verification' and consumed_at is null and expires_at>now() order by created_at desc limit 1 for update",[phone]);
  if(!challenge.rowCount||challenge.rows[0].attempts>=5||!verifyOtp(phone,parsed.data.code,challenge.rows[0].code_hash)){
   if(challenge.rowCount)await client.query("update otp_challenges set attempts=attempts+1 where id=$1",[challenge.rows[0].id]);
   await client.query("commit");return NextResponse.json({error:"OTP si sahihi au muda wake umeisha."},{status:400});
  }
  const update=await client.query("update accounts set phone=$1,phone_verified_at=now(),updated_at=now() where id=$2 and role='admin' returning id",[phone,session.id]);
  if(!update.rowCount){await client.query("rollback");return NextResponse.json({error:"Akaunti ya Admin haijapatikana."},{status:404});}
  await client.query("update otp_challenges set consumed_at=now() where id=$1",[challenge.rows[0].id]);
  await client.query("insert into audit_events(actor_id,action,target_type,target_id,metadata) values($1,'admin_recovery_phone_verified','account',$2,jsonb_build_object('method','sms_otp'))",[session.id,session.id]);
  await client.query("commit");return NextResponse.json({ok:true,message:"Namba ya simu imethibitishwa na kuhifadhiwa kwa ajili ya kurejesha nenosiri."});
 }catch{await client.query("rollback").catch(()=>undefined);return NextResponse.json({error:"Imeshindikana kuthibitisha namba."},{status:503});}
 finally{client.release();}
}
