export default function LoadingState({ label = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="w-8 h-8 rounded-full border-[3px] border-brand-100 border-t-brand-600 animate-spin" />
      <p className="text-sm text-ink-500">{label}</p>
    </div>
  );
}
