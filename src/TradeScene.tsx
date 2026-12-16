import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as Letter,
} from "react-native-svg";
import { album, theme } from "./styles";

const navy = theme.brandDark;
const cream = "#fffdf8";
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}l${r * 0.25} ${r * 0.75} ${r * 0.75} ${r * 0.25}-${r * 0.75} ${r * 0.25}-${r * 0.25} ${r * 0.75}-${r * 0.25}-${r * 0.75}-${r * 0.75}-${r * 0.25} ${r * 0.75}-${r * 0.25}z`;

/** Basketball player dribbling, drawn in a 104 × 118 panel. */
function Hooper() {
  const skin = "#b87650";
  return (
    <G>
      {/* Court floor and key line. */}
      <Rect x={0} y={96} width={104} height={22} fill="#ff8f75" />
      <Path
        d="M18 118q34-26 68 0"
        stroke={cream}
        strokeWidth={2}
        fill="none"
        opacity={0.7}
      />
      {/* Legs and shoes. */}
      <Rect x={41} y={86} width={8} height={22} rx={3} fill={skin} />
      <Rect x={55} y={86} width={8} height={22} rx={3} fill={skin} />
      <Path d="M37 106h14v6H35q-1-6 2-6zM53 106h14q3 0 2 6H53z" fill={cream} />
      <Path d="M36 112h15M53 112h16" stroke={navy} strokeWidth={2} />
      {/* Shorts. */}
      <Path d="M38 72h28l3 20H55l-3-8-3 8H35z" fill={navy} />
      <Path d="M38 76h28" stroke={theme.sun} strokeWidth={2} />
      {/* Arms: one raised for balance, one pushing the ball down. */}
      <Path
        d="M39 47q-14 4-18 18"
        stroke={skin}
        strokeWidth={7}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M65 47q12 8 14 26"
        stroke={skin}
        strokeWidth={7}
        strokeLinecap="round"
        fill="none"
      />
      {/* Jersey. */}
      <Path d="M40 42h8q4 6 8 0h8l2 32H38z" fill={theme.sun} />
      <Path d="M48 42q4 7 8 0" stroke={navy} strokeWidth={2} fill="none" />
      <Letter
        x={52}
        y={67}
        textAnchor="middle"
        fill={navy}
        fontSize={15}
        fontWeight="900"
        fontFamily="Arial"
      >
        7
      </Letter>
      {/* Head. */}
      <Rect x={48} y={33} width={8} height={8} fill={skin} />
      <Circle cx={52} cy={25} r={12} fill={skin} />
      <Path d="M40 23q1-12 12-12t12 12q-4-5-12-5t-12 5z" fill={navy} />
      <Path d="M40 21h24" stroke={theme.coral} strokeWidth={3} />
      <Circle cx={47.5} cy={26} r={1.6} fill={navy} />
      <Circle cx={56.5} cy={26} r={1.6} fill={navy} />
      <Path
        d="M48 30q4 3.5 8 0"
        stroke={navy}
        strokeWidth={1.6}
        fill="none"
        strokeLinecap="round"
      />
      {/* Ball mid-bounce with motion lines. */}
      <Circle
        cx={82}
        cy={88}
        r={9}
        fill="#ff7a2f"
        stroke={navy}
        strokeWidth={1.6}
      />
      <Path
        d="M73 88h18M82 79v18M76 81q5 7 0 14M88 81q-5 7 0 14"
        stroke={navy}
        strokeWidth={1.2}
        fill="none"
      />
      <Path
        d="M93 76l5-4M95 83l6-1M71 76l-4-4"
        stroke={cream}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </G>
  );
}

/** Football player striking the ball, drawn in a 104 × 118 panel. */
function Striker() {
  const skin = "#f0c19a";
  return (
    <G>
      {/* Pitch stripes. */}
      <Rect x={0} y={98} width={104} height={20} fill="#45c9a0" />
      <Path d="M0 108h104" stroke="#a6efd7" strokeWidth={2} />
      {/* Standing leg. */}
      <Rect x={40} y={80} width={8} height={26} rx={3} fill={skin} />
      <Rect x={40} y={94} width={8} height={10} fill={theme.sun} />
      <Path d="M36 104h13v7H34q-1-7 2-7z" fill={navy} />
      {/* Kicking leg swinging forward. */}
      <Path
        d="M54 82l14 14"
        stroke={skin}
        strokeWidth={8}
        strokeLinecap="round"
      />
      <Path
        d="M63 91l7 7"
        stroke={theme.sun}
        strokeWidth={8}
        strokeLinecap="round"
      />
      <Path d="M68 97l8 3q3 2 0 5l-10-1z" fill={navy} />
      {/* Shorts. */}
      <Path d="M37 68h24l2 16H51l-2-6-2 6H35z" fill={cream} />
      {/* Arms out for balance. */}
      <Path
        d="M38 44q-12 0-18 12"
        stroke={skin}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M60 44q12-4 18-14"
        stroke={skin}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      {/* Shirt with sleeves. */}
      <Path
        d="M38 40h22l6 9-5 3-1-3 1 21H37l1-21-1 3-5-3z"
        fill={theme.coral}
      />
      <Path d="M44 40q5 5 10 0" stroke={navy} strokeWidth={2} fill="none" />
      <Path d="M49 46v24" stroke={cream} strokeWidth={2} opacity={0.6} />
      {/* Head. */}
      <Rect x={45} y={31} width={8} height={8} fill={skin} />
      <Circle cx={49} cy={23} r={11.5} fill={skin} />
      <Path
        d="M37.5 22q0-12 12-12 10 0 11 9-5-4-10-2-6 2-13 5z"
        fill="#6b3b1f"
      />
      <Circle cx={45} cy={24} r={1.6} fill={navy} />
      <Circle cx={53.5} cy={24} r={1.6} fill={navy} />
      <Path
        d="M45 28.5q4 3 8 0"
        stroke={navy}
        strokeWidth={1.6}
        fill="none"
        strokeLinecap="round"
      />
      {/* Ball leaving the boot. */}
      <Circle
        cx={88}
        cy={96}
        r={9}
        fill={cream}
        stroke={navy}
        strokeWidth={1.6}
      />
      <Path d="M88 91.5l4 3-1.5 4.5h-5l-1.5-4.5z" fill={navy} />
      <Path
        d="M88 87v4.5M92 94.5l4.5-1M90.5 99l2.5 4M85.5 99l-2.5 4M84 94.5l-4.5-1"
        stroke={navy}
        strokeWidth={1.2}
      />
      <Path
        d="M100 88h4M101 96h3M100 104h4"
        stroke={cream}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </G>
  );
}

/** One sticker card: white frame, artwork panel clipped to its corners, number strip. */
function Card({
  id,
  x,
  y,
  rotation,
  panel,
  number,
  children,
}: {
  id: string;
  x: number;
  y: number;
  rotation: number;
  panel: string;
  number: string;
  children?: React.ReactNode;
}) {
  return (
    <G rotation={rotation} origin={`${x + 60},${y + 80}`}>
      <Defs>
        <ClipPath id={id}>
          <Rect x={x + 8} y={y + 8} width={104} height={118} rx={8} />
        </ClipPath>
      </Defs>
      <Rect
        x={x + 6}
        y={y + 9}
        width={120}
        height={160}
        rx={14}
        fill="#060d22"
        opacity={0.45}
      />
      <Rect x={x} y={y} width={120} height={160} rx={14} fill={cream} />
      <Rect x={x + 8} y={y + 8} width={104} height={118} rx={8} fill={panel} />
      <G clipPath={`url(#${id})`}>
        <G x={x + 8} y={y + 8}>
          {children}
        </G>
      </G>
      <Letter
        x={x + 60}
        y={y + 149}
        textAnchor="middle"
        fill={navy}
        fontSize={17}
        fontWeight="800"
        fontFamily="Arial"
      >
        {number}
      </Letter>
      <Path
        d={`M${x + 14} ${y + 144}h20m52 0h20`}
        stroke={theme.line}
        strokeWidth={4}
        strokeLinecap="round"
      />
    </G>
  );
}

