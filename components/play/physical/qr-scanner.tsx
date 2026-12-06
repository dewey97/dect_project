"use client";

import { useEffect, useRef, useState } from "react";
import { parseRoomQr } from "@/lib/rooms/code";

type ScanResult = NonNullable<ReturnType<typeof parseRoomQr>>;

/** BarcodeDetector của trình duyệt (Chrome/Android); chưa có trong lib DOM của TS. */
interface NativeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: {
      new (opts: { formats: string[] }): NativeDetector;
      getSupportedFormats?: () => Promise<string[]>;
    };
  }
}

async function createDecoder(): Promise<
  (video: HTMLVideoElement, canvas: HTMLCanvasElement) => Promise<string | null>
> {
  const Native = window.BarcodeDetector;
  if (Native && (await Native.getSupportedFormats?.())?.includes("qr_code")) {
    const detector = new Native({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  // Safari/iOS chưa có BarcodeDetector: giải mã bằng jsQR, chỉ tải khi cần.
  const { default: jsQR } = await import("jsqr");
  return async (video, canvas) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    const scale = Math.min(1, 640 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return (
      jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })
        ?.data ?? null
    );
  };
}

function cameraError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Chưa được phép dùng camera. Cho phép camera trong cài đặt trình duyệt, hoặc nhập mã phòng bên dưới.";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "Không tìm thấy camera. Nhập mã phòng bên dưới.";
  return "Không mở được camera. Nhập mã phòng bên dưới.";
}

/**
 * Khung quét QR phòng (Figma UIUX New 1.3): chạm để bật camera sau, đọc link mời
 * hoặc mã phòng. Camera chỉ bật khi người chơi chạm, tắt ngay khi đọc được mã.
 */
export function QrScanner({
  onResult,
}: {
  onResult: (result: ScanResult) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const stop = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  };

  useEffect(() => stop, []);

  useEffect(() => {
    if (!scanning) return;
    let alive = true;
    let timer = 0;
    (async () => {
      const decode = await createDecoder();
      const tick = async () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!alive || !video || !canvas) return;
        try {
          const raw = await decode(video, canvas);
          if (raw) {
            const parsed = parseRoomQr(raw);
            if (parsed) {
              stop();
              onResultRef.current(parsed);
              return;
            }
            setMessage(
              "Mã QR này không phải mã phòng. Quét QR trong phòng chờ của chủ phòng.",
            );
          }
        } catch {
          // Khung hình chưa sẵn sàng: thử lại ở nhịp sau.
        }
        if (alive) timer = window.setTimeout(tick, 250);
      };
      tick();
    })();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [scanning]);

  const start = async () => {
    setMessage(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("Trình duyệt không mở được camera. Nhập mã phòng bên dưới.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
    } catch (err) {
      stop();
      setMessage(cameraError(err));
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={scanning ? stop : start}
        aria-label={scanning ? "Tắt camera" : "Bật camera quét mã QR"}
        className="relative aspect-square w-full overflow-hidden rounded-(--px-r-panel) bg-(--px-ink)"
      >
        <video
          ref={videoRef}
          muted
          playsInline
          aria-hidden
          className={`absolute inset-0 h-full w-full object-cover ${scanning ? "" : "hidden"}`}
        />
        {scanning && (
          <span aria-hidden className="absolute inset-0 bg-black/20" />
        )}
        <span
          aria-hidden
          className="absolute left-5 top-5 h-11 w-11 border-l-8 border-t-8 border-(--px-cream)"
        />
        <span
          aria-hidden
          className="absolute right-5 top-5 h-11 w-11 border-r-8 border-t-8 border-(--px-cream)"
        />
        <span
          aria-hidden
          className="absolute bottom-5 left-5 h-11 w-11 border-b-8 border-l-8 border-(--px-cream)"
        />
        <span
          aria-hidden
          className="absolute bottom-5 right-5 h-11 w-11 border-b-8 border-r-8 border-(--px-cream)"
        />
        {!scanning && (
          <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-16 text-center text-[13px] font-medium text-(--px-cream)">
            Quét mã QR để tiếp tục
            <span className="mt-1 block text-[11px] font-normal text-(--px-cream)/70">
              Chạm để bật camera
            </span>
          </span>
        )}
      </button>
      <canvas ref={canvasRef} hidden />
      {message && (
        <p role="alert" className="text-xs font-medium text-(--px-error)">
          {message}
        </p>
      )}
    </div>
  );
}
