import { useEffect, useState } from "react";
import { chooseSupportFile, type SupportFile } from "./supportFile";
import { Platform, View, Text, TextInput } from "react-native";
import { errorCode } from "./accounts";
import type { Language } from "./copy";
import { requestCopy } from "./requestCopy";
import { CookieOptions } from "./CookieOptions";
import {
  limits,
  validEmail,
  stickerCount,
  type RequestRow,
} from "./requestParse";
import { submitRequest, submitContact, myRequests } from "./requests";
import { styles as s, theme } from "./styles";
import { Button, BackButton } from "./ui";

type Field = "email" | "subject" | "body" | "name" | "count" | "notes";
type Message = keyof typeof requestCopy.en;
function failure(error: unknown, fallback: Message): Message {
  switch (errorCode(error)) {
    case "PT429":
      return "limit";
    case "22023":
      return "long";
    case "42501":
      return "session";
    default:
      return fallback;
  }
}

const column = {
  width: "100%",
  maxWidth: 620,
  alignSelf: "center",
  gap: 18,
} as const;
export function Contact({ lang, back }: { lang: Language; back: () => void }) {
  return (
    <View style={{ ...column, maxWidth: 760, gap: 24 }}>
      <BackButton lang={lang} action={back} />
      <RequestForm lang={lang} kind="contact" />
      <CookieOptions lang={lang} />
    </View>
  );
}

type FormProps = { lang: Language; albumName?: string } & (
  | { kind: "contact" }
  | { kind: "incident" | "album"; owner: string; sent: () => void }
);
function RequestForm(props: FormProps) {
  const { lang, kind } = props;
  const t = requestCopy[lang];
  const album = kind === "album";
  const contact = kind === "contact";
  const hints: Partial<Record<Field, string>> = {
    email: t.emailHint,
    subject: t.subjectHint,
    body: t.messageHint,
  };
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState(props.albumName ?? "");
  const [count, setCount] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<SupportFile>();
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>();
  const [focus, setFocus] = useState<Field>();
  const titleLimit = album ? limits.album : limits.subject;
  const bodyLimit = kind === "contact" ? limits.contact : limits.body;

  async function send() {
    if (busy || reading) return;
    if (
      !title.trim() ||
      !body.trim() ||
      (kind === "contact" && !email.trim()) ||
      (album && !count)
    )
      return setMessage("required");
    if (kind === "contact" && !validEmail(email.trim()))
      return setMessage("invalidEmail");
    const number = album ? stickerCount(count) : null;
    if (album && !number) return setMessage("invalidCount");
    if (
      Array.from(title).length > titleLimit ||
      Array.from(body).length > bodyLimit
    )
      return setMessage("long");
    setBusy(true);
    setMessage(undefined);
    try {
      if (props.kind === "contact")
        await submitContact(email.trim(), title.trim(), body.trim());
      else {
        const name = title.trim();
        const subject = Array.from(name).slice(0, limits.subject).join("");
        await submitRequest(
          props.owner,
          subject,
          body.trim(),
          album && number ? { name, count: number } : undefined,
          file,
        );
        setFile(undefined);
        props.sent();
      }
      setEmail("");
      setTitle("");
      setCount("");
      setBody("");
      setMessage(album ? "albumSent" : "sent");
    } catch (error) {
      setMessage(failure(error, "failed"));
    } finally {
      setBusy(false);
    }
  }

  function field(
    key: Field,
    value: string,
    set: (next: string) => void,
    max?: number,
  ) {
    const multi = key === "body" || key === "notes";
    const length = Array.from(value).length;
    return (
      <View style={s.input}>
        <View style={s.between}>
          <Text style={s.strong}>{t[key]}</Text>
          {max && (!contact || key === "body") && (
            <Text style={length > max ? s.error : s.muted}>
              {length}/{max}
            </Text>
          )}
        </View>
        <TextInput
          accessibilityLabel={t[key]}
          placeholder={contact ? hints[key] : undefined}
          placeholderTextColor={theme.muted}
          editable={!busy}
          value={value}
          onChangeText={(v) => {
            set(v);
            setMessage(undefined);
          }}
          onFocus={() => setFocus(key)}
          onBlur={() => setFocus(undefined)}
          multiline={multi}
          keyboardType={
            key === "email"
              ? "email-address"
              : key === "count"
                ? "number-pad"
                : "default"
          }
          autoCapitalize={key === "email" ? "none" : "sentences"}
          style={[
            s.field,
            multi && { minHeight: 112, textAlignVertical: "top" },
            focus === key && { borderColor: theme.ink, borderWidth: 2 },
          ]}
        />
      </View>
    );
  }
  const success = message === "sent" || message === "albumSent";
  return (
    <View style={contact ? { gap: 20 } : s.card}>
      <Text
        accessibilityRole="header"
        style={contact ? [s.title, { fontSize: 32 }] : s.section}
      >
        {t[kind]}
      </Text>
      {contact && <Text style={s.text}>{t.contactIntro}</Text>}
      {contact && field("email", email, setEmail, limits.email)}
      {field(album ? "name" : "subject", title, setTitle, titleLimit)}
      {album && field("count", count, setCount)}
      {field(album ? "notes" : "body", body, setBody, bodyLimit)}
      {kind === "incident" && Platform.OS === "web" && (
        <View style={{ gap: 6 }}>
          <Text style={s.muted}>{t.formats}</Text>
          {file && (
            <Text
              accessibilityLiveRegion="polite"
              numberOfLines={2}
              style={s.text}
            >
              {file.name}
            </Text>
          )}
          <Button
            disabled={busy || reading}
            label={file ? t.removeFile : t.addFile}
            action={() => {
              setMessage(undefined);
              if (file) setFile(undefined);
              else
                chooseSupportFile(
                  setFile,
                  () => setMessage("invalidFile"),
                  setReading,
                );
            }}
          />
        </View>
      )}
      {message && (
        <Text accessibilityRole="alert" style={success ? s.success : s.error}>
          {t[message]}
        </Text>
      )}
      <Button
        active
        wide
        icon={album ? "albums" : "send"}
        disabled={busy || reading}
        action={send}
        label={busy ? t.sending : album ? t.suggest : t.send}
      />
    </View>
  );
}

