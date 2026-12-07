import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
async function hmac(secret:string,payload:string){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,"0")).join("");}
async function request(api:string,secret:string,method:string,path:string,body=""){const ts=String(Math.floor(Date.now()/1000));const sig=await hmac(secret,[ts,method,path,body].join("\n"));return fetch("https://sms.ehub.co.tz"+path,{method,headers:{Authorization:"Bearer "+api,"X-Timestamp":ts,"X-Signature":sig,"Content-Type":"application/json","User-Agent":"MaarifaBooks/1.0",Accept:"application/json"},...(method==="POST"?{body}:{}),signal:AbortSignal.timeout(8000)});}
Deno.serve(async(req:Request)=>{if(req.method!=="POST")return json({error:"Method not allowed"},405);try{
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");if(!token)return json({error:"Session haipo."},401);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),api=Deno.env.get("EHUB_API_ID"),secret=Deno.env.get("EHUB_SECRET_KEY");if(!url||!key||!api||!secret)return json({error:"Mipangilio ya SMS haijakamilika."},503);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const {data:{user}}=await db.auth.getUser(token).catch(()=>({data:{user:null}}));
 const input=await req.json();const id=String(input.request_id??"");if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Ombi si sahihi."},400);
 const {data:r}=await db.from("book_coupon_requests").select("id,customer_user_id,customer_name,customer_phone,seller_id,book_id,created_at").eq("id",id).maybeSingle();if(!r || (r.customer_user_id && r.customer_user_id!==user?.id) || (!r.customer_user_id && Date.now()-new Date(r.created_at).getTime()>5*60*1000))return json({error:"Huna ruhusa ya ombi hili au muda wa ombi umepita."},403);
 const [{data:seller},{data:book},{data:profile}]=await Promise.all([
  db.from("seller_applications").select("phone_number").eq("user_id",r.seller_id).eq("status","approved").maybeSingle(),
  db.from("books").select("title").eq("id",r.book_id).maybeSingle(),
  db.from("profiles").select("full_name").eq("id",r.seller_id).maybeSingle()
 ]);if(!seller?.phone_number)return json({error:"Namba ya muuzaji haijapatikana."},404);
 const listPath="/api/v1/sender-ids";const list=await request(api,secret,"GET",listPath+"?limit=100&page=1");const lr=await list.json().catch(()=>({}));if(!list.ok||lr?.success!==true)return json({error:lr?.message??"Sender ID haikuthibitishwa."},502);
 const senders=["own","shared","public"].flatMap(k=>Array.isArray(lr?.data?.[k])?lr.data[k]:[]);const sender=senders.find((x:any)=>String(x.sender_name??"").toLowerCase()==="maarifabook"&&String(x.status??"").toLowerCase()==="approved");if(!sender?.id)return json({error:"Sender ID Maarifabook bado haijaidhinishwa."},503);
 const norm=(v:string)=>{const d=v.replace(/\D/g,"");return d.startsWith("0")?"255"+d.slice(1):d.startsWith("255")?d:"255"+d;};
 const sellerTo=norm(String(seller.phone_number));const customerTo=norm(String(r.customer_phone));if(!/^255[67]\d{8}$/.test(sellerTo))return json({error:"Namba ya muuzaji si sahihi."},422);
 const title=String(book?.title??"kitabu");const customerName=String(r.customer_name??"Mteja");const sellerMessage="MaarifaBooks: Umepokea ombi jipya la coupon ya "+title+" kutoka "+customerName+". Ingia kwenye dashibodi, hakiki malipo kisha mtumie coupon.";
 const send=async(to:string,message:string)=>{const body=JSON.stringify({to,message,sender_id:sender.id});const res=await request(api,secret,"POST","/api/v1/sms/send",body);const data=await res.json().catch(()=>({}));return res.ok&&data?.success===true&&!!data?.data?.message_id;};
 const sellerSent=await send(sellerTo,sellerMessage);
 await db.from("account_notifications").insert({user_id:r.seller_id,title:"Ombi jipya la coupon",message:"Mteja ameomba coupon ya kitabu "+title+". Hakiki malipo kabla ya kutengeneza coupon.",notification_type:"coupon_request",link_url:"/dashboard/kuponi",sms_status:sellerSent?"sent":"failed",sms_error:sellerSent?null:"SMS haikutumwa."});
 let customerSent=false;if(/^255[67]\d{8}$/.test(customerTo))customerSent=await send(customerTo,"MaarifaBooks: Tumepokea ombi lako la coupon ya "+title+". Muuzaji atahakiki malipo na kukutumia coupon kwa SMS.");
 if(r.customer_user_id)await db.from("account_notifications").insert({user_id:r.customer_user_id,title:"Ombi lako limepokelewa",message:"Ombi lako la coupon ya kitabu "+title+" limepokelewa. Utapokea coupon baada ya muuzaji kuthibitisha malipo.",notification_type:"coupon_request_received",link_url:"/dashboard",sms_status:customerSent?"sent":"failed",sms_error:customerSent?null:"SMS haikutumwa."});
 return json({success:sellerSent,customer_sms:customerSent,seller_sms:sellerSent});
 }catch(e){return json({error:e instanceof Error?e.message:"SMS hazikutumwa."},500);}});
