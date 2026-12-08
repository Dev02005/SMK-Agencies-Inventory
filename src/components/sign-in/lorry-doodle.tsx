/**
 * The staff side's doodle: a lorry loaded with cement bags, with a tied bundle of TMT rods beside it, drawn in line.
 * Every stroke draws itself in once when the page opens (`doodle-draw` in globals.css); with motion off it is simply
 * there. Colour comes from `currentColor`.
 */
const BAG_W = 54;
const BAG_H = 21;

/** One cement bag lying flat: a soft pillow with stitched ends. */
function Bag({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width={BAG_W} height={BAG_H} rx={8} pathLength={1} />
      <path d={`M${x + 7} ${y + 4}v${BAG_H - 8}M${x + BAG_W - 7} ${y + 4}v${BAG_H - 8}`} strokeDasharray="2 3" strokeOpacity={0.7} />
    </g>
  );
}

function Wheel({ cx }: { cx: number }) {
  return (
    <g>
      <circle cx={cx} cy={318} r={19} pathLength={1} fill="currentColor" fillOpacity={0.08} />
      <circle cx={cx} cy={318} r={7} pathLength={1} />
    </g>
  );
}

// The load: three rows of bags, each row set back half a bag, like a lorry stacked at the mill.
const rows = [
  { y: 263, xs: [178, 234, 290, 346, 402] },
  { y: 241, xs: [206, 262, 318, 374] },
  { y: 219, xs: [234, 290, 346] },
];

// Rod ends in the bundle, packed in rows.
const rodEnds = [
  ...[0, 1, 2, 3, 4].map((i) => [516 + i * 10, 328] as const),
  ...[0, 1, 2, 3].map((i) => [521 + i * 10, 319] as const),
  ...[0, 1, 2].map((i) => [526 + i * 10, 310] as const),
];

export function LorryDoodle({ className }: { className?: string }) {
  return (
    <svg viewBox="20 180 640 180" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g className="doodle-draw">
        {/* ground */}
        <path d="M30 338H650" pathLength={1} strokeOpacity={0.6} />
        <path d="M60 346h40M140 346h22M300 346h60M470 346h30M590 346h24" strokeOpacity={0.35} pathLength={1} />

        {/* cab */}
        <path d="M58 306V252Q58 232 78 230H128L166 266V306" pathLength={1} />
        <path d="M80 242H124L150 268H80Z" pathLength={1} fill="currentColor" fillOpacity={0.1} />
        <path d="M58 286H70M150 284H166" pathLength={1} />
        {/* flat body and chassis */}
        <path d="M166 306H476V284H170" pathLength={1} />
        <path d="M170 284V262M476 284V262" pathLength={1} strokeOpacity={0.6} />
        <path d="M48 306H166" pathLength={1} />

        {rows.flatMap((r) => r.xs.map((x) => <Bag key={`${x}-${r.y}`} x={x} y={r.y} />))}

        <Wheel cx={104} />
        <Wheel cx={240} />
        <Wheel cx={414} />

        {/* the TMT bundle: rod ends packed together, the rods running back, two ties round them */}
        {rodEnds.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={4.2} pathLength={1} />
        ))}
        <path d="M562 328H640M557 319H636M552 310H632" pathLength={1} strokeOpacity={0.7} />
        <path d="M584 300V334M618 300V334" pathLength={1} strokeWidth={2.4} />
      </g>
    </svg>
  );
}
