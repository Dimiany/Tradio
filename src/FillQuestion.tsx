import { Modal, Text, View } from "react-native";
import type { Language } from "./copy";
import type { FirstAnswer } from "./domain";
import { simpleCopy } from "./simpleCopy";
import { styles as s, theme } from "./styles";
import { Button } from "./ui";

/**
 * Shown at the first entry in an album, whether it starts from the album or
 * from the duplicates list. Nothing is saved until the collector answers.
 */
export function FillQuestion({
  lang,
  visible,
  answer,
  cancel,
}: {
  lang: Language;
  visible: boolean;
  answer: (answer: FirstAnswer) => void;
  cancel: () => void;
}) {
  const c = simpleCopy[lang];
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={cancel}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(3,8,18,0.7)",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <View
          accessibilityViewIsModal
          style={[
            s.card,
            {
              maxWidth: 420,
              width: "100%",
              alignSelf: "center",
              gap: 14,
              padding: 20,
              backgroundColor: theme.solid,
            },
          ]}
        >
          <Text style={s.muted}>{c.askFirst}</Text>
          <Text accessibilityRole="header" style={s.section}>
            {c.askTitle}
          </Text>
          <Text style={[s.text, { fontSize: 16 }]}>{c.askText}</Text>
          <Button active wide label={c.askRest} action={() => answer("rest")} />
          <Button label={c.askOnly} action={() => answer("only")} />
          <Text style={s.muted}>{c.askLater}</Text>
          <Button link label={c.cancel} action={cancel} />
        </View>
      </View>
    </Modal>
  );
}
