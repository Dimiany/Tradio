import { Text, View } from "react-native";
import type { Album } from "./catalogue";
import { album as palette, theme } from "./styles";

/**
 * A plain card standing for an album: its season on a sport colour. No
 * illustration and no publisher or league marks.
 */
export function AlbumMark({
  album,
  width,
  tilt = 0,
}: {
  album: Album;
  width: number;
  tilt?: number;
}) {
  const football = album.sport === "football";
  // "2025-26" reads better on two lines in a narrow card.
  const [first, second] = album.season.split(/[-/]/);
  return (
    <View
      accessible={false}
      style={{
        width,
        height: width * 1.3,
        borderRadius: width * 0.12,
        backgroundColor: football ? palette.lime : palette.magenta,
        borderWidth: Math.max(2, width * 0.03),
        borderColor: "white",
        padding: width * 0.1,
        justifyContent: "flex-end",
        transform: [{ rotate: `${tilt}deg` }],
        shadowColor: palette.pageEdge,
        shadowOpacity: 0.35,
        shadowRadius: width * 0.08,
        shadowOffset: { width: 0, height: width * 0.04 },
        elevation: 3,
      }}
    >
      <Text
        style={{
          color: theme.brandDark,
          fontWeight: "800",
          fontSize: width * 0.26,
          lineHeight: width * 0.28,
          letterSpacing: -width * 0.01,
        }}
      >
        {first}
        {second ? "\n–" + second : ""}
      </Text>
    </View>
  );
}