/** Small loose sticker with a coloured face. */
function Mini({
  x,
  y,
  rotation,
  face,
  children,
}: {
  x: number;
  y: number;
  rotation: number;
  face: string;
  children?: React.ReactNode;
}) {
  return (
    <G rotation={rotation} origin={`${x + 14},${y + 17}`}>
      <Rect
        x={x + 2}
        y={y + 3}
        width={28}
        height={34}
        rx={5}
        fill="#060d22"
        opacity={0.35}
      />
      <Rect x={x} y={y} width={28} height={34} rx={5} fill={cream} />
      <Rect x={x + 3} y={y + 3} width={22} height={22} rx={3} fill={face} />
      {children}
      <Path
        d={`M${x + 6} ${y + 30}h16`}
        stroke={theme.line}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </G>
  );
}

/** Torn-open foil pack with a burst label. Local box 100 × 160 at (x, y). */
function Pack({ x, y }: { x: number; y: number }) {
  const zig = (top: number, dir: 1 | -1) => {
    let d = "";
    for (let i = 0; i <= 10; i++)
      d += `${i ? "L" : "M"}${x + i * 10} ${top + (i % 2 ? 6 * dir : 0)}`;
    return d;
  };
  return (
    <G rotation={-6} origin={`${x + 50},${y + 80}`}>
      <Defs>
        <LinearGradient id="foil" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ff6b4a" />
          <Stop offset="0.45" stopColor="#ffb14a" />
          <Stop offset="0.55" stopColor="#ffd36b" />
          <Stop offset="1" stopColor="#e8452c" />
        </LinearGradient>
      </Defs>
      <Rect
        x={x + 6}
        y={y + 12}
        width={100}
        height={150}
        rx={4}
        fill="#060d22"
        opacity={0.4}
      />
      {/* Body: torn top edge, crimped bottom. */}
      <Path
        d={`M${x} ${y + 14}l12 -6 9 7 11-8 8 6 12-7 10 8 13-6 11 7 14-5v146H${x}z`}
        fill="url(#foil)"
      />
      <Path
        d={`${zig(y + 150, 1)}L${x + 100} ${y + 160}H${x}z`}
        fill="#c7361f"
      />
      <Path d={`M${x} ${y + 150}h100`} stroke="#ffd36b" strokeWidth={2} />
      {/* Foil shine. */}
      <Path
        d={`M${x + 14} ${y + 150}l50-136h12l-50 136z`}
        fill={cream}
        opacity={0.28}
      />
      <Path
        d={`M${x + 34} ${y + 150}l50-136h5l-50 136z`}
        fill={cream}
        opacity={0.2}
      />
      {/* Burst label. */}
      <Path
        d={`M${x + 50} ${y + 46}l7 11 13-3-3 13 11 7-11 7 3 13-13-3-7 11-7-11-13 3 3-13-11-7 11-7-3-13 13 3z`}
        fill={theme.sun}
        stroke={navy}
        strokeWidth={2}
      />
      <Letter
        x={x + 50}
        y={y + 81}
        textAnchor="middle"
        fill={navy}
        fontSize={13}
        fontWeight="900"
        fontFamily="Arial"
      >
        +5
      </Letter>
      <Rect x={x + 14} y={y + 118} width={72} height={18} rx={9} fill={navy} />
      <Letter
        x={x + 50}
        y={y + 131}
        textAnchor="middle"
        fill={cream}
        fontSize={10}
        fontWeight="800"
        fontFamily="Arial"
        letterSpacing={1.5}
      >
        STICKERS
      </Letter>
      {/* Inside of the opening. */}
      <Path
        d={`M${x} ${y + 14}l12 -6 9 7 11-8 8 6 12-7 10 8 13-6 11 7 14-5v6l-14 4-11-6-13 5-10-7-12 6-8-5-11 7-9-6-12 6z`}
        fill="#8a2410"
        opacity={0.55}
      />
    </G>
  );
}

