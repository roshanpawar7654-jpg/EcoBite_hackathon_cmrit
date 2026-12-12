"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";

interface QrScannerProps {
  onScan: (token: string) => void;
}

export default function QrScanner({ onScan }: QrScannerProps) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null
  );
  const regionId = "ecobite-qr-reader";

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setActive(false);
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const startScanner = async () => {
    setError(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5QrCode = new Html5Qrcode(regionId);
      scannerRef.current = html5QrCode;
      setActive(true);

      await html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          onScan(decodedText);
          stopScanner();
        },
        () => {
          // ignore per-frame decode misses
        }
      );
    } catch {
      setActive(false);
      setError(
        "Camera unavailable or permission denied. Use the Manual QR Token entry box below."
      );
    }
  };

  return (
    <div className="bg-gray-50 border border-dashed border-gray-300 rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <p className="text-sm font-bold text-[#1B4332]">Camera QR Scanner</p>
          <p className="text-xs text-gray-500">
            Point camera at customer&apos;s Digital QR Pickup Pass
          </p>
        </div>
        {active ? (
          <button
            type="button"
            onClick={stopScanner}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
          >
            <CameraOff className="w-3.5 h-3.5" />
            Stop Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={startScanner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold hover:bg-[#2D6A4F]"
          >
            <Camera className="w-3.5 h-3.5" />
            Start Camera
          </button>
        )}
      </div>

      <div
        id={regionId}
        className={`w-full rounded-xl overflow-hidden bg-black/5 ${
          active ? "min-h-[240px]" : "h-0"
        }`}
      />

      {error && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">
          {error}
        </p>
      )}
    </div>
  );
}
