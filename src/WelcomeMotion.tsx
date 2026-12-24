import { useState, useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  type StyleProp,
  type ViewStyle,
  Animated,
  Easing,
  View,
  StyleSheet,
} from "react-native";
import { native, hidden } from "./WelcomeStyles";

/** True when the person asked the system for less motion. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (on) => live && setReduced(on),
    );
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** Slides in after `delay`, then bobs gently. Static with reduced motion. */
export function Float({
  delay = 0,
  drift = 6,
  still,
  style,
  children,
}: {
  delay?: number;
  drift?: number;
  still: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(still ? 1 : 0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      enter.setValue(1);
      return;
    }
    // On the web the bob runs as a CSS animation below: driving it from
    // JavaScript rewrote the style every frame, and the frosted panels next to
    // it flickered in Edge while the pointer moved over the page.
    const wave = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: native,
        }),
      ]),
    );
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(enter, {
        toValue: 1,
        friction: 7,
        tension: 50,
        useNativeDriver: native,
      }),
    ]);
    run.start(() => {
      if (native) wave.start();
    });
    return () => {
      run.stop();
      wave.stop();
    };
  }, [still, delay, enter, bob]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: enter,
          transform: [
            {
              translateY: Animated.add(
                enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }),
                bob.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -drift],
                }),
              ),
            },
          ],
        },
      ]}
    >
      {native || still || !drift ? (
        children
      ) : (
        <View style={bobStyle(drift, delay)}>{children}</View>
      )}
    </Animated.View>
  );
}

/**
 * Web-only gentle float, run by the browser's compositor. Keyframes only work
 * through StyleSheet.create in react-native-web, so one sheet per drift.
 */
const bobSheets = new Map<number, ViewStyle>();

function bobStyle(drift: number, delay: number) {
  let base = bobSheets.get(drift);
  if (!base) {
    base = StyleSheet.create({
      bob: {
        animationKeyframes: [
          {
            "0%": { transform: "translateY(0px)" },
            "100%": { transform: `translateY(${-drift}px)` },
          },
        ],
        animationDuration: "2600ms",
        animationTimingFunction: "ease-in-out",
        animationIterationCount: "infinite",
        animationDirection: "alternate",
        animationFillMode: "both",
      } as unknown as ViewStyle,
    }).bob;
    bobSheets.set(drift, base);
  }
  return [base, { animationDelay: `${delay + 600}ms` } as unknown as ViewStyle];
}

/** Overlap full-width siblings in one flex row. All contribute to its
 * height, even when a longer translation or larger text wraps. */
export function SlideStack({
  active,
  children,
}: {
  active: number;
  children: React.ReactElement[];
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      {children.map((child, i) => (
        <View
          key={child.key ?? i}
          {...(i !== active ? hidden : {})}
          pointerEvents={i === active ? "auto" : "none"}
          style={{
            width: "100%",
            flexShrink: 0,
            marginLeft: i === 0 ? 0 : "-100%",
            opacity: i === active ? 1 : 0,
          }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

/** True once the element has scrolled into view (always on native or still). */
export function useInView(still: boolean) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [seen, setSeen] = useState(native || still);
  useEffect(() => {
    if (seen) return;
    const node = ref.current as unknown as Element | null;
    if (!node || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          watch.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

/** Rises and fades in once `show` turns true. */
export function Reveal({
  show,
  delay,
  still,
  children,
}: {
  show: boolean;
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
    if (!show) return;
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.timing(enter, {
        toValue: 1,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: native,
      }),
    ]);
    run.start();
    return () => run.stop();
  }, [show, still, delay, enter]);
  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          {
            translateY: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [36, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
