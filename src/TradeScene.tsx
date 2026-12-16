import Svg, { Circle, G, Path, Rect, Text as Letter } from "react-native-svg";
import { album, theme } from "./styles";

const navy = theme.brandDark;
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}l${r * 0.25} ${r * 0.75} ${r * 0.75} ${r * 0.25}-${r * 0.75} ${r * 0.25}-${r * 0.25} ${r * 0.75}-${r * 0.25}-${r * 0.75}-${r * 0.75}-${r * 0.25} ${r * 0.75}-${r * 0.25}z`;

/** One sticker card: white frame, coloured artwork panel, number strip. */
function Card({
  x,
  y,
  rotation,
  panel,
  number,
  children,
}: {
  x: number;
  y: number;
  rotation: number;
  panel: string;
  number: string;
  children?: React.ReactNode;
}) {
  return (
    <G rotation={rotation} origin={`${x + 60},${y + 80}`}>
      <Rect
        x={x + 6}
        y={y + 9}
        width={120}
        height={160}
        rx={14}
        fill="#060d22"
        opacity={0.45}
      />
      <Rect x={x} y={y} width={120} height={160} rx={14} fill="#fffdf8" />
      <Rect x={x + 8} y={y + 8} width={104} height={118} rx={8} fill={panel} />
      {children}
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

/**
 * Original illustration for the welcome page: two collectors' cards changing
 * hands, with swap arrows and loose stickers. No third-party marks.
 */
export function TradeScene({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.8} viewBox="0 0 420 336">
      <Circle cx={210} cy={170} r={148} fill="#1a2a5c" />
      <Circle
        cx={210}
        cy={170}
        r={124}
        fill="none"
        stroke="#2c3d78"
        strokeWidth={2}
        strokeDasharray="4 10"
      />
      {/* Spare cards fanned behind each player. */}
      <G rotation={-26} origin="130,175">
        <Rect
          x={70}
          y={95}
          width={120}
          height={160}
          rx={14}
          fill={album.lime}
        />
      </G>
      <G rotation={24} origin="290,170">
        <Rect
          x={230}
          y={90}
          width={120}
          height={160}
          rx={14}
          fill={theme.sun}
        />
      </G>
      <Card x={70} y={95} rotation={-12} panel={theme.coral} number="07">
        <Path d="M78 196 182 120v26L98 221H86q-8 0-8-8z" fill="#ff8f75" />
        <Circle cx={130} cy={158} r={31} fill={theme.sun} />
        <Circle
          cx={130}
          cy={158}
          r={31}
          fill="none"
          stroke={navy}
          strokeWidth={3}
        />
        <Path
          d="M130 139L134.7 151.5L148.1 152.1L137.6 160.5L141.2 173.4L130 166L118.8 173.4L122.4 160.5L111.9 152.1L125.3 151.5Z"
          fill={navy}
        />
      </Card>
      <Card x={230} y={90} rotation={10} panel={album.lime} number="A1">
        <Path
          d="M238 150 342 98h-30l-74 37zM238 216l104-60v26l-60 34z"
          fill="#a6efd7"
        />
        <Path d="M290 124l26 9v20q0 23-26 34q-26-11-26-34v-20z" fill={navy} />
        <Path
          d="M290 136l15 5v12q0 14-15 21q-15-7-15-21v-12z"
          fill="none"
          stroke={theme.sun}
          strokeWidth={3}
        />
      </Card>
      {/* Swap arrows. */}
      <G
        stroke={theme.sun}
        strokeWidth={6}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M150 62q60-46 122 0" />
        <Path d="M258 46l15 17-22 4" />
        <Path d="M270 290q-60 46-122 0" />
        <Path d="M162 306l-15-17 22-4" />
      </G>
      {/* Loose stickers and sparkles. */}
      <G rotation={-14} origin="58,78">
        <Circle cx={58} cy={78} r={24} fill="#fffdf8" />
        <Circle cx={58} cy={78} r={18} fill={theme.coral} />
        <Letter
          x={58}
          y={84}
          textAnchor="middle"
          fill="#fffdf8"
          fontSize={17}
          fontWeight="900"
          fontFamily="Arial"
        >
          +1
        </Letter>
      </G>
      <G rotation={12} origin="370,268">
        <Path d="M370 244l21 12v24l-21 12-21-12v-24z" fill="#fffdf8" />
        <Path d="M370 251l15 8.5v17l-15 8.5-15-8.5v-17z" fill={album.lime} />
        <Path
          d="M362 268l6 6 10-12"
          stroke={navy}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
      <Path d={sparkle(372, 66, 14)} fill={theme.sun} />
      <Path d={sparkle(44, 250, 11)} fill="#fffdf8" />
      <Path d={sparkle(214, 170, 9)} fill="#fffdf8" opacity={0.9} />
      <Circle cx={392} cy={150} r={5} fill={theme.coral} />
      <Circle cx={30} cy={170} r={4} fill={album.lime} />
    </Svg>
  );
}
