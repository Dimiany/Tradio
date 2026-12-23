import { useEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import {
  albumTitle,
  collectionMode,
  type Album,
  type Collection,
} from "./domain";
import { collectAgent } from "./collectorAgent";
import { collectorAgentCopy } from "./collectorAgentCopy";
import {
  applyCollectorProposal,
  collectorProposalQuantity,
} from "./collectorAgentEdit";
import type { AgentResult, Proposal } from "./collectorAgentParse";
import type { Language } from "./copy";
import { styles as s, theme } from "./styles";
import { Button } from "./ui";

type Props = {
  owner: string;
  lang: Language;
  album?: Album;
  albums: readonly Album[];
  collection: Collection;
  commit: (edit: (latest: Collection) => Collection) => Promise<boolean>;
  openLists?: () => void;
};
const orange = { bg: theme.orange, fg: theme.onBrand };

// One access check per account and page load: the panel mounts again on every
// album change, and each check costs an Auth and an RPC call on the server.
// A failed check is forgotten so the next mount can try again.
const access = new Map<string, Promise<boolean>>();
function checkAccess(owner: string, lang: Language) {
  let known = access.get(owner);
  if (!known) {
    known = collectAgent(owner, lang).then(
      (result) => result.result === "access",
      () => {
        access.delete(owner);
        return false;
      },
    );
    access.set(owner, known);
  }
  return known;
}

export function CollectorAgentPanel(props: Props) {
  const { owner, lang } = props;
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let active = true;
    void checkAccess(owner, lang).then((allowed) => {
      if (active) setAllowed(allowed);
    });
    return () => {
      active = false;
    };
  }, [lang, owner]);
  if (!allowed) return null;
  return open ? (
    <Assistant {...props} close={() => setOpen(false)} />
  ) : (
    <View style={{ alignSelf: "flex-start" }}>
      <Button
        label={collectorAgentCopy[lang].title}
        action={() => setOpen(true)}
      />
    </View>
  );
}

function Assistant({
  owner,
  lang,
  album,
  albums,
  collection,
  commit,
  close,
  openLists,
}: Props & { close: () => void }) {
  const t = collectorAgentCopy[lang];
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(album);
  const [result, setResult] = useState<AgentResult>();
  const [notice, setNotice] = useState<
    "saved" | "mixed" | "quota" | "unavailable" | "failed"
  >();
  const [working, setWorking] = useState(false);
  const lock = useRef(false);
  const proposal = result?.result === "proposal" ? result : null;
  const canConfirm =
    selected &&
    proposal &&
    !!applyCollectorProposal(selected, collection, proposal);

  async function send(target = selected) {
    if (lock.current || !message.trim()) return;
    lock.current = true;
    setWorking(true);
    setNotice(undefined);
    setResult(undefined);
    setSelected(target);
    try {
      setResult(await collectAgent(owner, lang, { message, album: target }));
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      setNotice(code === "mixed" || code === "quota" ? code : "unavailable");
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }

  async function confirm(target: Album, change: Proposal) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    let applied = false;
    try {
      const saved = await commit((latest) => {
        if (
          collectionMode(latest.modes, target.id) !==
            collectionMode(collection.modes, target.id) ||
          change.entries.some(
            ({ code }) =>
              collectorProposalQuantity(latest, change, code) !==
              collectorProposalQuantity(collection, change, code),
          )
        )
          return latest;
        const next = applyCollectorProposal(target, latest, change);
        applied = !!next;
        return next ?? latest;
      });
      setResult(undefined);
      setNotice(saved && applied ? "saved" : "failed");
      if (saved && applied) setMessage("");
    } catch {
      setResult(undefined);
      setNotice("failed");
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }

  return (
    <View style={[s.card, { gap: 12 }]}>
      <View style={s.between}>
        <Text accessibilityRole="header" style={s.section}>
          {t.title}
        </Text>
        <Button label={t.close} action={close} disabled={working} />
      </View>
      {selected && <Text style={s.muted}>{albumTitle(selected, lang)}</Text>}
      <Text style={s.strong}>{t.message}</Text>
      <TextInput
        accessibilityLabel={t.message}
        value={message}
        onChangeText={(text) => {
          setMessage(text);
          setResult(undefined);
          setNotice(undefined);
        }}
        editable={!working}
        maxLength={1000}
        multiline
        placeholder={t.hint}
        placeholderTextColor={theme.faint}
        style={[s.field, { minHeight: 76, textAlignVertical: "top" }]}
      />
      <Text style={s.muted}>{t.privacy}</Text>
      <View style={{ alignSelf: "flex-start" }}>
        <Button
          label={working ? t.working : t.review}
          action={() => void send()}
          colors={orange}
          disabled={working || !message.trim()}
        />
      </View>
      {notice && (
        <Text accessibilityLiveRegion="polite" style={s.strong}>
          {t[notice]}
        </Text>
      )}
      {result?.result === "reply" && (
        <View style={{ gap: 6 }}>
          <Text accessibilityLiveRegion="polite" style={s.strong}>
            {result.reply}
          </Text>
          <Text style={s.muted}>{t.replyNotice}</Text>
        </View>
      )}
      {result?.result === "needsAlbum" && (
        <View style={{ gap: 8 }}>
          <Text accessibilityLiveRegion="polite" style={s.strong}>
            {result.question}
          </Text>
          {result.albums.length === 0 && (
            <Text style={s.muted}>{t.noAlbums}</Text>
          )}
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {result.albums.map((choice) => {
              const target = albums.find(({ id }) => id === choice.id);
              return target ? (
                <Button
                  key={choice.id}
                  label={choice[lang]}
                  action={() => void send(target)}
                />
              ) : null;
            })}
          </View>
        </View>
      )}
      {proposal && selected && (
        <View
          style={[
            s.card,
            { padding: 12, gap: 10, backgroundColor: theme.surfaceStrong },
          ]}
        >
          <Text accessibilityLiveRegion="polite" style={s.strong}>
            {albumTitle(selected, lang)} · {t[proposal.kind]}
          </Text>
          {!!proposal.entries.length && (
            <Text style={s.strong}>
              {proposal.entries
                .map(
                  ({ code, printed, quantity }) =>
                    `${printed} · ${collectorProposalQuantity(collection, proposal, code)} → ${quantity}`,
                )
                .join(", ")}
            </Text>
          )}
          {canConfirm &&
            collectionMode(collection.modes, selected.id) === "full" && (
              <Text style={s.muted}>
                {proposal.kind === "duplicates"
                  ? t.startDuplicates
                  : t.startMissing}
              </Text>
            )}
          {!!proposal.invalid.length && (
            <Text style={s.muted}>
              {t.invalid} · {proposal.invalid.join(", ")}
            </Text>
          )}
          {!proposal.invalid.length && !proposal.entries.length && (
            <Text style={s.muted}>{t.empty}</Text>
          )}
          {!proposal.invalid.length &&
            !!proposal.entries.length &&
            !canConfirm && <Text style={s.muted}>{t.wrongMode}</Text>}
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Button
              label={t.confirm}
              action={() => void confirm(selected, proposal)}
              colors={orange}
              disabled={working || !canConfirm}
            />
            <Button
              label={t.cancel}
              action={() => setResult(undefined)}
              disabled={working}
            />
            {!canConfirm && openLists && (
              <Button
                label={t.openLists}
                action={openLists}
                disabled={working}
              />
            )}
          </View>
        </View>
      )}
    </View>
  );
}
