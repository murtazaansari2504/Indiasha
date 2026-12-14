import { useEffect } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

export default function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDismiss, 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;
  const isError = toast.type === "error";

  return (
    <div className="fixed bottom-5 right-5 z-[60] animate-in fade-in slide-in-from-bottom-2">
      <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-card border text-sm font-medium
        ${isError ? "bg-risk-highBg border-risk-high/20 text-risk-high" : "bg-brand-50 border-brand-200 text-brand-700"}`}>
        {isError ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
        {toast.message}
      </div>
    </div>
  );
}
