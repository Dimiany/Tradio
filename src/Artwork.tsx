import Svg, {
  ClipPath,
  Defs,
  G,
  Path,
  Rect,
  Circle,
  Text as Letter,
} from "react-native-svg";
import { useId } from "react";
import { seasonLabel } from "./catalogue";

type Sport = { sport: string; season: string };

const navy = "#14224d";

/** Regular polygon points around (x, y), first vertex at angle `turn` (degrees). */
function polygon(x: number, y: number, r: number, turn: number, sides = 5) {
  return (
    Array.from({ length: sides }, (_, i) => {
      const a = ((turn + (360 / sides) * i) * Math.PI) / 180;
      return `${i ? "L" : "M"}${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
    }).join("") + "Z"
  );
}

type Point = [number, number];
const at = (x: number, y: number, r: number, deg: number): Point => [
  x + r * Math.cos((deg * Math.PI) / 180),
  y + r * Math.sin((deg * Math.PI) / 180),
];
const line = (a: Point, b: Point) =>
  `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;

/**
 * A plain football seen face on: a black centre pentagon, five white hexagons
 * around it and five black pentagons at the rim, one beyond each corner.
 */
function Football({ x, y, r }: { x: number; y: number; r: number }) {
  const clip = "ball" + useId().replace(/\W/g, "");
  const inner = r * 0.3;
  const reach = r * 0.6;
  const size = r * 0.26;
  const corners = [0, 1, 2, 3, 4].map((i) => -90 + 72 * i);
  // Rim pentagon i points its first corner back at the centre.
  const rim = corners.map((deg) => {
    const [cx, cy] = at(x, y, reach + size, deg);
    return [0, 1, 2, 3, 4].map((k) => at(cx, cy, size, deg + 180 + 72 * k));
  });
  const outward = (v: Point) =>
    line(
      v,
      at(x, y, r * 1.3, (Math.atan2(v[1] - y, v[0] - x) * 180) / Math.PI),
    );
  const nearest = (a: Point[], b: Point[]) => {
    let best: [Point, Point] = [a[0]!, b[0]!];
    for (const p of a)
      for (const q of b)
        if (
          Math.hypot(p[0] - q[0], p[1] - q[1]) <
          Math.hypot(best[0][0] - best[1][0], best[0][1] - best[1][1])
        )
          best = [p, q];
    return best;
  };
  // Centre corner to rim pentagon, the hexagon edge between neighbouring rim
  // pentagons, and the outer corners of each rim pentagon out to the edge.
  const seams = corners.map((deg, i) => {
    const here = rim[i]!;
    const [a, b] = nearest(here, rim[(i + 1) % 5]!);
    return (
      line(at(x, y, inner, deg), here[0]!) +
      line(a, b) +
      outward(here[2]!) +
      outward(here[3]!)
    );
  });
  const patches = rim
    .map(
      (p) =>
        p
          .map(
            (v, k) => `${k ? "L" : "M"}${v[0].toFixed(1)} ${v[1].toFixed(1)}`,
          )
          .join("") + "Z",
    )
    .join("");
  return (
    <G>
      <Defs>
        <ClipPath id={clip}>
          <Circle cx={x} cy={y} r={r} />
        </ClipPath>
      </Defs>
      <Circle cx={x} cy={y} r={r} fill="#fff" />
      <G clipPath={`url(#${clip})`}>
        <Path d={seams.join("")} stroke="#111827" strokeWidth={2.2} />
        <Path d={patches} fill="#111827" />
      </G>
      <Path d={polygon(x, y, inner, -90)} fill="#111827" />
      <Circle
        cx={x}
        cy={y}
        r={r}
        fill="none"
        stroke="#111827"
        strokeWidth={3}
      />
    </G>
  );
}

/** A flat basketball: orange with the four seams. */
function Basketball({ x, y, r }: { x: number; y: number; r: number }) {
  const k = r * 0.62;
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill="#f0702c" />
      <Path
        d={`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}M${x - k} ${y - r * 0.79}q${k * 0.75} ${r * 0.79} 0 ${r * 1.58}M${x + k} ${y - r * 0.79}q${-k * 0.75} ${r * 0.79} 0 ${r * 1.58}`}
        stroke="#3a1606"
        strokeWidth={3}
        fill="none"
      />
      <Circle
        cx={x}
        cy={y}
        r={r}
        fill="none"
        stroke="#3a1606"
        strokeWidth={3}
      />
    </G>
  );
}

/** The year on a navy plate, centred on (x, y). */
function Year({ x, y, text }: { x: number; y: number; text: string }) {
  if (!text) return null;
  const size = text.length > 4 ? 21 : 28;
  const w = text.length * size * 0.62 + 16;
  return (
    <G>
      <Rect
        x={x - w / 2}
        y={y - size * 0.78}
        width={w}
        height={size * 1.2}
        rx={6}
        fill={navy}
      />
      <Letter
        x={x}
        y={y + size * 0.2}
        textAnchor="middle"
        fill="#fff"
        fontSize={size}
        fontWeight="800"
        fontFamily="Arial"
      >
        {text}
      </Letter>
    </G>
  );
}

/**
 * Two album cards. The front one carries the album's badge: a football and the
 * year for football, the season over a basketball for basketball, a star for
 * anything else.
 */
export function Artwork({ width, album }: { width: number; album?: Sport }) {
  const sport = album?.sport ?? "other";
  const year = album ? seasonLabel(album.season) : "";
  const football = sport === "football";
  return (
    <Svg width={width} height={width * 0.82} viewBox="0 0 360 295">
      <G rotation={-16} origin="130,146">
        <Rect
          x="58"
          y="46"
          width="157"
          height="203"
          rx="12"
          fill="#0b1430"
          opacity={0.45}
        />
        <Rect x="55" y="38" width="157" height="203" rx="12" fill="#f3f5ff" />
        <Rect x="63" y="46" width="141" height="187" rx="6" fill="#7ae6c3" />
        <Path
          d={
            sport === "basketball"
              ? "M75 58h116v163H75zM75 140h116M113 58v38h40V58M113 221v-38h40v38M87 58v14a46 46 0 0 0 92 0V58M87 221v-14a46 46 0 0 1 92 0v14"
              : "M75 58h116v163H75zM75 140h116M104 58v45h59V58M104 221v-45h59v45"
          }
          stroke="#0f1b3d"
          fill="none"
          strokeWidth="2"
        />
        <Circle
          cx={133}
          cy={140}
          r={25}
          fill="none"
          stroke="#0f1b3d"
          strokeWidth="2"
        />
      </G>
      <G rotation={10} origin="210,146">
        <Rect
          x="132"
          y="32"
          width="170"
          height="222"
          rx="14"
          fill="#0b1430"
          opacity={0.38}
        />
        <Rect x="128" y="25" width="170" height="222" rx="14" fill="#fffdf5" />
        <Rect
          x="136"
          y="33"
          width="154"
          height="181"
          rx="7"
          fill={football ? "#2e9e57" : "#ffc53d"}
        />
        {football ? (
          <Path
            d="M136 63h154v30H136zM136 123h154v30H136zM136 183h154v31H136z"
            fill="#289050"
          />
        ) : (
          <Path
            d="M136 136 277 33h6q7 0 7 7v25L136 183zM136 198 290 80v38L165 214h-22q-7 0-7-7zM187 214l103-80v73q0 7-7 7z"
            fill="#ffb02e"
          />
        )}
        {football ? (
          <>
            <Football x={213} y={108} r={50} />
            <Year x={213} y={190} text={year} />
          </>
        ) : sport === "basketball" ? (
          <>
            <Basketball x={213} y={123} r={64} />
            <Year x={213} y={128} text={year} />
          </>
        ) : (
          <Path
            d="M213 54l22 48 50 6-37 33 11 51-46-26-46 26 10-51-36-33 50-6z"
            fill="#fff8dc"
          />
        )}
        <Path
          d="M145 230h63m6 0h8m38 0h21"
          stroke={navy}
          strokeWidth={5}
          strokeLinecap="round"
        />
      </G>
    </Svg>
  );
}
