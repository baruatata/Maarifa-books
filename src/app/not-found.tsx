import Link from "next/link";
export default function NotFound() {
  return <main style={{minHeight:"70vh",display:"grid",placeItems:"center",padding:24,textAlign:"center"}}>
    <div><h1 style={{fontSize:42,marginBottom:8}}>Ukurasa haujapatikana</h1><p style={{color:"#778294"}}>Samahani, ukurasa unaoutafuta haupo.</p><Link href="/" style={{display:"inline-block",marginTop:18,color:"#c83b35",fontWeight:700}}>Rudi mwanzo</Link></div>
  </main>;
}
