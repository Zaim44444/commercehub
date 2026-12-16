"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useState, useTransition, useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { saveForm } from "../actions";

export function Editor({ id, kind, label, description, children, done }: {
  id: string; kind: string; label: string; description: string; children: ReactNode; done?: () => void;
}) {
  const [review, setReview] = useState<FormData | null>(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  function confirm() {
    if (!review) return;
    start(async () => {
      try {
        const result = await saveForm(id, kind, review);
        setMessage(result.ok ? "Changes saved." : result.message);
        if (result.ok) done?.();
      } catch {
        setMessage("Could not confirm the update. Refresh and try again.");
      } finally {
        setReview(null);
      }
    });
  }

  return (
    <form className="space-y-3 text-sm" onSubmit={e => {
      e.preventDefault();
      setMessage("");
      setReview(new FormData(e.currentTarget));
    }}>
      {children}
      <Button type="submit" size="sm" disabled={pending}>{label}</Button>
      <p role="status" className="text-sm empty:hidden">{message}</p>
      <AlertDialog open={!!review} onOpenChange={open => { if (!open && !pending) setReview(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{label}?</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {kind === "listing" && review && <p className="text-sm">
            New price {String(review.get("price"))} · New stock {String(review.get("stockQuantity"))} · {String(review.get("reason"))}
          </p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button type="button" disabled={pending} onClick={confirm}>{pending ? "Saving…" : "Confirm"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

export function ManagedPhoto({ source, alt, thumbnail = false }: {
  source: string | null; alt: string; thumbnail?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const size = thumbnail ? "size-10 shrink-0" : "h-28 w-full";
  if (!source || source === failed) return (
    <span className={size + " grid place-items-center rounded-lg bg-muted text-muted-foreground"}
      role="img" aria-label="Image unavailable"><ImageOff size={18} /></span>
  );
  return <Image unoptimized width={thumbnail ? 40 : 300} height={thumbnail ? 40 : 120}
    src={source} alt={alt} onError={() => setFailed(source)}
    className={size + " rounded-lg bg-muted object-contain"} />;
}

export function ImageEditor({ id, slot, image, productId }: {
  id: string; slot: "avatar" | "logo" | "banner" | "product"; image: string | null; productId?: number;
}) {
  const [saved, setSaved] = useState("");
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function completed() {
    setPreview("");
    setSaved("Image updated.");
  }
  const source = preview || (image && "/dashboard/images/" + image);
  const target = productId && <input type="hidden" name="productId" value={productId} />;
  return (
    <div className="min-w-0 space-y-2 rounded-lg border p-3">
      <p className="font-medium capitalize">{slot} image</p>
      {(source || productId) && <ManagedPhoto source={source} alt={slot + " preview"} />}
      <Editor key={image} id={id} kind={slot} label={image ? "Replace image" : "Upload image"}
        description={`Save the selected ${slot} image?`} done={completed}>
        {target}
        <Input type="file" name="file" aria-label={slot + " image"} accept="image/jpeg,image/png" required
          onChange={e => {
            const selected = e.target.files?.[0];
            const invalid = selected && (selected.size > 768 * 1024 || !["image/jpeg", "image/png"].includes(selected.type));
            if (invalid) e.target.value = "";
            setError(invalid ? "Choose a JPEG or PNG up to 768 KB." : "");
            setSaved("");
            setPreview(!invalid && selected ? URL.createObjectURL(selected) : "");
          }} />
        <p className="text-xs text-muted-foreground">PNG or JPEG · 768 KB · up to 3072 × 3072</p>
        {error && <p role="alert">{error}</p>}
      </Editor>
      {saved && <p role="status">{saved}</p>}
      {image && <Editor id={id} kind={slot} label="Remove image" description={`Remove this ${slot} image permanently?`} done={completed}>
        {target}<input type="hidden" name="remove" value="true" />
      </Editor>}
    </div>
  );
}
