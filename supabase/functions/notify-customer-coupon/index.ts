import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
async function hmac(secret:string,payload:string){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,"0")).join("");}
async function signed(apiId:string,secret:string,path:string,body:string){const ts=String(Math.floor(Date.now()/1000));const sig=await hmac(secret,[ts,"POST",path,body].join("\n"));return fetch("https://sms.ehub.co.tz"+path,{method:"POST",headers:{Authorization:"Bearer "+apiId,"X-Timestamp":ts,"X-Signature":sig,"Content-Type":"application/json","User-Agent":"MaarifaBooks/1.0",Accept:"application/json"},body,signal:AbortSignal.timeout(8000)});}
Deno.serve(async(req:Request)=>{if(req.method!=="POST")return json({error:"Method not allowed"},405);try{
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");if(!token)return json({error:"Session haipo."},401);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),api=Deno.env.get("EHUB_API_ID"),secret=Deno.env.get("EHUB_SECRET_KEY");if(!url||!key||!api||!secret)return json({error:"Mipangilio ya eHub haijakamilika."},503);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const {data:{user},error:authErr}=await db.auth.getUser(token);if(authErr||!user)return json({error:"Session si sahihi."},401);
 const input=await req.json();const requestId=String(input.request_id??"");const raw=String(input.code??"").toUpperCase().replace(/[^A-Z0-9]/g,"");if(!/^[0-9a-f-]{36}$/i.test(requestId)||raw.length<12||raw.length>32)return json({error:"Taarifa za coupon si sahihi."},400);
 const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)))].map(b=>b.toString(16).padStart(2,"0")).join("");
 const {data:r}=await db.from("book_coupon_requests").select("id,customer_phone,customer_name,customer_user_id,book_id,seller_id,status").eq("id",requestId).eq("seller_id",user.id).eq("status","fulfilled").maybeSingle();if(!r)return json({error:"Ombi halijathibitishwa."},403);
 const {data:code}=await db.from("book_access_codes").select("id").eq("request_id",requestId).eq("seller_id",user.id).eq("code_hash",hash).maybeSingle();if(!code)return json({error:"Coupon haijalingana na ombi."},403);
 const {data:book}=await db.from("books").select("title").eq("id",r.book_id).maybeSingle();
 const phone=String(r.customer_phone??"").replace(/\D/g,"");const to=phone.startsWith("0")?"255"+phone.slice(1):phone;if(!/^255[67]\d{8}$/.test(to))return json({error:"Namba ya mteja si sahihi."},422);
 const listPath="/api/v1/sender-ids";const ts=String(Math.floor(Date.now()/1000));const listSig=await hmac(secret,[ts,"GET",listPath+"?limit=100&page=1",""].join("\n"));const list=await fetch("https://sms.ehub.co.tz"+listPath+"?limit=100&page=1",{headers:{Authorization:"Bearer "+api,"X-Timestamp":ts,"X-Signature":listSig,"User-Agent":"MaarifaBooks/1.0",Accept:"application/json"},signal:AbortSignal.timeout(8000)});const lr=await list.json().catch(()=>({}));if(!list.ok||lr?.success!==true)return json({error:lr?.message??"Imeshindikana kuthibitisha Sender ID."},502);
 const all=["own","shared","public"].flatMap(k=>Array.isArray(lr?.data?.[k])?lr.data[k]:[]);const sender=all.find((x:any)=>String(x.sender_name??"").toLowerCase()==="maarifabook"&&String(x.status??"").toLowerCase()==="approved");if(!sender?.id)return json({error:"Sender ID Maarifabook bado haijaidhinishwa."},503);
 const message="MaarifaBooks: Coupon yako ya kitabu "+String(book?.title??"")+" ni "+raw.match(/.{1,6}/g)?.join("-")+". Ingiza msimbo huu kwenye MaarifaBooks ili kufungua kitabu. Usimshirikishe mtu mwingine.";
 const body=JSON.stringify({to,message,sender_id:sender.id});const response=await signed(api,secret,"/api/v1/sms/send",body);const result=await response.json().catch(()=>({}));if(!response.ok||result?.success!==true||!result?.data?.message_id){
   if(r.customer_user_id) await db.from("account_notifications").update({sms_status:"failed",sms_error:String(result?.message??"eHub haijakubali kutuma SMS.")}).eq("user_id",r.customer_user_id).eq("notification_type","coupon_received").eq("sms_status","pending");
   return json({error:result?.message??"eHub haijakubali kutuma SMS."},502);
 }
 if(r.customer_user_id) await db.from("account_notifications").update({sms_status:"sent",sms_error:null}).eq("user_id",r.customer_user_id).eq("notification_type","coupon_received").eq("sms_status","pending");
 return json({success:true,message_id:result.data.message_id});
 }catch(e){return json({error:e instanceof Error?e.message:"SMS haikutumwa."},500);}});
