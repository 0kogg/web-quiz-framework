import { useEffect, useState } from "preact/hooks";

/** `off`, the Settings › Print action (opens the dialog), or the browser's own print. */
export type PrintMode = "off" | "dialog" | "native";

/**
 * Print renders every question. Settings › Print sets `dialog` and opens the
 * print dialog once the page has re-rendered; the browser's own print
 * (Ctrl+P) is detected with beforeprint/afterprint.
 */
export function usePrintMode(): [PrintMode, (mode: PrintMode) => void] {
  const [printMode, setPrintMode] = useState<PrintMode>("off");

  useEffect(() => {
    const handleBeforePrint = (): void => {
      setPrintMode((mode) => (mode === "off" ? "native" : mode));
    };
    const handleAfterPrint = (): void => {
      setPrintMode("off");
    };
    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, []);

  useEffect(() => {
    if (printMode === "dialog" && typeof window.print === "function") {
      window.print();
    }
  }, [printMode]);

  return [printMode, setPrintMode];
}
