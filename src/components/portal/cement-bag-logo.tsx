/**
 * The help bot's mark: a cement bag with the SKA colours (an orange band, a green stripe) and a little chat dot, drawn in
 * SVG so it stays sharp at any size and needs no image file.
 */
export function CementBagLogo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {/* The sack: wider at the bottom, its top pinched and sewn shut. */}
      <path d="M12 9.5c0-1.4 1.1-2.5 2.5-2.5h19c1.4 0 2.5 1.1 2.5 2.5l2.4 28.2c.2 2.6-1.8 4.8-4.4 4.8H14c-2.6 0-4.6-2.2-4.4-4.8L12 9.5Z" fill="#c9ccd1" />
      <path d="M12 9.5c0-1.4 1.1-2.5 2.5-2.5h19c1.4 0 2.5 1.1 2.5 2.5l.3 3.5H11.7l.3-3.5Z" fill="#a9adb4" />
      <path d="M14.5 10h19" stroke="#7d828a" strokeWidth="1.2" strokeDasharray="1.6 1.6" strokeLinecap="round" />
      {/* The label band, in the SKA orange, with a green stripe. */}
      <rect x="11.2" y="18" width="25.6" height="12.5" rx="1.6" fill="#ec7a24" />
      <rect x="11" y="30.5" width="26" height="2.6" fill="#5bb33f" />
      <text x="24" y="27" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="7.4" fontWeight="800" fill="#ffffff" letterSpacing="0.3">
        50 KG
      </text>
      {/* The chat dot: it talks. */}
      <circle cx="38.5" cy="9.5" r="6" fill="#2747b5" stroke="#ffffff" strokeWidth="1.6" />
      <circle cx="36" cy="9.5" r="0.95" fill="#ffffff" />
      <circle cx="38.5" cy="9.5" r="0.95" fill="#ffffff" />
      <circle cx="41" cy="9.5" r="0.95" fill="#ffffff" />
    </svg>
  );
}
