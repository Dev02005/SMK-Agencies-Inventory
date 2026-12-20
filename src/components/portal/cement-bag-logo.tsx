/**
 * The help bot's mark: a friendly cement bag in the SKA colours (an orange band, a green stripe) with a face and a chat
 * dot, drawn in SVG so it stays sharp at any size and needs no image file. `animated`: it bobs gently, blinks now and
 * then, and its chat dot pulses; still for anyone whose device asks for less motion.
 */
export function CementBagLogo({ size = 32, className, animated = false }: { size?: number; className?: string; animated?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {animated && (
        <style>{`
          .ska-bag-body { animation: ska-bag-bob 2.6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
          .ska-bag-eye { animation: ska-bag-blink 4.2s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
          .ska-bag-dot { animation: ska-bag-pulse 2.6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
          @keyframes ska-bag-bob { 0%, 100% { transform: translateY(0) rotate(0deg); } 30% { transform: translateY(-1.6px) rotate(-2deg); } 60% { transform: translateY(0) rotate(1.5deg); } }
          @keyframes ska-bag-blink { 0%, 44%, 50%, 100% { transform: scaleY(1); } 47% { transform: scaleY(0.1); } }
          @keyframes ska-bag-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.14); } }
          @media (prefers-reduced-motion: reduce) { .ska-bag-body, .ska-bag-eye, .ska-bag-dot { animation: none; } }
        `}</style>
      )}
      <g className="ska-bag-body">
        {/* The sack: wider at the bottom, its top pinched and sewn shut. */}
        <path d="M12 9.5c0-1.4 1.1-2.5 2.5-2.5h19c1.4 0 2.5 1.1 2.5 2.5l2.4 28.2c.2 2.6-1.8 4.8-4.4 4.8H14c-2.6 0-4.6-2.2-4.4-4.8L12 9.5Z" fill="#c9ccd1" />
        <path d="M12 9.5c0-1.4 1.1-2.5 2.5-2.5h19c1.4 0 2.5 1.1 2.5 2.5l.3 3.5H11.7l.3-3.5Z" fill="#a9adb4" />
        <path d="M14.5 10h19" stroke="#7d828a" strokeWidth="1.2" strokeDasharray="1.6 1.6" strokeLinecap="round" />
        {/* The orange band with a face, and a green stripe under it. */}
        <rect x="11.2" y="17" width="25.6" height="13.5" rx="1.6" fill="#ec7a24" />
        <rect x="11" y="30.5" width="26" height="2.6" fill="#5bb33f" />
        <ellipse className="ska-bag-eye" cx="19.5" cy="22.2" rx="1.7" ry="2.1" fill="#1f2937" />
        <ellipse className="ska-bag-eye" cx="28.5" cy="22.2" rx="1.7" ry="2.1" fill="#1f2937" />
        <circle cx="20.1" cy="21.5" r="0.55" fill="#ffffff" />
        <circle cx="29.1" cy="21.5" r="0.55" fill="#ffffff" />
        <path d="M20.2 26.1c1 1.3 2.3 1.9 3.8 1.9s2.8-.6 3.8-1.9" stroke="#1f2937" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="16.4" cy="25.6" r="1.2" fill="#f6a15f" />
        <circle cx="31.6" cy="25.6" r="1.2" fill="#f6a15f" />
      </g>
      {/* The chat dot: it talks. */}
      <g className="ska-bag-dot">
        <circle cx="38.5" cy="9.5" r="6" fill="#2747b5" stroke="#ffffff" strokeWidth="1.6" />
        <circle cx="36" cy="9.5" r="0.95" fill="#ffffff" />
        <circle cx="38.5" cy="9.5" r="0.95" fill="#ffffff" />
        <circle cx="41" cy="9.5" r="0.95" fill="#ffffff" />
      </g>
    </svg>
  );
}
