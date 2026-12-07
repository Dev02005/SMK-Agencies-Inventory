/**
 * The customer side's picture: building blocks stacked into a rising structure, drawn in line on an isometric grid,
 * as if on a blueprint. Each block settles in once, from the bottom up (plain CSS, nothing left hidden if motion is
 * off), then the whole stack drifts very gently.
 */
const S = 34; // edge of one block, in SVG units
const CX = Math.cos(Math.PI / 6) * S;
const CY = Math.sin(Math.PI / 6) * S;

// [x, y, z] positions on the grid, bottom layer first: a stepped structure, like a building going up.
const blocks: [number, number, number][] = [
  [0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0], [0, 2, 0], [1, 2, 0], [0, 3, 0],
  [0, 0, 1], [1, 0, 1], [2, 0, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1],
  [0, 0, 2], [1, 0, 2], [0, 1, 2],
  [0, 0, 3],
];

function point(x: number, y: number, z: number) {
  return [300 + (x - y) * CX, 300 + (x + y) * CY - z * S] as const;
}

function faces(x: number, y: number, z: number) {
  const p = (dx: number, dy: number, dz: number) => point(x + dx, y + dy, z + dz).join(",");
  return {
    top: [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)].join(" "),
    left: [p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)].join(" "),
    right: [p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)].join(" "),
  };
}

// Painted back to front, so nearer blocks cover the ones behind.
const ordered = [...blocks].sort((a, b) => a[2] - b[2] || a[0] + a[1] - (b[0] + b[1]));

export function BlockStack({ className }: { className?: string }) {
  return (
    <svg viewBox="80 120 440 360" className={className} fill="none" aria-hidden="true">
      {ordered.map(([x, y, z], i) => {
        const f = faces(x, y, z);
        return (
          <g
            key={`${x}-${y}-${z}`}
            className="animate-rise"
            style={{ animationDelay: `${300 + i * 70}ms` }}
            stroke="currentColor"
            strokeWidth="1"
            strokeLinejoin="round"
          >
            <polygon points={f.left} fill="currentColor" fillOpacity="0.05" />
            <polygon points={f.right} fill="currentColor" fillOpacity="0.1" />
            <polygon points={f.top} fill="#f59e0b" fillOpacity={z === 3 ? 0.55 : 0.12} />
          </g>
        );
      })}
    </svg>
  );
}
