"use client";

import { useRef, useState } from "react";
import { Camera, Trash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LIMITS, validatePhotoFile } from "@/lib/domain/validation";
import type { PhotoAttachment } from "@/lib/domain/types";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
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
  const [localError, setLocalError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const shownError = localError ?? error;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const problem = validatePhotoFile(file);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setReading(true);
    try {
      const dataUrl = await readAsDataUrl(file);
      setLocalError(null);
      onChange({ name: file.name, type: file.type, size: file.size, dataUrl });
    } catch {
      setLocalError("The photo could not be read. Try another one.");
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">
        Photograph <span className="font-normal text-muted-foreground">(optional)</span>
      </legend>
      <p id="photo-hint" className="text-sm text-muted-foreground">
        JPG, PNG or WebP, up to {LIMITS.photoMaxBytes / (1024 * 1024)} MB. Avoid showing faces, house numbers or
        other private details. Stays on this device until the report is sent.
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
            ref={inputRef}
            id="photo-file"
            type="file"
            accept={LIMITS.photoTypes.join(",")}
            className="sr-only"
            aria-describedby={`photo-hint${shownError ? " photo-error" : ""}`}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={reading}>
            <Camera aria-hidden /> {reading ? "Reading photo…" : "Add a photo"}
          </Button>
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
