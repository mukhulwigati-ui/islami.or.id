import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getProfileDisplayConfig, readDisplayName, updateOwnDisplayName, validProfileRequest } from "@/lib/profile-display.mjs";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow"};
function reply(status:number, message:string, name?:string) {
  return Response.json({message,...(name===undefined?{}:{name})},{status,headers});
}
export async function POST(request:Request) {
  const config=getProfileDisplayConfig();
  if(!config) return reply(503,"Perubahan profil belum tersedia.");
  // Use the canonical browser Origin, not the adapter-internal request URL.
  if(!validProfileRequest(request.headers)) return reply(403,"Permintaan tidak diizinkan.");
  const name=await readDisplayName(request);
  if(!name) return reply(400,"Nama tampilan tidak valid.");
  try{
    const cookieStore=await cookies();
    const supabase=createServerClient(config.url,config.key,{cookies:{
      getAll:()=>cookieStore.getAll(),
      setAll:updates=>{for(const {name,value,options} of updates)cookieStore.set(name,value,{...options,path:"/",secure:true,sameSite:"lax",domain:undefined});},
    }});
    const {data:{user},error}=await supabase.auth.getUser();
    if(error||!user?.id||!user.email||!user.email_confirmed_at) return reply(401,"Masuk dengan akun terverifikasi terlebih dahulu.");
    const result=await updateOwnDisplayName(supabase,user,name);
    if(result.status===200)return reply(200,"Nama profil diperbarui.",result.name);
    if(result.status===429)return reply(429,"Tunggu sebentar sebelum memperbarui nama lagi.");
    return reply(result.status,"Nama belum dapat diperbarui.");
  }catch{return reply(503,"Nama belum dapat diperbarui.");}
}
