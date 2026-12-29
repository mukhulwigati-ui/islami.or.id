"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, PencilLine, X } from "lucide-react";
import { normalizeDisplayName, PROFILE_DISPLAY_PATH } from "@/lib/profile-display.mjs";

export default function AccountProfileEditor({initialName}:{initialName:string}) {
  const [editing,setEditing]=useState(false);
  const [name,setName]=useState(initialName);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const router=useRouter();
  async function save(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    const normalized=normalizeDisplayName(name);
    if(!normalized){setMessage("Nama harus berisi 2–80 karakter yang dapat ditampilkan.");return;}
    setBusy(true);setMessage("");
    try{
      const response=await fetch(PROFILE_DISPLAY_PATH,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:normalized}),credentials:"same-origin",cache:"no-store"});
      const data=await response.json();
      if(!response.ok||typeof data.name!=="string"){
        setMessage(response.status===429?"Tunggu sebentar sebelum mengubah nama lagi.":response.status===401?"Sesi masuk berakhir. Silakan masuk kembali.":"Nama belum dapat disimpan. Silakan coba lagi.");
        return;
      }
      setName(data.name);setEditing(false);setMessage("Nama profil berhasil diperbarui.");router.refresh();
    }catch{setMessage("Nama belum dapat disimpan. Silakan coba lagi.");}
    finally{setBusy(false);}
  }
  if(!editing)return <div className="space-y-2"><button type="button" onClick={()=>{setName(initialName);setEditing(true);setMessage("");}} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-sky-200 bg-white px-3 text-xs font-bold text-[#0d5c91] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"><PencilLine size={15}/> Edit nama profil</button>{message&&<p role="status" className="text-xs text-emerald-800">{message}</p>}</div>;
  return <form onSubmit={save} className="space-y-3 rounded-xl border border-sky-100 bg-sky-50 p-3">
    <label htmlFor="display-name" className="block text-xs font-bold text-slate-700">Nama tampilan</label>
    <input id="display-name" autoFocus value={name} onChange={event=>setName(event.target.value)} maxLength={160} required autoComplete="name" className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-100" />
    <p className="text-[11px] text-slate-600">Hanya nama tampilan yang diubah. Email dan nomor telepon tetap sama.</p>
    {message&&<p role="status" className="text-xs text-rose-800">{message}</p>}
    <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0d5c91] px-4 text-xs font-bold text-white disabled:opacity-50"><Check size={15}/>{busy?"Menyimpan…":"Simpan"}</button><button type="button" disabled={busy} onClick={()=>{setName(initialName);setEditing(false);setMessage("");}} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"><X size={15}/>Batal</button></div>
  </form>;
}
