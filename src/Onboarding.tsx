import { pushCopy } from "./pushCopy";
import { pushSupport, enablePush, leaveAccount } from "./push";
import { AlbumPicker } from "./Overview";
import { useInstallPrompt } from "./install";
import { useState } from "react";
import { View, Text } from "react-native";
import { Button, Icon } from "./ui";
import { styles as s, theme } from "./styles";
import { type Language, copy } from "./copy";
import { accountCopy } from "./accountCopy";
import {
  type Area,
  type CloudProfile,
  remoteProfile,
  acceptTerms,
} from "./accounts";
import { Avatar } from "./Avatar";
import { LegalDialog } from "./Legal";
import { hasRefusedCharacter } from "./aliasRules";
import { AreaPicker } from "./AreaPicker";
import { areaName } from "./areas";
import type { LegalDoc } from "./legalCopy";
import { useTask, Field, TermsCheck } from "./AccountParts";

// Owned by the account-keyed Dashboard so step and draft share one lifetime.
export type OnboardingDraft = {
  step: number;
  picked: string[];
  alias: string;
  area: Area;
  agreed: boolean;
  current: CloudProfile;
};

type Stage = "name" | "albums" | "area" | "notify" | "terms" | "joined";

/**
 * First sign-in wizard: username, albums, optional area, notifications (where
 * the browser supports them), terms when not yet accepted, then a welcome.
 */
