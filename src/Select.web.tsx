import { useState } from "react";
import { View } from "react-native";
import type { SelectProps } from "./Select";
import { theme } from "./styles";
import { Icon } from "./ui";

/** A real <select>, so phones show their own picker and keyboards work. */
export function Select({
  label,
  value,
  options,
  onChange,
  disabled,
}: SelectProps) {
  const [focused, focus] = useState(false);
  return (
    <View style={{ justifyContent: "center" }}>
      <select
        aria-label={label}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        style={{
          appearance: "none",
          outline: focused ? `2px solid ${theme.ink}` : undefined,
          WebkitAppearance: "none",
          width: "100%",
          minHeight: 52,
          padding: "10px 44px 10px 14px",
          fontSize: 16,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          color: theme.ink,
          backgroundColor: theme.solid,
          border: `1px solid ${theme.brandLine}`,
          borderRadius: 12,
          cursor: disabled ? "default" : "pointer",
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <View pointerEvents="none" style={{ position: "absolute", right: 14 }}>
        <Icon name="down" color={theme.muted} size={18} />
      </View>
    </View>
  );
}
