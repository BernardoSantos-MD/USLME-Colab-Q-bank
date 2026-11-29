import { useEffect, useState } from "react";

export type DeviceFormat = "mobile" | "tablet" | "desktop";

export function detectDeviceFormat(width?: number): DeviceFormat {
  const w =
    typeof width === "number"
      ? width
      : typeof window !== "undefined"
      ? window.innerWidth
      : 1280;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

export function useDeviceFormat(): DeviceFormat {
  const [format, setFormat] = useState<DeviceFormat>(() => detectDeviceFormat());

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      const next = detectDeviceFormat(window.innerWidth);
      setFormat((prev) => (prev === next ? prev : next));
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return format;
}
