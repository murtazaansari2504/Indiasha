export default function Logo({ withWordmark = true, size = 32 }) {
  return (
    <div className="flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <path
          d="M20 3 L34 8.5 V19 C34 27.5 28 34 20 37 C12 34 6 27.5 6 19 V8.5 L20 3 Z"
          fill="#16794F"
        />
        <path
          d="M13.5 20 L18 24.5 L27 14.5"
          stroke="white"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      {withWordmark && (
        <span className="font-display font-bold text-lg text-ink-900 tracking-tight">
          INDIA<span className="text-brand-600">sha</span>
        </span>
      )}
    </div>
  );
}