export function Onboarding({
  owner,
  followed,
  draft,
  setDraft,
  saveAlbums,
  request,
  lang,
  profile,
  done,
}: {
  owner: string;
  followed: string[];
  draft?: OnboardingDraft;
  setDraft: (value: OnboardingDraft) => void;
  saveAlbums: (ids: string[]) => Promise<void>;
  request: (name: string) => void;
  lang: Language;
  profile: CloudProfile;
  done: (profile: CloudProfile) => void;
}) {
  const t = accountCopy[lang];
  const [reading, read] = useState<LegalDoc | null>(null);
  const state = draft ?? {
    step: 0,
    picked: followed,
    alias: profile.alias ?? "",
    area: profile.area,
    agreed: profile.termsAccepted,
    current: profile,
  };
  const { step, picked, alias, area, agreed, current } = state;
  const { busy, run, status } = useTask(lang);
  const p = pushCopy[lang];
  const support = pushSupport();
  const install = useInstallPrompt();
  const [push, setPush] = useState<
    "idle" | "busy" | "on" | "denied" | "failed"
  >("idle");
  const enable = () => {
    setPush("busy");
    void enablePush(owner, lang).then(
      () => setPush("on"),
      () =>
        setPush(
          typeof Notification !== "undefined" &&
            Notification.permission === "denied"
            ? "denied"
            : "failed",
        ),
    );
  };
  const proceed = (ids: string[]) =>
    run(async () => {
      await saveAlbums(ids);
      setDraft({ ...state, picked: ids, step: step + 1 });
    });
  // Notifications only where this browser can get them (iPhone: once
  // installed); terms only when not yet accepted at sign-up.
  const order: Stage[] = [
    "name",
    "albums",
    "area",
    ...(support !== "none" ? (["notify"] as const) : []),
    ...(profile.termsAccepted ? [] : (["terms"] as const)),
    "joined",
  ];
  const last = order.length - 1;
  const at = order[Math.min(step, last)] ?? "joined";
  const steps = last;
  const name = alias.trim();
  const refused = hasRefusedCharacter(name);
  const valid = name.length >= 2 && name.length <= 30 && !refused;
  // Each step saves at once, so a taken or refused name shows on its own step.
  const save = (patch: Partial<CloudProfile>, next: number) =>
    run(async () => {
      const saved = await remoteProfile(owner, {
        alias: name,
        language: lang,
        area,
        ...patch,
      });
      setDraft({ ...state, current: saved, step: next });
    });
  const finish = () =>
    run(async () => {
      if (!profile.termsAccepted) await acceptTerms(owner);
      setDraft({ ...state, step: last });
    });
  const back = step > 0 && at !== "joined" && (
    <Button
      link
      icon="left"
      label={t.back}
      disabled={busy}
      action={() => setDraft({ ...state, step: step - 1 })}
    />
  );
  const title = {
    name: t.nameTitle,
    albums: copy[lang].collect,
    area: t.areaTitle,
    notify: p.stepTitle,
    terms: t.termsTitle,
    joined: t.joinedTitle,
  }[at];
  return (
    <View style={[s.body, { maxWidth: 560 }]}>
      <View style={[s.card, { gap: 20, padding: 24 }]}>
        {at !== "joined" && (
          <View style={{ gap: 10 }}>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={t.stepOf
                .replace("{n}", String(step + 1))
                .replace("{total}", String(steps))}
              accessibilityValue={{ min: 1, max: steps, now: step + 1 }}
              style={{ flexDirection: "row", gap: 6 }}
            >
              {Array.from({ length: steps }, (_, i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: i <= step ? theme.brand : theme.line,
                  }}
                />
              ))}
            </View>
            <Text style={[s.label, { color: theme.muted }]}>
              {t.stepOf
                .replace("{n}", String(step + 1))
                .replace("{total}", String(steps))}
            </Text>
          </View>
        )}
        {at === "joined" && (
          <View style={{ alignItems: "center", paddingTop: 8 }}>
            <Avatar id={current.avatar} name={name} size={84} />
          </View>
        )}
        <Text
          accessibilityRole="header"
          style={[s.title, at === "joined" && { textAlign: "center" }]}
        >
          {title}
        </Text>
        {at === "name" && (
          <>
            <Text style={s.muted}>{t.welcomeText}</Text>
            <Field
              label={t.username}
              value={alias}
              maxLength={30}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              editable={!busy}
              onChangeText={(alias) => setDraft({ ...state, alias })}
              onSubmitEditing={() => valid && !busy && save({}, step + 1)}
            />
            {refused && (
              <Text accessibilityRole="alert" style={s.error}>
                {t.nameCharacters}
              </Text>
            )}
          </>
        )}
        {at === "albums" && (
          <>
            <Text style={s.muted}>{copy[lang].chooseAlbums}</Text>
            <AlbumPicker
              multi
              lang={lang}
              followed={picked}
              change={(picked) => setDraft({ ...state, picked })}
              request={request}
            />
            <Button
              link
              disabled={busy}
              label={copy[lang].skipAlbums}
              action={() => proceed([])}
            />
          </>
        )}
        {at === "area" && (
          <>
            <Text style={[s.strong, { color: theme.brand }]}>{t.areaHint}</Text>
            <AreaPicker
              value={area}
              onChange={(area) => setDraft({ ...state, area })}
              lang={lang}
              disabled={busy}
            />
            {!!area && (
              <View style={[s.row, { flexWrap: "nowrap", gap: 8 }]}>
                <Icon name="owned" color={theme.limeInk} size={18} />
                <Text style={[s.success, { flex: 1 }]}>
                  {t.areaChosen.replace("{area}", areaName(area, lang))}
                </Text>
              </View>
            )}
            <Text style={[s.muted, { fontSize: 13, lineHeight: 18 }]}>
              {t.areaPrivacy}
            </Text>
          </>
        )}
        {at === "notify" && (
          <>
            <Text style={[s.strong, { color: theme.brand, fontSize: 16 }]}>
              {p.stepText}
            </Text>
            {support === "ios" && <Text style={s.muted}>{p.stepIos}</Text>}
            {support === "available" && push !== "on" && (
              <Button
                active
                wide
                icon="bell"
                label={p.on}
                disabled={push === "busy"}
                action={enable}
              />
            )}
            {push === "on" && (
              <Text accessibilityLiveRegion="polite" style={s.success}>
                {p.enabled}
              </Text>
            )}
            {(push === "denied" || push === "failed") && (
              <Text accessibilityRole="alert" style={s.error}>
                {push === "denied" ? p.denied : p.failed}
              </Text>
            )}
            {install && (
              <>
                <Text style={s.muted}>{p.installHint}</Text>
                <Button icon="plus" label={p.install} action={install} />
              </>
            )}
          </>
        )}
        {at === "terms" && (
          <>
            <TermsCheck
              lang={lang}
              checked={agreed}
              open={read}
              toggle={() => setDraft({ ...state, agreed: !agreed })}
            />
            <LegalDialog doc={reading} lang={lang} close={() => read(null)} />
          </>
        )}
        {at === "joined" && (
          <Text
            style={[
              s.muted,
              { textAlign: "center", fontSize: 16, lineHeight: 23 },
            ]}
          >
            {t.joinedText}
          </Text>
        )}
        {status}
        <View
          style={[
            s.between,
            { flexWrap: "wrap" },
            at === "joined" && { justifyContent: "center" },
          ]}
        >
          {back || (at !== "joined" && <View />)}
          {at === "name" && (
            <Button
              active
              trailing="arrow"
              label={t.next}
              disabled={busy || !valid}
              action={() => save({}, step + 1)}
            />
          )}
          {at === "albums" && (
            <Button
              active
              trailing="arrow"
              label={t.next}
              disabled={busy || !picked.length}
              action={() => proceed(picked)}
            />
          )}
          {at === "area" && (
            <Button
              active
              trailing="arrow"
              label={t.next}
              disabled={busy}
              action={() => save({ area }, step + 1)}
            />
          )}
          {at === "notify" && (
            // Until notifications are on here, moving on is "Not now".
            <Button
              link={support === "available" && push !== "on"}
              active={support !== "available" || push === "on"}
              trailing={
                support !== "available" || push === "on" ? "arrow" : undefined
              }
              label={
                support === "available" && push !== "on" ? p.notNow : t.next
              }
              disabled={push === "busy"}
              action={() => setDraft({ ...state, step: step + 1 })}
            />
          )}
          {at === "terms" && (
            <Button
              active
              trailing="arrow"
              label={t.finish}
              disabled={busy || !agreed}
              action={finish}
            />
          )}
          {at === "joined" && (
            <Button
              active
              wide
              label={t.go}
              action={() => {
                done({ ...current, termsAccepted: true });
              }}
            />
          )}
        </View>
        {at !== "joined" && (
          <View style={{ alignItems: "center" }}>
            <Button
              link
              label={t.signOut}
              disabled={busy}
              action={() => void leaveAccount(owner).catch(() => undefined)}
            />
          </View>
        )}
      </View>
    </View>
  );
}
