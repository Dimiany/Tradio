import { useRef, useEffect, useState } from "react";
import { View, Text, Animated } from "react-native";
import type { Strings } from "./copy";
import { radius, theme, album } from "./styles";
import { type Glyph, Icon } from "./ui";
import { glass, cream, native, hidden } from "./WelcomeStyles";
import { SlideStack } from "./WelcomeMotion";

/** A notification card used as decoration in the illustration. */
function Toast({
  initials,
  tint,
  icon,
  text,
  time,
}: {
  initials?: string;
  tint: string;
  icon?: Glyph;
  text: string;
  time: string;
}) {
  return (
    <View
      style={[
        glass,
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
          borderRadius: radius.card,
          paddingVertical: 11,
          paddingLeft: 11,
          paddingRight: 15,
          maxWidth: 300,
        },
      ]}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 8,
          backgroundColor: tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon ? (
          <Icon name={icon} color={theme.onBrand} size={18} />
        ) : (
          <Text style={{ color: theme.onBrand, fontWeight: "800" }}>
            {initials}
          </Text>
        )}
      </View>
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text
          style={{
            color: cream,
            fontWeight: "650" as "600",
            fontSize: 13.5,
            lineHeight: 18,
          }}
        >
          {text}
        </Text>
        <Text style={{ color: theme.faint, fontSize: 11.5 }}>{time}</Text>
      </View>
    </View>
  );
}

/** Slides in from the right like a phone notification, then stays. */
function Popup({
  delay,
  still,
  children,
}: {
  delay: number;
  still: boolean;
  children: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      enter.setValue(1);
      return;
    }
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(enter, {
        toValue: 1,
        friction: 8,
        tension: 70,
        useNativeDriver: native,
      }),
    ]);
    run.start();
    return () => run.stop();
  }, [still, delay, enter]);
  return (
    <Animated.View
      style={{
        opacity: enter.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, 1, 1],
          extrapolate: "clamp",
        }),
        transform: [
          {
            translateX: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [56, 0],
            }),
          },
          {
            scale: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [0.9, 1],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Two demo notifications that arrive one after the other. */
export function Popups({ t, still }: { t: Strings; still: boolean }) {
  return (
    <View {...hidden} style={{ gap: 10, alignItems: "flex-start" }}>
      <Popup delay={900} still={still}>
        <Toast
          initials={t.toastOfferInitial}
          tint={cream}
          text={t.toastOffer}
          time={t.toastNow}
        />
      </Popup>
      <Popup delay={2100} still={still}>
        <Toast
          initials={t.toastMatchInitial}
          tint={album.lime}
          text={t.toastMatch}
          time={t.toastAgo}
        />
      </Popup>
    </View>
  );
}

/**
 * Phones: one demo notification at a time, swapping every few seconds, so the
 * two cards do not stack under the album. The first one stays with reduced motion.
 */
export function RotatingToast({ t, still }: { t: Strings; still: boolean }) {
  const [index, setIndex] = useState(0);
  const fade = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      fade.setValue(1);
      setIndex(0);
      return;
    }
    let live = true;
    let next = 0;
    const cycle = () =>
      Animated.sequence([
        Animated.timing(fade, {
          toValue: 1,
          duration: 350,
          useNativeDriver: native,
        }),
        Animated.delay(3200),
        Animated.timing(fade, {
          toValue: 0,
          duration: 300,
          useNativeDriver: native,
        }),
      ]).start(({ finished }) => {
        if (!live || !finished) return;
        next = (next + 1) % 2;
        setIndex(next);
        cycle();
      });
    const timer = setTimeout(cycle, 900);
    return () => {
      live = false;
      clearTimeout(timer);
      fade.stopAnimation();
    };
  }, [still, fade]);
  return (
    <View
      {...hidden}
      style={{ alignItems: "center", justifyContent: "center", minHeight: 68 }}
    >
      <Animated.View
        style={{
          width: "100%",
          maxWidth: 300,
          opacity: fade,
          transform: [
            {
              translateY: fade.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        }}
      >
        <SlideStack active={index}>
          <Toast
            initials={t.toastOfferInitial}
            tint={cream}
            text={t.toastOffer}
            time={t.toastNow}
          />
          <Toast
            initials={t.toastMatchInitial}
            tint={album.lime}
            text={t.toastMatch}
            time={t.toastAgo}
          />
        </SlideStack>
      </Animated.View>
    </View>
  );
}
