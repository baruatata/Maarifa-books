import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {hash} from "bcryptjs";
import {z} from "zod";
import {getPool} from "@/lib/db";
import {verifyOtp} from "@/lib/otp";
import {normalizeTanzanianPhone} from "@/lib/phone";
const schema=z.object({token:z.string().regex(/^[a-f0-9]{64}$/),phone:z.string().trim().min(9).max(20),code:z.string().regex(/^[0-9]{6}$/),password:z.string().min(8).max(128)});
export async function POST(req:NextRequest){
 const origin=req.headers.get("origin");if(!origin||origin!==new URL(req.url).origin)return NextResponse.json({error:"Ombi halijaruhusiwa."},{status:403});
 const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return NextResponse.json({error:"OTP iwe na tarakimu 6 na nenosiri liwe na angalau herufi 8."},{status:400});
 const phone=normalizeTanzanianPhone(p.data.phone);if(!phone)return NextResponse.json({error:"Namba ya simu si sahihi."},{status:400});
 const tokenHash=createHash("sha256").update(p.data.token).digest("hex");const client=await getPool().connect();let stage="transaction_start";
 try{
  await client.query("begin");stage="reset_token_lookup";const reset=await client.query("select id,email from admin_password_resets where token_hash=$1 and used_at is null and expires_at>now() for update",[tokenHash]);
  if(!reset.rowCount||reset.rows[0].email!=="maarifabooks55@gmail.com"){await client.query("rollback");return NextResponse.json({error:"Kiungo cha email kimeisha muda au kimetumika. Omba kingine."},{status:400});}
  stage="otp_lookup_and_verification";const otp=await client.query("select id,code_hash,attempts from otp_challenges where phone=$1 and purpose='password_reset' and consumed_at is null and expires_at>now() order by created_at desc limit 1 for update",[phone]);
  if(!otp.rowCount||otp.rows[0].attempts>=5||!verifyOtp(phone,p.data.code,otp.rows[0].code_hash)){if(otp.rowCount)stage="consume_tokens_and_otp";await client.query("update otp_challenges set attempts=attempts+1 where id=$1",[otp.rows[0].id]);await client.query("commit");return NextResponse.json({error:"OTP si sahihi au muda wake umeisha."},{status:400});}
  stage="phone_collision_check";const collision=await client.query("select id from accounts where phone=$1 and role<>'admin' limit 1",[phone]);if(collision.rowCount){await client.query("rollback");return NextResponse.json({error:"Namba hii imesajiliwa kwenye akaunti nyingine."},{status:409});}
  stage="password_hash";const passwordHash=await hash(p.data.password,12);
  stage="admin_account_update";const updated=await client.query("update accounts set phone=$1,phone_verified_at=now(),password_hash=$2,updated_at=now() where role='admin' and lower(email)=$3 returning id",[phone,passwordHash,reset.rows[0].email]);
  if(!updated.rowCount){await client.query("rollback");return NextResponse.json({error:"Akaunti ya Admin haijapatikana."},{status:404});}
  await client.query("update otp_challenges set consumed_at=now() where id=$1",[otp.rows[0].id]);await client.query("update admin_password_resets set used_at=now() where email=$1 and used_at is null",[reset.rows[0].email]);
  stage="audit_event_insert";await client.query("insert into audit_events(actor_id,action,target_type,target_id,metadata) values($1,'admin_password_and_phone_recovered','account',$2,jsonb_build_object('method','email_link_sms_otp'))",[updated.rows[0].id,updated.rows[0].id]);
  stage="commit";await client.query("commit");return NextResponse.json({ok:true,message:"Namba imethibitishwa na nenosiri limebadilishwa. Sasa unaweza kuingia."});
 }catch(error){console.error("[ADMIN_EMAIL_RECOVERY_COMPLETE_FAILED]",{stage,error});await client.query("rollback").catch(()=>undefined);return NextResponse.json({error:"Imeshindikana kukamilisha urejeshaji."},{status:503});}finally{client.release();}
}
