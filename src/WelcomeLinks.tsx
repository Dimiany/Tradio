import { Text, View } from "react-native";
import { albumTitle, homeAlbums } from "./catalogue";
import type { Language } from "./copy";
import { guideLinks, publicLinksCopy, publicPath } from "./publicLinks";
import { radius, styles as s } from "./styles";
import { cream, fill, glass, heading2, native } from "./WelcomeStyles";

/**
 * Real links to the static album, guide and about pages. Without them the
 * rendered home page leads nowhere for visitors or search engines.
 */
export function PublicLinks({ lang, wide }: { lang: Language; wide: boolean }) {
  // The static pages exist only on the website.
  if (native) return null;
  const t = publicLinksCopy[lang];
  const links = [
    ...homeAlbums
      .filter((a) => a.status === "live")
      .map((a) => [
        `albums/${a.id}/`,
        fill(t.list, { title: albumTitle(a, lang) }),
      ]),
    ...guideLinks.map((g) => [`guides/${g.slug}/`, g[lang]]),
    ["about/", t.about],
  ] as [string, string][];
  return (
    <View
      style={{ width: "100%", maxWidth: 820, alignSelf: "center", gap: 14 }}
    >
      <Text
        accessibilityRole="header"
        {...heading2}
        style={[
          s.section,
          { color: cream },
          wide && { fontSize: 30, fontWeight: "800", textAlign: "center" },
        ]}
      >
        {t.title}
      </Text>
      <View
        style={[
          glass,
          {
            borderRadius: radius.sheet,
            paddingHorizontal: wide ? 26 : 16,
            paddingVertical: 8,
          },
        ]}
      >
        {links.map(([path, label]) => (
          <Text
            key={path}
            // React Native Web renders a Text with href as <a href>.
            {...({ href: publicPath(lang, path) } as object)}
            style={{
              color: cream,
              fontSize: wide ? 16 : 15,
              fontWeight: "700",
              lineHeight: 22,
              paddingVertical: 11,
              textDecorationLine: "underline",
            }}
          >
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}
