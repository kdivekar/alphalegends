/**
 * A football pitch drawn to scale (105 × 68 m, 10 units per metre): mowing
 * stripes, all line markings and goals. Horizontal on wider screens, rotated
 * to portrait on phones so the whole pitch stays recognisable.
 */

const W = 1050;
const H = 680;
const STRIPES = 14;

function Markings() {
  const line = { fill: "none", stroke: "white", strokeOpacity: 0.85, strokeWidth: 4 } as const;
  const spot = { fill: "white", fillOpacity: 0.9 } as const;
  const m = 40; // margin around the touchlines
  const L = m, R = W - m, T = m, B = H - m, CY = H / 2, CX = W / 2;
  const box = { depth: 165, half: 201.5 };     // penalty area: 16.5 m × 40.3 m
  const six = { depth: 55, half: 91.5 };       // goal area: 5.5 m × 18.3 m
  const spotD = 110;                           // penalty spot: 11 m
  const r = 91.5;                              // centre circle / arc radius: 9.15 m
  const arcDy = Math.sqrt(r * r - (box.depth - spotD) ** 2);
  const goalHalf = 36.6;                       // goal: 7.32 m wide

  return (
    <>
      <rect x={L} y={T} width={R - L} height={B - T} {...line} />
      <line x1={CX} y1={T} x2={CX} y2={B} {...line} />
      <circle cx={CX} cy={CY} r={r} {...line} />
      <circle cx={CX} cy={CY} r={5} {...spot} />

      {/* Left end */}
      <rect x={L} y={CY - box.half} width={box.depth} height={box.half * 2} {...line} />
      <rect x={L} y={CY - six.half} width={six.depth} height={six.half * 2} {...line} />
      <circle cx={L + spotD} cy={CY} r={4} {...spot} />
      <path d={`M ${L + box.depth} ${CY - arcDy} A ${r} ${r} 0 0 1 ${L + box.depth} ${CY + arcDy}`} {...line} />
      <rect x={L - 18} y={CY - goalHalf} width={18} height={goalHalf * 2} {...line} strokeWidth={3} />

      {/* Right end */}
      <rect x={R - box.depth} y={CY - box.half} width={box.depth} height={box.half * 2} {...line} />
      <rect x={R - six.depth} y={CY - six.half} width={six.depth} height={six.half * 2} {...line} />
      <circle cx={R - spotD} cy={CY} r={4} {...spot} />
      <path d={`M ${R - box.depth} ${CY - arcDy} A ${r} ${r} 0 0 0 ${R - box.depth} ${CY + arcDy}`} {...line} />
      <rect x={R} y={CY - goalHalf} width={18} height={goalHalf * 2} {...line} strokeWidth={3} />

      {/* Corner arcs */}
      <path d={`M ${L + 12} ${T} A 12 12 0 0 1 ${L} ${T + 12}`} {...line} />
      <path d={`M ${R - 12} ${T} A 12 12 0 0 0 ${R} ${T + 12}`} {...line} />
      <path d={`M ${L} ${B - 12} A 12 12 0 0 1 ${L + 12} ${B}`} {...line} />
      <path d={`M ${R} ${B - 12} A 12 12 0 0 0 ${R - 12} ${B}`} {...line} />
    </>
  );
}

function Grass({ id }: { id: string }) {
  const stripe = W / STRIPES;
  return (
    <>
      <defs>
        <radialGradient id={`${id}-light`} cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="white" stopOpacity="0.16" />
          <stop offset="60%" stopColor="white" stopOpacity="0" />
          <stop offset="100%" stopColor="black" stopOpacity="0.35" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="#2e8b3a" />
      {Array.from({ length: STRIPES }, (_, i) =>
        i % 2 ? <rect key={i} x={i * stripe} width={stripe} height={H} fill="#277a32" /> : null)}
      <rect width={W} height={H} fill={`url(#${id}-light)`} />
    </>
  );
}

export function PitchBackground({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden bg-[#277a32] ${className}`}>
      {/* Landscape (tablet / desktop) */}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="hidden size-full sm:block">
        <Grass id="pitch-h" />
        <Markings />
      </svg>
      {/* Portrait (phones): same pitch rotated 90° */}
      <svg viewBox={`0 0 ${H} ${W}`} preserveAspectRatio="xMidYMid slice" className="size-full sm:hidden">
        <g transform={`translate(${H} 0) rotate(90)`}>
          <Grass id="pitch-v" />
          <Markings />
        </g>
      </svg>
    </div>
  );
}
