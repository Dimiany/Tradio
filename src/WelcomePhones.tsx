import {
  type ImageSourcePropType,
  View,
  Image,
  Text,
  ScrollView,
} from "react-native";
import type { Language, Strings } from "./copy";
import { welcome, styles as s } from "./styles";
import { welcomeBg, cream, heading2 } from "./WelcomeStyles";
import { useInView, Reveal } from "./WelcomeMotion";

/** App screenshots taken from a guest build with synthetic stock. */
const screens: Record<
  "home" | "album" | "pack",
  Record<Language, ImageSourcePropType>
> = {
  home: {
    en: require("../assets/screens/app-home-en.webp"),
    el: require("../assets/screens/app-home-el.webp"),
  },
  album: {
    en: require("../assets/screens/app-album-en.webp"),
    el: require("../assets/screens/app-album-el.webp"),
  },
  pack: {
    en: require("../assets/screens/app-pack-en.webp"),
    el: require("../assets/screens/app-pack-el.webp"),
  },
};

/** Screenshot size in CSS pixels (390 wide, cropped below the guest header). */
const shotRatio = 785 / 390;

/** A generic phone: dark bezel, rounded screen and a small camera pill. */
function Phone({
  source,
  width,
  label,
}: {
  source: ImageSourcePropType;
  width: number;
  label: string;
}) {
  const bezel = Math.round(width * 0.035);
  const radius = Math.round(width * 0.16);
  const screen = width - bezel * 2;
  const bar = Math.round(width * 0.1);
  return (
    <View
      style={{
        width,
        padding: bezel,
        borderRadius: radius,
        backgroundColor: welcome.device,
        borderWidth: 1,
        borderColor: welcome.deviceEdge,
        shadowColor: "#000",
        shadowOpacity: 0.45,
        shadowRadius: 36,
        shadowOffset: { width: 0, height: 22 },
        elevation: 10,
      }}
    >
      <View
        style={{
          width: screen,
          borderRadius: radius - bezel,
          overflow: "hidden",
          backgroundColor: welcomeBg,
          paddingTop: bar,
        }}
      >
        <Image
          source={source}
          accessibilityRole="image"
          accessibilityLabel={label}
          resizeMode="cover"
          style={{ width: screen, height: Math.round(screen * shotRatio) }}
        />
      </View>
      <View
        style={{
          position: "absolute",
          top: bezel + bar * 0.28,
          left: (width - width * 0.28) / 2,
          width: width * 0.28,
          height: bar * 0.5,
          borderRadius: 999,
          backgroundColor: welcome.device,
        }}
      />
    </View>
  );
}

/** Three app screens in phone frames, revealed as the visitor scrolls. */
export function Phones({
  t,
  lang,
  width,
  row,
  still,
}: {
  t: Strings;
  lang: Language;
  width: number;
  row: boolean;
  still: boolean;
}) {
  const [ref, seen] = useInView(still);
  const items: [keyof typeof screens, string, string][] = [
    ["home", t.phoneHomeTitle, t.phoneHome],
    ["album", t.phoneAlbumTitle, t.phoneAlbum],
    ["pack", t.phonePackTitle, t.phonePack],
  ];
  const gap = row ? 40 : 18;
  const phone = row
    ? Math.min(260, (width - gap * 2) / 3)
    : Math.min(236, Math.round(width * 0.66));
  const cards = items.map(([key, title, text], i) => (
    <Reveal key={key} show={seen} delay={i * 160} still={still}>
      <View style={{ width: phone, gap: 14, alignItems: "center" }}>
        <Phone source={screens[key][lang]} width={phone} label={title} />
        <View style={{ gap: 4, paddingHorizontal: 4 }}>
          <Text
            style={{
              color: cream,
              fontSize: 16,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            {title}
          </Text>
          <Text
            style={[
              s.muted,
              { fontSize: 14, lineHeight: 20, textAlign: "center" },
            ]}
          >
            {text}
          </Text>
        </View>
      </View>
    </Reveal>
  ));
  return (
    <View
      ref={ref}
      accessibilityLabel={t.phonesLabel}
      style={{ gap: row ? 36 : 20 }}
    >
      <Text
        accessibilityRole="header"
        {...heading2}
        style={
          row
            ? {
                color: cream,
                fontSize: 34,
                fontWeight: "800",
                textAlign: "center",
              }
            : s.section
        }
      >
        {t.phonesTitle}
      </Text>
      {row ? (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap,
          }}
        >
          {cards}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={phone + gap}
          decelerationRate="fast"
          style={{ marginHorizontal: -20 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 30,
            gap,
          }}
        >
          {cards}
        </ScrollView>
      )}
    </View>
  );
}
