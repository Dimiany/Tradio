import { View } from "react-native";
import type { Strings, Language } from "./copy";
import { PackScene } from "./PackScene";
import { hidden } from "./WelcomeStyles";
import { Float } from "./WelcomeMotion";
import { AlbumCarousel } from "./WelcomeAlbums";
import { RotatingToast, Popups } from "./WelcomeToasts";

/** Pack, stickers, the album carousel and a notification. The artwork is decorative. */
export function Scene({
  t,
  lang,
  width,
  still,
  compact,
}: {
  t: Strings;
  lang: Language;
  width: number;
  still: boolean;
  compact: boolean;
}) {
  if (compact)
    return (
      <View style={{ width, alignItems: "center", gap: 4 }}>
        <View {...hidden}>
          <Float still={still} drift={5}>
            <PackScene width={Math.min(width, 274)} />
          </Float>
        </View>
        {/* Clear of the bobbing pack on phones such as the iPhone 16 Pro. */}
        <Float still={still} delay={300} drift={0} style={{ marginTop: 16 }}>
          <View>
            <AlbumCarousel
              t={t}
              lang={lang}
              width={Math.min(width, 380)}
              still={still}
            />
          </View>
        </Float>
        <View style={{ marginTop: 12, width: "100%" }}>
          <RotatingToast t={t} still={still} />
        </View>
      </View>
    );
  const card = Math.min(360, width * 0.56);
  return (
    <View style={{ width, height: Math.max(card * 0.84 + 150, card + 90) }}>
      <View {...hidden} style={{ position: "absolute", right: 0, top: -10 }}>
        <Float still={still} delay={250} drift={7}>
          <PackScene width={Math.min(330, width - card + 90)} />
        </Float>
      </View>
      <View
        style={{
          position: "absolute",
          left: card + 14,
          top: card * 0.84,
          width: 310,
        }}
      >
        <Popups t={t} still={still} />
      </View>
      <Float
        still={still}
        drift={0}
        style={{ position: "absolute", left: 0, top: 30 }}
      >
        <AlbumCarousel t={t} lang={lang} width={card} still={still} />
      </Float>
    </View>
  );
}