/**
 * Original illustration for the welcome page: a torn sticker pack with
 * stickers spilling out, two cartoon player cards changing hands, swap
 * arrows and loose stickers. Generic characters only, no third-party marks.
 */
export function TradeScene({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.8} viewBox="0 0 420 336">
      <Circle cx={210} cy={176} r={150} fill="#1a2a5c" />
      <Circle
        cx={210}
        cy={176}
        r={126}
        fill="none"
        stroke="#2c3d78"
        strokeWidth={2}
        strokeDasharray="4 10"
      />
      {/* Swap arrows. */}
      <G
        stroke={theme.sun}
        strokeWidth={6}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M112 64q98-62 196 0" />
        <Path d="M293 46l15 18-23 3" />
        <Path d="M308 302q-98 50-196 0" />
        <Path d="M127 318l-15-16 22-5" />
      </G>
      <Pack x={160} y={112} />
      {/* Stickers bursting out of the pack. */}
      <Mini x={170} y={78} rotation={-24} face={album.lime}>
        <Path
          d="M184 87l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z"
          fill={navy}
        />
      </Mini>
      <Mini x={198} y={64} rotation={8} face={theme.sun}>
        <Circle
          cx={212}
          cy={78}
          r={7}
          fill="#ff7a2f"
          stroke={navy}
          strokeWidth={1.4}
        />
        <Path d="M205 78h14M212 71v14" stroke={navy} strokeWidth={1.1} />
      </Mini>
      <Mini x={226} y={82} rotation={26} face="#ff8f75">
        <Path
          d="M234 89h4q2 3 4 0h4l4 4-3 3-1-1v10h-12v-10l-1 1-3-3z"
          fill={cream}
          stroke={navy}
          strokeWidth={1.2}
        />
      </Mini>
      <Card
        id="hoopCard"
        x={36}
        y={108}
        rotation={-14}
        panel={theme.coral}
        number="07"
      >
        <Hooper />
      </Card>
      <Card
        id="strikerCard"
        x={264}
        y={104}
        rotation={12}
        panel={album.lime}
        number="A1"
      >
        <Striker />
      </Card>
      {/* Loose stickers and sparkles. */}
      <G rotation={-14} origin="46,70">
        <Circle cx={46} cy={70} r={22} fill={cream} />
        <Circle cx={46} cy={70} r={16.5} fill={theme.coral} />
        <Letter
          x={46}
          y={76}
          textAnchor="middle"
          fill={cream}
          fontSize={16}
          fontWeight="900"
          fontFamily="Arial"
        >
          +1
        </Letter>
      </G>
      <G rotation={12} origin="384,282">
        <Path d="M384 260l19 11v22l-19 11-19-11v-22z" fill={cream} />
        <Path d="M384 266l14 8v16l-14 8-14-8v-16z" fill={album.lime} />
        <Path
          d="M377 282l5 5 9-11"
          stroke={navy}
          strokeWidth={3.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
      <Path d={sparkle(372, 74, 13)} fill={theme.sun} />
      <Path d={sparkle(34, 262, 10)} fill={cream} />
      <Path d={sparkle(150, 96, 7)} fill={cream} opacity={0.9} />
      <Path d={sparkle(276, 92, 8)} fill={theme.sun} />
      <Circle cx={398} cy={164} r={5} fill={theme.coral} />
      <Circle cx={22} cy={176} r={4} fill={album.lime} />
    </Svg>
  );
}
