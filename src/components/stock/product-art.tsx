import type { CSSProperties, ReactNode } from "react";
import type { Product } from "@/lib/data/types";

/**
 * A small 3D model of a product that turns slowly on the spot (CSS 3D, no images, no library): a cement bag printed
 * with the brand and type, a tied bundle of steel rods, or a carton for anything else. Each product gets its own print
 * colour from its id, so different bags in one godown look different. Hovering pauses it; reduced motion keeps it still.
 */
export type ArtKind = "bag" | "steel" | "box";

export function artKind(p: Pick<Product, "category" | "unit">): ArtKind {
  const category = p.category.toLowerCase();
  if (category.includes("cement") || p.unit === "bag") return "bag";
  if (category.includes("steel") || category.includes("iron") || p.unit === "kg" || p.unit === "ton") return "steel";
  return "box";
}

// Print colours for bags and carton labels: deep, ink-like, distinct from each other.
const PRINTS = ["#c0392b", "#1f6fb2", "#1e8a5a", "#b8650f", "#6b3fa0", "#0f7c86", "#a32d6b", "#37474f"];

function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** "Deccan" -> "DECCAN", trimmed to fit. */
const brandLine = (brand: string) => brand.trim().toUpperCase().slice(0, 9);

/** The short type printed on the bag: "OPC", "PPC", "53 GRADE"; else the name without the brand. */
function typeLine(p: Pick<Product, "name" | "brand" | "variant">) {
  const withoutBrand = p.brand ? p.name.replace(new RegExp(`^${p.brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "") : p.name;
  return (p.variant || withoutBrand || p.name).trim().toUpperCase().slice(0, 8);
}

/** "TMT 8 mm" -> "8 mm"; "MS iron" -> "MS". */
function sizeLine(p: Pick<Product, "name" | "variant">) {
  const mm = `${p.variant ?? ""} ${p.name}`.match(/(\d+(?:\.\d+)?)\s*mm/i);
  if (mm) return `${mm[1]} mm`;
  return (p.variant || p.name).trim().split(/\s+/)[0].toUpperCase().slice(0, 5);
}

export function ProductArt({ product, size = 112 }: { product: Pick<Product, "id" | "name" | "brand" | "variant" | "category" | "unit">; size?: number }) {
  const kind = artKind(product);
  const h = hash(product.id);
  const print = PRINTS[h % PRINTS.length];
  return (
    <div
      role="img"
      aria-label={`${product.name}: ${kind === "bag" ? "cement bag" : kind === "steel" ? "steel bundle" : "carton"}`}
      className="art-stage relative mx-auto"
      style={{ width: size, height: size, perspective: size * 5 }}
    >
      {/* Shadow on the floor; it stays put while the model turns. */}
      <div className="absolute inset-x-[14%] bottom-[6%] h-[10%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(27,34,48,0.28),transparent)]" aria-hidden />
      <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: `rotateX(-16deg) scale(${size / 112})` }} aria-hidden>
        {/* Each tile starts at a different point of the turn, so a row of them doesn't move in step. */}
        <div className="art-spin absolute inset-0" style={{ transformStyle: "preserve-3d", animationDelay: `-${(h % 140) / 10}s` }}>
          {kind === "bag" && <Bag print={print} brand={brandLine(product.brand)} type={typeLine(product)} />}
          {kind === "steel" && <Steel size={sizeLine(product)} />}
          {kind === "box" && <Box print={print} label={brandLine(product.brand || product.name).slice(0, 7)} />}
        </div>
      </div>
    </div>
  );
}

/** One flat face of a model: w × h, centred on the model's middle, then moved into place. */
function Face({ w, h, transform, style, children }: { w: number; h: number; transform: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div
      className="absolute left-1/2 top-1/2 overflow-hidden"
      style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform, backfaceVisibility: "hidden", ...style }}
    >
      {children}
    </div>
  );
}

/** The six faces of a w × h × d block, each with its own look. */
function Block({
  w,
  h,
  d,
  y = 0,
  faces,
}: {
  w: number;
  h: number;
  d: number;
  y?: number;
  faces: Record<"front" | "back" | "left" | "right" | "top" | "bottom", { style?: CSSProperties; children?: ReactNode }>;
}) {
  const at = (t: string) => `translateY(${y}px) ${t}`;
  return (
    <>
      <Face w={w} h={h} transform={at(`translateZ(${d / 2}px)`)} {...faces.front} />
      <Face w={w} h={h} transform={at(`rotateY(180deg) translateZ(${d / 2}px)`)} {...faces.back} />
      <Face w={d} h={h} transform={at(`rotateY(90deg) translateZ(${w / 2}px)`)} {...faces.right} />
      <Face w={d} h={h} transform={at(`rotateY(-90deg) translateZ(${w / 2}px)`)} {...faces.left} />
      <Face w={w} h={d} transform={at(`rotateX(90deg) translateZ(${h / 2}px)`)} {...faces.top} />
      <Face w={w} h={d} transform={at(`rotateX(-90deg) translateZ(${h / 2}px)`)} {...faces.bottom} />
    </>
  );
}

// ── Cement bag: a stitched paper sack, the brand and type printed on both broad sides ────────────────────────────

const paper = "linear-gradient(90deg, #fbfaf6 0%, #f1ede5 55%, #e2ddd2 100%)";
const stitch = "1.5px dashed rgba(110,104,94,0.45)";

function BagPrint({ print, brand, type }: { print: string; brand: string; type: string }) {
  return (
    <div className="flex h-full flex-col items-center font-sans" style={{ background: paper }}>
      <div className="mx-1.5 mt-[5px] w-[calc(100%-12px)]" style={{ borderTop: stitch }} />
      <span className="mt-[8px] text-[8.5px] font-extrabold tracking-[0.04em]" style={{ color: print }}>
        {brand}
      </span>
      <span
        className="mt-[5px] grid h-[19px] w-full place-items-center font-extrabold tracking-[0.06em] text-white"
        style={{ background: print, fontSize: type.length > 5 ? 8 : 11 }}
      >
        {type}
      </span>
      <span className="mt-auto mb-[9px] text-[6.5px] font-bold text-[#4b4f58]">50 KG</span>
      <div className="mx-1.5 mb-[5px] w-[calc(100%-12px)]" style={{ borderTop: stitch }} />
      {/* Roundness: light from the left, the paper bulging away at the edges. */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 90% at 35% 40%, rgba(255,255,255,0.35), transparent 55%, rgba(0,0,0,0.12))" }} />
    </div>
  );
}

function Bag({ print, brand, type }: { print: string; brand: string; type: string }) {
  const side = { background: "linear-gradient(90deg, #d6d0c4, #e6e1d6 50%, #d2ccbf)", borderRadius: 8 };
  const end = { background: "linear-gradient(#efebe3, #ddd7cb)", borderRadius: 10 };
  return (
    <Block
      w={54}
      h={76}
      d={22}
      faces={{
        front: { style: { borderRadius: "14px / 10px" }, children: <BagPrint print={print} brand={brand} type={type} /> },
        back: { style: { borderRadius: "14px / 10px" }, children: <BagPrint print={print} brand={brand} type={type} /> },
        left: { style: side, children: <div className="absolute inset-x-[7px] inset-y-2" style={{ background: print, opacity: 0.5 }} /> },
        right: { style: side, children: <div className="absolute inset-x-[7px] inset-y-2" style={{ background: print, opacity: 0.5 }} /> },
        top: { style: end },
        bottom: { style: end },
      }}
    />
  );
}

// ── Steel: nine ribbed rods in a 4-3-2 pile, tied with wire, a size tag on top ──────────────────────────────────

const ROD_R = 6;
const ROD_LEN = 82;
// Where each rod sits, seen end-on (y down, z towards you): a pyramid of 4, 3, 2.
const RODS: [number, number][] = [
  [18, -18], [18, -6], [18, 6], [18, 18],
  [8, -12], [8, 0], [8, 12],
  [-2, -6], [-2, 6],
];

function Rod({ y, z }: { y: number; z: number }) {
  const side = ROD_R; // a hexagon's side equals its radius
  const inset = ROD_R * 0.866;
  return (
    <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: `translate3d(0, ${y}px, ${z}px)` }}>
      {[0, 1, 2, 3, 4, 5].map((k) => {
        // Faces turned up catch the light; faces turned down sit in shade.
        const light = [0.95, 0.75, 0.45, 0.3, 0.45, 0.75][k];
        const base = Math.round(70 + light * 110);
        return (
          <Face
            key={k}
            w={ROD_LEN}
            h={side + 0.6}
            transform={`rotateX(${k * 60}deg) translateZ(${inset}px)`}
            style={{
              backfaceVisibility: "visible",
              background: `repeating-linear-gradient(100deg, rgba(20,25,32,0.32) 0 1px, transparent 1px 5px), rgb(${base - 8}, ${base}, ${base + 12})`,
            }}
          />
        );
      })}
      {[90, -90].map((turn) => (
        <Face
          key={turn}
          w={ROD_R * 2}
          h={ROD_R * 2}
          transform={`rotateY(${turn}deg) translateZ(${ROD_LEN / 2}px)`}
          style={{ borderRadius: "50%", background: "radial-gradient(circle at 40% 38%, #eef1f5, #a9b3bf 55%, #5b6573)", boxShadow: "inset 0 0 0 1px #3b4350" }}
        />
      ))}
    </div>
  );
}

function Steel({ size }: { size: string }) {
  return (
    <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: "translateY(8px)" }}>
      {RODS.map(([y, z], i) => (
        <Rod key={i} y={y} z={z} />
      ))}
      {/* Binding wire round the pile, near both ends. */}
      {[-26, 26].map((x) => (
        <Face key={x} w={52} h={38} transform={`translate3d(${x}px, 8px, 0) rotateY(90deg)`} style={{ backfaceVisibility: "visible", overflow: "visible" }}>
          <svg viewBox="0 0 52 38" className="size-full overflow-visible">
            <polygon points="14,1 38,1 51,37 1,37" fill="none" stroke="#c26a1b" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        </Face>
      ))}
      {/* The size tag, tied on top of the pile. */}
      <Face
        w={30}
        h={14}
        transform="translateY(-9px) rotateX(90deg)"
        style={{ backfaceVisibility: "visible", borderRadius: 3, background: "#fff", boxShadow: "inset 0 0 0 1px #c9ced6" }}
      >
        <span className="grid h-full place-items-center font-sans text-[7.5px] font-extrabold text-[#2d3440]">{size}</span>
      </Face>
    </div>
  );
}

// ── Carton: a taped cardboard box, the label on the front and back ──────────────────────────────────────────────

const kraft = (shade: number) => `linear-gradient(90deg, rgb(${206 * shade}, ${160 * shade}, ${104 * shade}), rgb(${218 * shade}, ${174 * shade}, ${118 * shade}))`;
const tape = "rgba(240,228,203,0.95)";

function BoxLabel({ print, label }: { print: string; label: string }) {
  return (
    <div className="relative h-full" style={{ background: kraft(1) }}>
      <div className="absolute left-1/2 top-0 h-[12px] w-[14px] -translate-x-1/2" style={{ background: tape }} />
      <div className="absolute inset-x-[9px] bottom-[8px] top-[18px] overflow-hidden rounded-[2px] bg-[#fbf7ee] font-sans">
        <div className="h-[6px]" style={{ background: print }} />
        <p className="mt-[3px] text-center text-[7.5px] font-extrabold tracking-[0.04em]" style={{ color: print }}>
          {label}
        </p>
      </div>
    </div>
  );
}

function Box({ print, label }: { print: string; label: string }) {
  const side = (shade: number) => ({
    style: { background: kraft(shade) },
    children: <p className="mt-[8px] text-center font-sans text-[11px] font-bold leading-none text-[#6e4b25]/60">↑↑</p>,
  });
  return (
    <Block
      w={62}
      h={50}
      d={48}
      y={6}
      faces={{
        front: { children: <BoxLabel print={print} label={label} /> },
        back: { children: <BoxLabel print={print} label={label} /> },
        left: side(0.86),
        right: side(0.86),
        top: {
          style: { background: "linear-gradient(#ecc894, #e2b97f)" },
          children: (
            <>
              <div className="absolute inset-y-0 left-1/2 w-px bg-[#b98a52]" />
              <div className="absolute inset-y-0 left-1/2 w-[14px] -translate-x-1/2" style={{ background: tape }} />
            </>
          ),
        },
        bottom: { style: { background: kraft(0.7) } },
      }}
    />
  );
}
