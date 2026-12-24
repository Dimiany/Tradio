import { useState, useEffect } from "react";
import { View, Text } from "react-native";
import { Button } from "./ui";
import { styles as s, theme } from "./styles";
import { type Language, copy } from "./copy";
import { accountCopy } from "./accountCopy";
import {
  type CloudProfile,
  type Area,
  saveAvatar,
  remoteProfile,
} from "./accounts";
import { readLocalInventory } from "./inventory";
import { type Library, summarize } from "./domain";
import { Avatar, AvatarPicker } from "./Avatar";
import { hasRefusedCharacter } from "./aliasRules";
import { AreaPicker } from "./AreaPicker";
import { useTask, Section, Field, Check } from "./AccountParts";

type ProfileProps = {
  owner: string;
  lang: Language;
  profile: CloudProfile;
  saved: (profile: CloudProfile) => void;
  importStock?: (stock: Library) => Promise<void>;
};

/** Username, avatar, area and the one-time guest collection copy. */
export function ProfilePanel({
  owner,
  lang,
  profile,
  saved,
  importStock,
}: ProfileProps) {
  const t = accountCopy[lang],
    labels = copy[lang];
  const [alias, setAlias] = useState(profile.alias ?? "");
  const [area, setArea] = useState<Area>(profile.area);
  const [consent, setConsent] = useState(!!profile.area);
  const [confirm, setConfirm] = useState(false);
  // A successful copy fills the account, so the parent stops passing importStock.
  // Keep the section until then so the confirmation stays visible.
  const [copied, setCopied] = useState(false);
  const [legacy, setLegacy] = useState<Library>();
  const { busy, run, setMessage, status, error, clearError } = useTask(lang);
  const avatar = useTask(lang);
  const copyTask = useTask(lang);
  useEffect(() => {
    readLocalInventory(owner)
      .then((book) => {
        if (Object.values(book).some((stock) => summarize(stock).owned))
          setLegacy(book);
      })
      .catch(() => {});
  }, [owner]);
  // Names saved before the rule (23 Dec 2026) stay until they are changed.
  const refused =
    hasRefusedCharacter(alias.trim()) && alias.trim() !== profile.alias;
  const valid = alias.trim().length >= 2 && !refused;
  return (
    <>
      <View style={[s.card, s.row, { flexWrap: "nowrap", gap: 16 }]}>
        <Avatar id={profile.avatar} name={profile.alias} size={72} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={s.section} numberOfLines={1}>
            {profile.alias}
          </Text>
          <View style={s.row}>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 12,
                backgroundColor: profile.emailVerified
                  ? theme.limeSoft
                  : theme.noticeBg,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: profile.emailVerified
                    ? theme.limeInk
                    : theme.noticeInk,
                }}
              >
                {profile.emailVerified ? "✓ " + t.verified : t.unverified}
              </Text>
            </View>
          </View>
        </View>
      </View>
      <Section title={t.avatar}>
        <AvatarPicker
          value={profile.avatar}
          disabled={avatar.busy}
          label={(i) => `${t.avatarN} ${i}`}
          choose={(id) =>
            avatar.run(async () => {
              await saveAvatar(owner, id);
              saved({ ...profile, avatar: id });
            })
          }
        />
        {avatar.status}
      </Section>
      <Section title={t.publicInfo}>
        <Field
          label={t.username}
          editable={!busy}
          maxLength={30}
          autoCapitalize="none"
          autoCorrect={false}
          value={alias}
          onChangeText={(v) => {
            setAlias(v);
            clearError();
            setMessage("");
          }}
        />
        {!valid && (
          <Text accessibilityRole="alert" style={s.error}>
            {refused ? t.nameCharacters : t.shortName}
          </Text>
        )}
        {error && status}
        <Text style={s.strong}>{t.area}</Text>
        <AreaPicker
          value={area}
          lang={lang}
          disabled={busy}
          onChange={(a) => {
            if (area !== a) setConsent(false);
            setArea(a);
            setMessage("");
          }}
        />
        <Text style={s.muted}>{t.areaHint}</Text>
        {!!area && (
          <Check
            label={t.consent}
            checked={consent}
            toggle={() => {
              setConsent(!consent);
              setMessage("");
            }}
          />
        )}
        {!error && status}
        <View style={s.row}>
          <Button
            active
            label={labels.apply}
            disabled={busy || !valid || (!!area && !consent)}
            action={() =>
              run(async () => {
                const next = await remoteProfile(owner, {
                  alias: alias.trim(),
                  language: lang,
                  area,
                });
                saved({ ...profile, ...next });
                setMessage(labels.updated);
              })
            }
          />
        </View>
      </Section>
      {(importStock || copied) && (
        <Section title={t.collection}>
          {importStock && legacy && (
            <>
              <Text style={s.muted}>{t.previous}</Text>
              <Button
                disabled={copyTask.busy}
                label={t.upload}
                action={() =>
                  copyTask.run(async () => {
                    await importStock(legacy);
                    setCopied(true);
                    copyTask.setMessage(t.uploaded);
                  })
                }
              />
            </>
          )}
          {importStock && (
            <>
              <Text style={s.muted}>{t.importInfo}</Text>
              <Button
                disabled={copyTask.busy}
                label={confirm ? t.confirm : t.import}
                action={() => {
                  if (!confirm) {
                    setConfirm(true);
                    return;
                  }
                  void copyTask.run(async () => {
                    const guest = await readLocalInventory();
                    if (
                      !Object.values(guest).some(
                        (stock) => summarize(stock).owned,
                      )
                    ) {
                      copyTask.setMessage(t.empty);
                      return;
                    }
                    await importStock(guest);
                    setCopied(true);
                    copyTask.setMessage(t.copied);
                  });
                }}
              />
            </>
          )}
          {copyTask.status}
        </Section>
      )}
    </>
  );
}
