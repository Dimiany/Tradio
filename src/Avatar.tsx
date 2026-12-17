import { Pressable, Text, View } from "react-native";
import { theme } from "./styles";

/** Twelve preset avatars (a01–a12), matching the server check. Original emoji only. */
export const avatars = [
  ["a01", "🏀", "#4b1a86"],
  ["a02", "⭐", "#a3155c"],
  ["a03", "🔥", "#b4380f"],
  ["a04", "🦉", "#2f5d50"],
  ["a05", "🐬", "#1f5f99"],
  ["a06", "🦊", "#8a4b00"],
  ["a07", "🐼", "#3d3d4e"],
  ["a08", "🦁", "#7a5c00"],
  ["a09", "🐙", "#6d2a8f"],
  ["a10", "🚀", "#283a8f"],
  ["a11", "🎯", "#9a1b2f"],
  ["a12", "🎨", "#4f6a00"],
] as const;

export function Avatar({
  id,
  name,
  size = 40,
}: {
  id?: string | null;
  name?: string | null;
  size?: number;
}) {
  const preset = avatars.find(([key]) => key === id);
  const initial = (name ?? "").trim().charAt(0).toLocaleUpperCase() || "?";
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: preset ? preset[2] : theme.brandSoft,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "rgba(255,255,255,0.25)",
      }}
    >
      <Text
        style={{
          fontSize: size * (preset ? 0.5 : 0.42),
          fontWeight: "800",
          color: preset ? "white" : theme.brand,
        }}
      >
        {preset ? preset[1] : initial}
      </Text>
    </View>
  );
}

export function AvatarPicker({
  value,
  label,
  choose,
  disabled,
}: {
  value: string | null;
  label: (index: number) => string;
  choose: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {avatars.map(([id], i) => (
        <Pressable
          key={id}
          disabled={disabled}
          accessibilityRole="radio"
          aria-checked={value === id}
          accessibilityLabel={label(i + 1)}
          accessibilityState={{ checked: value === id, disabled }}
          onPress={() => choose(id)}
          style={({ pressed }) => ({
            padding: 3,
            borderRadius: 30,
            borderWidth: 3,
            borderColor: value === id ? theme.sun : "transparent",
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Avatar id={id} size={48} />
          {value === id && (
            <Text
              style={{
                position: "absolute",
                right: 0,
                bottom: 0,
                backgroundColor: theme.brandSoft,
                color: theme.ink,
                borderRadius: 10,
                width: 20,
                lineHeight: 20,
                textAlign: "center",
                fontSize: 14,
              }}
            >
              ✓
            </Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}
