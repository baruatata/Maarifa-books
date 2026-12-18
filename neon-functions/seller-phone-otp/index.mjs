import { createHmac } from "node:crypto";
const res=s=>new Response(null,{status:s,headers:{"Cache-Control":"no-store"}});
export default{async fetch(r){
if(r.method!=="POST"||r.headers.get("x-maarifa-better-auth-otp")!=="1")return res(404);
if((r.headers.get("authorization")||"")!=="Bearer "+(process.env.NEON_BETTER_AUTH_OTP_TOKEN||""))return res(401);
if(process.env.NEON_BETTER_AUTH_SMS_ENABLED!=="true")return res(503);
try{const x=await r.json(),p=String(x.phoneNumber||""),c=String(x.code||"");if(!/^\\+255[67]\\d{8}$/.test(p)||!/^\\d{6}$/.test(c))return res(400);
const path="/api/v1/sms/send",body=JSON.stringify({to:p.slice(1),message:"Msimbo wako wa MaarifaBooks ni "+c+". Unaisha ndani ya dakika 5.",sender_id:process.env.EHUB_OTP_SENDER_UUID}),t=String(Math.floor(Date.now()/1000)),h=createHmac("sha256",process.env.EHUB_SECRET_KEY).update([t,"POST",path,body].join("\\n")).digest("hex");
const z=await fetch("https://sms.ehub.co.tz"+path,{method:"POST",headers:{Authorization:"Bearer "+process.env.EHUB_API_ID,"X-Timestamp":t,"X-Signature":h,"Content-Type":"application/json"},body,signal:AbortSignal.timeout(8000)}),j=await z.json().catch(()=>null);return z.ok&&j?.success===true?res(204):res(503);
}catch{return res(503)}}};
