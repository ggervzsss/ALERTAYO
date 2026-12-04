"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Trash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { validatePhotoFile } from "@/lib/domain/validation";
import type { PhotoAttachment } from "@/lib/domain/types";
import { CameraDialog, canUseLiveCamera } from "./camera-dialog";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

const MAX_EDGE = 1600;
const QUALITY = 0.75;

function dataUrlBytes(dataUrl: string): number {
  const body = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.floor((body.length * 3) / 4) - (body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("decode"));
    img.src = src;
  });
}

/**
 * Resizes a phone photo to at most 1600 px on its longest side and re-encodes it
 * as JPEG, so it uploads quickly on a weak connection. Returns null when the
 * browser can't decode the image.
 */
async function compress(file: File): Promise<PhotoAttachment | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
    if (!dataUrl.startsWith("data:image/jpeg")) return null;
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return { name: `${base}.jpg`, type: "image/jpeg", size: dataUrlBytes(dataUrl), dataUrl };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoInput({
  value,
  onChange,
  error,
}: {
  value: PhotoAttachment | null;
  onChange: (photo: PhotoAttachment | null) => void;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const shownError = localError ?? error;
  const describedBy = `photo-hint${shownError ? " photo-error" : ""}`;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setLocalError("Choose a photo (JPG, PNG or WebP).");
      return;
    }
    setReading(true);
    try {
      const small = await compress(file);
      if (small && !validatePhotoFile(small)) {
        setLocalError(null);
        onChange(small);
        return;
      }
      // Could not resize in this browser: send the original if it is acceptable.
      const problem = validatePhotoFile(file);
      if (problem) {
        setLocalError(problem);
        return;
      }
      const dataUrl = await readAsDataUrl(file);
      setLocalError(null);
      onChange({ name: file.name, type: file.type, size: file.size, dataUrl });
    } catch {
      setLocalError("The photo could not be read. Try another one.");
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
      if (cameraRef.current) cameraRef.current.value = "";
    }
  }

  /**
   * Phones and tablets open their own camera app from a file input with
   * `capture`; laptops ignore `capture`, so they get a live preview instead.
   */
  function takePhoto() {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (!touch && canUseLiveCamera()) setCameraOpen(true);
    else cameraRef.current?.click();
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">
        Photograph <span className="font-normal text-muted-foreground">(optional)</span>
      </legend>
      <p id="photo-hint" className="text-sm text-muted-foreground">
        A clear photo helps responders see the situation. It is resized to send quickly and kept on this phone until the
        report is sent.
      </p>
      {value ? (
        <div className="flex flex-wrap items-start gap-3 rounded-lg border bg-muted/50 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
          <img src={value.dataUrl} alt="Preview of the selected photograph" className="h-28 w-auto max-w-full rounded-md object-cover" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">{value.name}</p>
            <p className="text-muted-foreground">{(value.size / 1024).toFixed(0)} KB</p>
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => onChange(null)}>
              <Trash aria-hidden /> Remove photo
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <input
            ref={inputRef}
            id="photo-file"
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          {reading ? (
            <p className="text-sm font-medium" aria-live="polite">
              Preparing photo…
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={takePhoto} aria-describedby={describedBy}>
                <Camera aria-hidden /> Take a photo
              </Button>
              <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} aria-describedby={describedBy}>
                <ImagePlus aria-hidden /> Choose from gallery
              </Button>
            </div>
          )}
          <CameraDialog open={cameraOpen} onOpenChange={setCameraOpen} onCapture={(f) => void handleFile(f)} />
        </div>
      )}
      {shownError ? (
        <p id="photo-error" className="text-sm font-medium text-red-800" role="alert">
          {shownError}
        </p>
      ) : null}
    </fieldset>
  );
}
