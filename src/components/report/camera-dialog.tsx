"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, SwitchCamera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Whether a live camera preview can be opened in this browser. */
export function canUseLiveCamera(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Live camera preview for browsers where the file input can't open the camera
 * directly (laptops and desktops). Phones use their own camera app instead.
 */
export function CameraDialog({
  open,
  onOpenChange,
  onCapture,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCapture: (file: File) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        const v = videoRef.current;
        if (v) {
          v.srcObject = s;
          void v.play().catch(() => {});
        }
        setError(null);
        setReady(true);
      })
      .catch((err: DOMException) => {
        if (cancelled) return;
        setReady(false);
        setError(
          err.name === "NotAllowedError"
            ? "Camera permission is turned off for this site. Allow the camera in your browser's site settings, or choose a photo from your files instead."
            : err.name === "NotFoundError" || err.name === "OverconstrainedError"
              ? "No camera was found on this device. Choose a photo from your files instead."
              : "The camera could not be opened. It may be in use by another app.",
        );
      });
    return () => {
      cancelled = true;
      setReady(false);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, facing]);

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onCapture(new File([blob], `photo-${Date.now()}.jpg`, { type: "image/jpeg" }));
        onOpenChange(false);
      },
      "image/jpeg",
      0.9,
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Take a photo</DialogTitle>
          <DialogDescription>Point the camera at the incident, then press Capture.</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm font-medium text-orange-900">
            {error}
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} playsInline muted className="aspect-video w-full object-contain" aria-label="Camera preview" />
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="button" variant="outline" onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))} disabled={!!error}>
            <SwitchCamera aria-hidden /> Switch camera
          </Button>
          <Button type="button" onClick={capture} disabled={!ready}>
            <Camera aria-hidden /> Capture
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
