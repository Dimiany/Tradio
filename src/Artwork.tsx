import Svg, { Path, Circle, G, Rect } from "react-native-svg";

export function Artwork({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.8} viewBox="0 0 300 240">
      <G rotation={-13} origin="140,120">
        <Rect
          x="56"
          y="33"
          width="147"
          height="180"
          rx="14"
          fill="#bafa89"
          stroke="white"
          strokeWidth="7"
        />
        <Path
          d="M75 48h110v149H75zM75 125h110 M97 49v37h65V49 M97 197v-37h65v37"
          stroke="#1b433e"
          fill="none"
          strokeWidth="3"
        />
        <Circle
          cx="130"
          cy="125"
          r="20"
          stroke="#1b433e"
          strokeWidth="3"
          fill="none"
        />
      </G>
      <G rotation={13} origin="176,122">
        <Rect
          x="110"
          y="24"
          width="145"
          height="185"
          rx="13"
          fill="#10257e"
          opacity={0.35}
        />
        <Rect
          x="106"
          y="17"
          width="145"
          height="185"
          rx="13"
          fill="#ffbbda"
          stroke="white"
          strokeWidth="8"
        />
        <Path d="M111 160l136-119v56l-115 100h-21z" fill="#ff9bc7" />
        <G
          stroke="#222443"
          strokeWidth="4"
          fill="none"
          rotation={-35}
          origin="178,108"
        >
          <Circle cx="178" cy="108" r="54" fill="#ff722d" />
          <Path d="M124 108h108M178 54v108M146 65q41 43 0 86M210 65q-41 43 0 86" />
        </G>
        <Path d="M126 182h46m4 0h8m26 0h20" stroke="#222443" strokeWidth="5" />
      </G>
      <Path
        d="M47 24l5 18 18 5-18 5-5 18-5-18-18-5 18-5zM265 151l6 22 22 6-22 6-6 22-6-22-22-6 22-6z"
        fill="#fff689"
      />
    </Svg>
  );
}
