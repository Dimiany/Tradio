import Svg, { G, Path, Rect, Circle, Text as Letter } from "react-native-svg";
export function Artwork({
  width,
  special = false,
}: {
  width: number;
  special?: boolean;
}) {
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
          d="M75 58h116v163H75zM75 140h116M104 58v45h59V58M104 221v-45h59v45"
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
        <Rect x="136" y="33" width="154" height="181" rx="7" fill="#ffc53d" />
        <Path
          d="M136 136 277 33h6q7 0 7 7v25L136 183zM136 198 290 80v38L165 214h-22q-7 0-7-7zM187 214l103-80v73q0 7-7 7z"
          fill="#ff8a5c"
        />
        {special ? (
          <Path
            d="M213 54l22 48 50 6-37 33 11 51-46-26-46 26 10-51-36-33 50-6z"
            fill="#fff8dc"
          />
        ) : (
          <G>
            <Path
              d="M195 52q18 33 36 0l19 8q-8 39 15 46l-6 87q-46 13-92 0l-6-87q23-7 15-46z"
              fill="#14224d"
              stroke="#0b1430"
              strokeWidth="4"
            />
            <Path
              d="M194 52q19 45 38 0m-55 8q10 40-16 46m89-46q-10 40 15 46M168 185q45 13 90 0"
              fill="none"
              stroke="white"
              strokeWidth="5"
            />
            <Letter
              x={213}
              y={156}
              textAnchor="middle"
              fill="#fff"
              fontSize={58}
              fontWeight="900"
              fontFamily="Arial"
            >
              26
            </Letter>
          </G>
        )}
        <Path
          d="M145 230h63m6 0h8m38 0h21"
          stroke="#14224d"
          strokeWidth={5}
          strokeLinecap="round"
        />
      </G>
      {!special && (
        <G
          stroke="#172047"
          strokeWidth="4"
          fill="none"
          rotation={-33}
          origin="107,211"
        >
          <Circle
            cx="107"
            cy="211"
            r="57"
            fill="#fb702d"
            stroke="#fff"
            strokeWidth="12"
          />
          <Circle cx="107" cy="211" r="56" fill="#ff813e" />
          <Path
            d="M53 224q54 56 108 0c-13 57-95 57-108 0"
            fill="#eb5426"
            stroke="none"
          />
          <Path d="M51 211h112M107 155v112M73 166q45 45 0 90M141 166q-45 45 0 90" />
        </G>
      )}
      <Path
        d="M44 97l6 19 19 6-19 6-6 19-6-19-19-6 19-6zM309 170l6 23 23 6-23 6-6 23-6-23-23-6 23-6zM103 8l4 14 14 4-14 4-4 14-4-14-14-4 14-4z"
        fill="#ffd76a"
      />
    </Svg>
  );
}
