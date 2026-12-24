import { useRef, useState, useEffect } from "react";
import { View, Pressable, Text } from "react-native";
import Svg, { Path } from "react-native-svg";
import { styles as s } from "./styles";
import type { Language } from "./copy";
import { renderGoogleButton } from "./googleIdentity";

/**
 * Google's own button, drawn by Google Identity Services in a frame. If the
 * script is blocked (extension, network) the redirect button stands in.
 */
export function GoogleIdentity({
  clientId,
  lang,
  disabled,
  signIn,
  unavailable,
}: {
  clientId: string;
  lang: Language;
  disabled: boolean;
  signIn: (token: string, rawNonce: string) => void;
  unavailable: React.ReactNode;
}) {
  const host = useRef<unknown>(null);
  const [blocked, setBlocked] = useState(false);
  const latest = useRef(signIn);
  latest.current = signIn;
  useEffect(() => {
    // On the web a View renders as a div.
    const parent = host.current as HTMLElement | null;
    if (!parent) return;
    let stop: (() => void) | undefined;
    let live = true;
    renderGoogleButton(parent, clientId, lang, (token, rawNonce) => {
      if (live) latest.current(token, rawNonce);
    }).then(
      (cleanup) => (live ? (stop = cleanup) : cleanup?.()),
      () => live && setBlocked(true),
    );
    return () => {
      live = false;
      stop?.();
    };
  }, [clientId, lang]);
  if (blocked) return <>{unavailable}</>;
  return (
    <View
      ref={host as React.Ref<never>}
      pointerEvents={disabled ? "none" : "auto"}
      style={{
        minHeight: 44,
        alignItems: "center",
        opacity: disabled ? 0.55 : 1,
      }}
    />
  );
}

/** White button with the Google mark, as Google's sign-in guidelines ask. */
export function GoogleButton({
  label,
  disabled,
  action,
}: {
  label: string;
  disabled: boolean;
  action: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        minHeight: 52,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#8e918f",
        backgroundColor: "#131314",
        paddingHorizontal: 16,
        opacity: pressed || disabled ? 0.55 : 1,
      })}
    >
      <Svg
        width={20}
        height={20}
        viewBox="0 0 48 48"
        accessibilityElementsHidden
      >
        <Path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <Path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <Path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <Path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </Svg>
      <Text style={[s.strong, { color: "#e3e3e3", fontSize: 16 }]}>
        {label}
      </Text>
    </Pressable>
  );
}
