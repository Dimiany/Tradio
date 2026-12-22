import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { paper, styles as s, theme } from "./styles";
import { Icon } from "./ui";

export type SelectProps = {
  label: string;
  value: string;
  /** `divider` draws a line after the option, to set a group apart. */
  options: { value: string; label: string; divider?: boolean }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Printed on a paper album sheet instead of the navy frame. */
  tone?: "paper";
};

/** Native fallback: a button that opens an inline list. The web build uses a real <select>. */
export function Select({
  label,
  value,
  options,
  onChange,
  disabled,
  tone,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={current?.label}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen(!open)}
        style={[
          s.field,
          s.between,
          { flexWrap: "nowrap" },
          tone === "paper" && {
            backgroundColor: paper.bright,
            borderColor: paper.dash,
          },
        ]}
      >
        <Text
          style={{
            color: tone === "paper" ? paper.ink : theme.ink,
            fontSize: 16,
            flexShrink: 1,
          }}
        >
          {current?.label}
        </Text>
        <Icon
          name="down"
          color={tone === "paper" ? paper.muted : theme.muted}
          size={18}
        />
      </Pressable>
      {open && (
        <View style={[s.card, { padding: 6, gap: 0 }]}>
          {options.map((o) => [
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: o.value === value }}
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
              style={({ pressed }) => [
                {
                  minHeight: 44,
                  justifyContent: "center",
                  paddingHorizontal: 12,
                },
                o.value === value && {
                  backgroundColor: theme.brandSoft,
                  borderRadius: 10,
                },
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text style={{ color: theme.ink, fontSize: 16 }}>{o.label}</Text>
            </Pressable>,
            o.divider && (
              <View
                key={o.value + "-divider"}
                style={{
                  height: 1,
                  marginVertical: 6,
                  backgroundColor: theme.line,
                }}
              />
            ),
          ])}
        </View>
      )}
    </View>
  );
}