export function Support({
  lang,
  owner,
  albumOnly,
  albumName,
}: {
  lang: Language;
  owner: string;
  albumOnly?: boolean;
  albumName?: string;
}) {
  const t = requestCopy[lang];
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const [rows, setRows] = useState<RequestRow[]>();
  const [error, setError] = useState<Message>();
  useEffect(() => {
    let current = true;
    setError(undefined);
    setRows(undefined);
    myRequests(owner).then(
      (data) => {
        if (current) setRows(data);
      },
      (e) => {
        if (current) setError(failure(e, "loadFailed"));
      },
    );
    return () => {
      current = false;
    };
  }, [owner, version]);
  return (
    <View style={column}>
      {!albumOnly && (
        <RequestForm lang={lang} owner={owner} kind="incident" sent={refresh} />
      )}
      <RequestForm
        lang={lang}
        owner={owner}
        kind="album"
        albumName={albumName}
        sent={refresh}
      />
      <View style={s.card}>
        <View style={s.between}>
          <Text accessibilityRole="header" style={s.section}>
            {t.history}
          </Text>
          <Button link label={t.refresh} action={refresh} />
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={s.error}>
            {t[error]}
          </Text>
        ) : !rows ? (
          <Text style={s.muted}>{t.loading}</Text>
        ) : rows.length === 0 ? (
          <Text style={s.muted}>{t.empty}</Text>
        ) : (
          rows.map((row) => (
            <View key={row.id} style={[s.tile, { gap: 6 }]}>
              <View style={s.between}>
                <Text style={s.muted}>
                  {new Date(row.createdAt).toLocaleDateString(lang)}
                </Text>
                <Text style={s.strong}>{t[row.status]}</Text>
              </View>
              <Text style={s.strong}>{row.albumName ?? row.subject}</Text>
              {row.stickerCount !== null && (
                <Text style={s.muted}>
                  {t.count} · {row.stickerCount}
                </Text>
              )}
              <Text style={s.text}>{row.body}</Text>
              {row.attached && <Text style={s.muted}>{t.attached}</Text>}
            </View>
          ))
        )}
      </View>
    </View>
  );
}
