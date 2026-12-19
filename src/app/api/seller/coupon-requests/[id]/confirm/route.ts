import { NextResponse } from "next/server";
import { randomInt, createHmac } from "node:crypto";
import { getPool } from "@/lib/db";
import { readSession } from "@/lib/session";

function couponDigest(phone:string,code:string) {
  const secret=process.env.OTP_SECRET || process.env.SESSION_SECRET;
  if(!secret || secret.length<32) throw new Error("COUPON_SECRET_NOT_CONFIGURED");
  return createHmac("sha256",secret).update(phone+":"+code).digest("hex");
}

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session=await readSession();
  if(!session || session.role!=="seller") return NextResponse.json({error:"Ingia kama muuzaji."},{status:401});
  const client=await getPool().connect();
  try {
    await client.query("begin");
    const result=await client.query(
      `select r.id,r.book_id,r.customer_phone,r.status from coupon_requests r
       join books b on b.id=r.book_id
       join accounts a on a.id=b.seller_id
       where r.id=$1 and b.seller_id=$2 and a.role='seller' and a.seller_status='approved'
       for update of r`,
      [id,session.id]
    );
    const request=result.rows[0];
    if(!request){await client.query("rollback");return NextResponse.json({error:"Ombi halijapatikana."},{status:404});}
    if(request.status!=="pending"){await client.query("rollback");return NextResponse.json({error:"Ombi hili limeshashughulikiwa."},{status:409});}
    let code="";
    let inserted=false;
    for(let attempt=0;attempt<5 && !inserted;attempt++){
      code=String(randomInt(0,1000000)).padStart(6,"0");
      const digest=couponDigest(request.customer_phone,code);
      try{
        await client.query(
          "insert into book_coupons(request_id,book_id,customer_phone,code_hash) values($1,$2,$3,$4)",
          [request.id,request.book_id,request.customer_phone,digest]
        );
        inserted=true;
      }catch(error){
        if(!(typeof error==="object" && error!==null && "code" in error && error.code==="23505")) throw error;
      }
    }
    if(!inserted) throw new Error("COUPON_GENERATION_FAILED");
    await client.query("update coupon_requests set status='confirmed',updated_at=now() where id=$1",[request.id]);
    await client.query(
      "insert into audit_events(actor_id,action,target_type,target_id,metadata) values($1,'coupon_issued','coupon_request',$2,'{}'::jsonb)",
      [session.id,request.id]
    );
    await client.query("commit");
    return NextResponse.json({ok:true,couponCode:code,message:"Malipo yamethibitishwa. Mtumie mteja coupon hii ya tarakimu sita."});
  }catch{
    await client.query("rollback");
    return NextResponse.json({error:"Imeshindikana kutoa coupon."},{status:503});
  }finally{
    client.release();
  }
}
