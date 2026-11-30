import { useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { Notice } from "./ui";
export function Scanner({
  onToken,
  onClose,
}: {
  onToken: (token: string) => void;
  onClose: () => void;
}) {
  const supported = window.isSecureContext && !!navigator.mediaDevices;
  const video = useRef<HTMLVideoElement>(null),
    found = useRef(false),
    [error, setError] = useState<Error | null>(() =>
      supported
        ? null
        : new Error(
            "Kamera memerlukan HTTPS atau localhost. Gunakan masukan token sebagai alternatif.",
          ),
    );
  useEffect(() => {
    let active = true,
      controls: IScannerControls | undefined;
    const reader = new BrowserQRCodeReader();
    if (!supported) return;
    reader
      .decodeFromVideoDevice(undefined, video.current!, (result) => {
        if (active && result && !found.current) {
          found.current = true;
          controls?.stop();
          onToken(result.getText());
        }
      })
      .then((c) => {
        controls = c;
        if (!active) c.stop();
      })
      .catch(() => {
        if (active)
          setError(
            new Error(
              "Kamera tidak tersedia atau izin belum diberikan. Gunakan masukan token.",
            ),
          );
      });
    return () => {
      active = false;
      controls?.stop();
    };
  }, [onToken, supported]);
  return (
    <div className="scanner">
      <video ref={video} muted playsInline aria-label="Pratinjau kamera QR" />
      <Notice error={error} />
      <button className="button secondary" onClick={onClose}>
        Tutup kamera
      </button>
    </div>
  );
}
