import { createHmac } from "node:crypto";
const sent = new Map();
const events = new Set();
const reply = (body, status=200) => new Response(body ? JSON.stringify(body) : null, {status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
function equal(a,b){if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;}
export default { async fetch(req) {
  if(req.method!=="POST" || req.headers.get("x-maarifa-better-auth-otp")!=="1") return reply({error:"Not found"},404);
  const expected=process.env.NEON_BETTER_AUTH_OTP_TOKEN||"";
  const supplied=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  if(!expected || !supplied || !equal(expected,supplied)) return reply({error:"Unauthorized"},401);
  if(process.env.NEON_BETTER_AUTH_SMS_ENABLED!=="true") return reply({error:"SMS disabled in development"},503);
  try {
    const x=await req.json(), id=String(x.eventId||""), phone=String(x.phoneNumber||""), type=String(x.type||"otp"), code=String(x.code||""), message=String(x.message||"").trim();
    if(!/^[0-9a-f-]{36}$/i.test(id) || !/^\+255[67]\d{8}$/.test(phone)) return reply({error:"Invalid payload"},400);
    if(type==="notification" ? (!message||message.length>300) : !/^\d{6}$/.test(code)) return reply({error:"Invalid message"},400);
    if(events.has(id)) return reply(null,204);
    const now=Date.now(), times=(sent.get(phone)||[]).filter(t=>now-t<60000), limit=type==="notification"?5:2;
    if(times.length>=limit) return reply({error:"Subiri kidogo kabla ya kutuma SMS nyingine."},429);
    times.push(now); sent.set(phone,times);
    const path="/api/v1/sms/send", body=JSON.stringify({to:phone.slice(1),message:type==="notification"?message:"Msimbo wako wa kuingia MaarifaBooks ni "+code+". Utatumika ndani ya dakika 5. Usimpe mtu yeyote.",sender_id:process.env.EHUB_OTP_SENDER_UUID});
    const ts=String(Math.floor(now/1000)), sig=createHmac("sha256",process.env.EHUB_SECRET_KEY).update([ts,"POST",path,body].join("\n")).digest("hex");
    const r=await fetch("https://sms.ehub.co.tz"+path,{method:"POST",headers:{Authorization:"Bearer "+process.env.EHUB_API_ID,"X-Timestamp":ts,"X-Signature":sig,"Content-Type":"application/json"},body,signal:AbortSignal.timeout(8000),cache:"no-store"});
    const result=await r.json().catch(()=>null); if(!r.ok||result?.success!==true) return reply({error:"SMS provider failed"},503);
    events.add(id); if(events.size>5000)events.clear(); return reply(null,204);
  } catch(e){console.error("Better Auth OTP delivery failed",e instanceof Error?e.name:"unknown");return reply({error:"Imeshindikana kutuma OTP kwa sasa."},503);}
}};
