import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {getPool} from "@/lib/db";
import {createOtp} from "@/lib/otp";
import {sendSms} from "@/lib/sms";
import {normalizeTanzanianPhone} from "@/lib/phone";
export const runtime="nodejs";
export async function POST(req:NextRequest){
 const origin=req.headers.get("origin");if(!origin||origin!==new URL(req.url).origin)return NextResponse.json({error:"Ombi halijaruhusiwa."},{status:403});
 const body=await req.json().catch(()=>null);
 if(!body||typeof body!=="object")return NextResponse.json({error:"Taarifa za ombi hazijasomeka. Fungua tena kiungo cha email."},{status:400});
 const token=typeof body.token==="string"?body.token.trim():"";
 if(!/^[a-f0-9]{64}$/.test(token))return NextResponse.json({error:"Kiungo cha email hakijasomeka au si sahihi. Fungua kiungo kipya kutoka kwenye email."},{status:400});
 const rawPhone=typeof body.phone==="string"?body.phone.trim():"";
 const phone=normalizeTanzanianPhone(rawPhone);
 if(!phone)return NextResponse.json({error:"Namba ya simu si sahihi. Tumia tarakimu 10, mfano 0712345678."},{status:400});
 const tokenHash=createHash("sha256").update(token).digest("hex");const pool=getPool();const client=await pool.connect();let challengeId:string|null=null;
 try{
  await client.query("begin");const reset=await client.query("select email from admin_password_resets where token_hash=$1 and used_at is null and expires_at>now() for update",[tokenHash]);
  if(!reset.rowCount||reset.rows[0].email!=="maarifabooks55@gmail.com"){await client.query("rollback");return NextResponse.json({error:"Kiungo cha email kimeisha muda au tayari kimetumika. Omba kingine."},{status:400});}
  const used=await client.query("select id from accounts where phone=$1 and role<>'admin' limit 1",[phone]);if(used.rowCount){await client.query("rollback");return NextResponse.json({error:"Namba hii tayari imesajiliwa kwenye akaunti nyingine."},{status:409});}
  const recent=await client.query("select count(*)::int total from otp_challenges where phone=$1 and purpose='password_reset' and created_at>now()-interval '15 minutes'",[phone]);if(recent.rows[0].total>=3){await client.query("rollback");return NextResponse.json({error:"Umeomba OTP mara nyingi. Subiri dakika 15."},{status:429});}
  const {code,digest}=createOtp(phone);const ins=await client.query("insert into otp_challenges(phone,purpose,code_hash,expires_at) values($1,'password_reset',$2,now()+interval '5 minutes') returning id",[phone,digest]);challengeId=ins.rows[0].id;await client.query("commit");
  const sent=await sendSms(phone,`MaarifaBooks: OTP ya kuthibitisha namba ya Admin ni ${code}. Itatumika kwa dakika 5. Usimpe mtu yeyote.`);
  if(!sent){await pool.query("update otp_challenges set consumed_at=now() where id=$1",[challengeId]);return NextResponse.json({error:"SMS haikutumwa. Jaribu tena baadaye."},{status:503});}
  return NextResponse.json({ok:true,message:"OTP imetumwa kwa SMS. Ingiza msimbo uliopokea."});
 }catch{await client.query("rollback").catch(()=>undefined);return NextResponse.json({error:"Huduma haipatikani kwa sasa."},{status:503});}finally{client.release();}
}
