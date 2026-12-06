"use client";

import { useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { setGroupLogo } from "@/lib/actions/settings";
import { Button, FormMessage, GroupLogo } from "@/components/ui";
import type { FormState } from "@/lib/form-state";

const MAX_SIDE = 512;

/** Resize to fit 512×512 and re-encode as WebP, so phone photos stay small. */
async function toLogoBlob(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process image"))), "image/webp", 0.9),
  );
}

export function LogoUploader({ slug, groupId, name, logoUrl }: { slug: string; groupId: string; name: string; logoUrl: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(logoUrl);
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setState({ error: "Choose an image file (PNG, JPG or WebP)." });
    setState(undefined);
    startTransition(async () => {
      try {
        const blob = await toLogoBlob(file);
        const path = `${groupId}/logo-${Date.now()}.webp`;
        const supabase = createClient();
        const { error } = await supabase.storage.from("group-logos").upload(path, blob, { contentType: "image/webp" });
        if (error) return setState({ error: error.message });
        const res = await setGroupLogo(slug, path);
        setState(res);
        if (!res?.error) setPreview(supabase.storage.from("group-logos").getPublicUrl(path).data.publicUrl);
      } catch (e) {
        setState({ error: e instanceof Error ? e.message : "Upload failed." });
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  function onRemove() {
    startTransition(async () => {
      const res = await setGroupLogo(slug, null);
      setState(res);
      if (!res?.error) setPreview(null);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <GroupLogo name={name} url={preview} size="xl" />
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => input.current?.click()} disabled={pending}>
            {pending ? "Saving…" : preview ? "Change logo" : "Upload logo"}
          </Button>
          {preview && <Button type="button" variant="secondary" onClick={onRemove} disabled={pending}>Remove</Button>}
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      <p className="text-sm text-zinc-500">Square images look best. PNG, JPG or WebP; resized automatically.</p>
      <FormMessage state={state} />
    </div>
  );
}
