"use client";
import {useState} from "react";
import {safeGoogleAvatar} from "@/lib/account-avatar.mjs";

export default function AccountAvatar({url,initials}:{url:string|null;initials:string}){
  const safe = safeGoogleAvatar(url);
  const [failed,setFailed]=useState<string|null>(null);
  return <div aria-hidden="true" className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/50 bg-white/15 text-lg font-extrabold">
    <span>{initials}</span>
    {safe && failed!==safe && (
      // Browser directly loads the verified Google host. Never proxy/optimize.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={safe} alt="" width={64} height={64} referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full rounded-full object-cover" onError={()=>setFailed(safe)}/>
    )}
  </div>;
}
