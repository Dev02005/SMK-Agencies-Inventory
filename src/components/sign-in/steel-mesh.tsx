/**
 * The staff side's background: welded steel reinforcement mesh, the ribbed TMT bars laid on the diagonal, filling the
 * whole panel as a quiet texture on the light panel (so it never sits on top of the words). A band of light sweeps
 * slowly across it, as light runs along steel. With motion turned off the band waits off-screen and the mesh is
 * simply still.
 */
const TILE = 76;

function Bars({ stroke, opacity }: { stroke: string; opacity: number }) {
  const mid = TILE / 2;
  return (
    <g stroke={stroke} strokeOpacity={opacity}>
      {/* the bar itself */}
      <path d={`M0 ${mid}H${TILE}M${mid} 0V${TILE}`} strokeWidth={1.6} />
      {/* its ribs: short marks across the bar */}
      <path d={`M0 ${mid}H${TILE}M${mid} 0V${TILE}`} strokeWidth={5} strokeDasharray="1.2 5.8" />
      {/* the weld where two bars cross */}
      <rect x={mid - 3} y={mid - 3} width={6} height={6} fill={stroke} fillOpacity={opacity} strokeWidth={0} />
    </g>
  );
}

export function SteelMesh({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <defs>
        <pattern id="ska-mesh" width={TILE} height={TILE} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Bars stroke="#2747b5" opacity={0.05} />
        </pattern>
        <pattern id="ska-mesh-lit" width={TILE} height={TILE} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Bars stroke="#1f3b9a" opacity={0.16} />
        </pattern>
        <linearGradient id="ska-sheen">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.5" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="ska-sheen-mask">
          <rect x="-35%" y="-20%" width="35%" height="140%" fill="url(#ska-sheen)" className="motion-safe:animate-sheen" />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill="url(#ska-mesh)" />
      <rect width="100%" height="100%" fill="url(#ska-mesh-lit)" mask="url(#ska-sheen-mask)" />
    </svg>
  );
}
