/**
 * The customer side's doodle: a house going up, drawn in line. Columns and slabs, a brick wall half laid, rebar
 * sticking out for the next floor, scaffolding, a cement mixer and a few bags. Every stroke draws itself in once
 * when the page opens (`doodle-draw` in globals.css); with motion off it is simply there. Colour comes from
 * `currentColor`, the bags in the logo's saffron.
 */
const GROUND = 360;
const BRICK_W = 24;
const BRICK_H = 12;

/** One course of bricks from `from` to `to`, every other course set over by half a brick. */
function bricks(course: number, from: number, to: number) {
  const y = GROUND - BRICK_H * (course + 1);
  const out: { x: number; y: number; w: number }[] = [];
  for (let x = from - (course % 2 ? BRICK_W / 2 : 0); x < to; x += BRICK_W) {
    const x0 = Math.max(x, from);
    const x1 = Math.min(x + BRICK_W, to);
    if (x1 - x0 > 2) out.push({ x: x0, y, w: x1 - x0 });
  }
  return out;
}

// The wall in the left bay, laid up to four courses, the top one only part way.
const wall = [...bricks(0, 112, 230), ...bricks(1, 112, 230), ...bricks(2, 112, 230), ...bricks(3, 112, 196)];

function Column({ x, top, bottom }: { x: number; top: number; bottom: number }) {
  return <rect x={x} y={top} width={12} height={bottom - top} pathLength={1} fill="currentColor" fillOpacity={0.06} />;
}

export function SiteDoodle({ className }: { className?: string }) {
  return (
    <svg viewBox="20 100 520 272" className={className} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g className="doodle-draw">
        {/* ground */}
        <path d={`M24 ${GROUND}H536`} pathLength={1} strokeOpacity={0.6} />

        {/* scaffolding beside the house */}
        <path d="M40 360V120M70 360V120" pathLength={1} />
        <path d="M34 305H76M34 250H76M34 195H76M34 140H76" pathLength={1} strokeOpacity={0.8} />
        <path d="M40 360L70 305L40 250L70 195L40 140" pathLength={1} strokeOpacity={0.5} />

        {/* ground floor: three columns under the first slab */}
        <Column x={100} top={254} bottom={GROUND} />
        <Column x={230} top={254} bottom={GROUND} />
        <Column x={360} top={254} bottom={GROUND} />
        <rect x={90} y={244} width={292} height={10} pathLength={1} fill="currentColor" fillOpacity={0.12} />

        {/* the brick wall half laid, and a door frame in the next bay */}
        {wall.map((b) => (
          <rect key={`${b.x}-${b.y}`} x={b.x} y={b.y} width={b.w} height={BRICK_H} pathLength={1} strokeWidth={1.1} />
        ))}
        <path d="M276 360V292H318V360" pathLength={1} />

        {/* first floor: built on the left with a window, rebar waiting on the right */}
        <Column x={100} top={144} bottom={244} />
        <Column x={230} top={144} bottom={244} />
        <rect x={112} y={144} width={118} height={100} pathLength={1} fill="currentColor" fillOpacity={0.05} />
        <rect x={146} y={170} width={50} height={44} pathLength={1} />
        <path d="M171 170V214M146 192H196" pathLength={1} strokeOpacity={0.7} />
        <rect x={90} y={134} width={162} height={10} pathLength={1} fill="currentColor" fillOpacity={0.12} />
        <path d="M104 134V114M108 134V118M234 134V114M238 134V118" pathLength={1} />
        <path d="M363 244V206h5M369 244V212h5" pathLength={1} />

        {/* cement mixer: a tilted drum on a stand, one wheel */}
        <path d="M410 300L450 284L470 318L430 336Z" pathLength={1} fill="currentColor" fillOpacity={0.08} />
        <ellipse cx={407} cy={302} rx={6} ry={13} transform="rotate(-22 407 302)" pathLength={1} />
        <path d="M424 296L444 330M438 291L458 325" pathLength={1} strokeOpacity={0.6} />
        <path d="M440 334L428 360M452 329L466 352" pathLength={1} />
        <circle cx={470} cy={352} r={8} pathLength={1} />

        {/* a few bags waiting */}
        <g stroke="#f59e0b" strokeOpacity={0.7} fill="#f59e0b" fillOpacity={0.14}>
          <rect x={484} y={339} width={46} height={21} rx={8} pathLength={1} />
          <rect x={492} y={318} width={42} height={21} rx={8} pathLength={1} />
        </g>
      </g>
    </svg>
  );
}
