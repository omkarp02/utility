"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { upload } from "@vercel/blob/client";
import { Camera, Image as ImageIcon, Loader2, Smile, RotateCcw } from "lucide-react";
import { Avatar, ErrorText } from "@/components/ui";
import { setProfilePhoto } from "@/app/actions/profile";

/** Centre-crops to a square and shrinks to 512px, so profile photos stay small and sharp. */
async function squareJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const out = Math.min(512, side);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = out;
    canvas.getContext("2d")!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
    return await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfilePhoto({ userId, name, color, picture, hasGoogle, usingGoogle }: { userId: string; name: string; color: string; picture?: string; hasGoogle: boolean; usingGoogle: boolean }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.("[data-photo-menu]")) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  async function onFile(f?: File) {
    if (!f) return;
    setError(undefined);
    setBusy(true);
    setPreview(URL.createObjectURL(f));
    try {
      const jpeg = await squareJpeg(f).catch(() => f);
      const blob = await upload(`avatars/${userId}/photo.jpg`, jpeg, { access: "public", handleUploadUrl: "/api/upload", clientPayload: JSON.stringify({ kind: "avatar" }), contentType: "image/jpeg" });
      const r = await setProfilePhoto("upload", blob.url);
      if (r?.error) throw new Error(r.error);
    } catch (e) {
      setPreview(undefined);
      setError(e instanceof Error && e.message && !e.message.includes("fetch") ? e.message : "Couldn't upload the photo. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const choose = (c: "google" | "cartoon") => start(async () => {
    setOpen(false);
    setPreview(undefined);
    const r = await setProfilePhoto(c);
    setError(r?.error);
  });

  const item = "flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[0.95rem] font-medium hover:bg-brand-soft";
  return (
    <div>
      <div className="relative inline-block" data-photo-menu>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Change profile photo" className="relative block rounded-full">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="size-[88px] rounded-full object-cover" />
          ) : (
            <Avatar name={name} color={color} picture={picture} size={88} />
          )}
          <span className="absolute -bottom-0.5 -right-0.5 grid size-8 place-items-center rounded-full bg-brand text-on-brand ring-[3px] ring-paper">
            {busy || pending ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" strokeWidth={2.25} />}
          </span>
        </button>
        {open ? (
          <div role="menu" className="grow absolute left-0 top-[calc(100%+0.5rem)] z-30 w-56 rounded-[18px] bg-card p-1.5 shadow-[var(--shadow-lift)] ring-1 ring-line">
            <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); cam.current?.click(); }}><Camera className="size-[18px] text-brand" /> Take photo</button>
            <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); gal.current?.click(); }}><ImageIcon className="size-[18px] text-brand" /> From gallery</button>
            {hasGoogle && !usingGoogle ? <button type="button" role="menuitem" className={item} onClick={() => choose("google")}><RotateCcw className="size-[18px] text-brand" /> Use Google photo</button> : null}
            {picture ? <button type="button" role="menuitem" className={item} onClick={() => choose("cartoon")}><Smile className="size-[18px] text-brand" /> Use cartoon face</button> : null}
          </div>
        ) : null}
      </div>
      <input ref={cam} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={gal} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
