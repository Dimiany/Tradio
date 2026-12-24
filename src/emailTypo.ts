// Misspelt addresses of large mail providers. Only names that cannot be a
// person's real provider belong here: "ymail.com" and "mail.com" exist.
const labels: Record<string, string> = {
  gmail:
    "gmial gmai gmal gmil gamil gmaill gmaiil gmmail ggmail gnail gmsil gmaul gmali gmaol gimail gmaila",
  hotmail:
    "hotmial hotmai hotmal hotmil hotamil hotmaill hotmmail hotnail homail hotmali hotmaul htmail hormail hitmail hoitmail",
  yahoo: "yaho yahho yahooo yhaoo yhoo yaoo uahoo yahoi",
  outlook: "outlok outloo outllook otlook outlool outlokk oulook outook",
  icloud: "iclod icoud iclould icluod icloudd",
};
const endings = /\.(?:con|cmo|ocm|comm|cim|vom|xom|cpm|coom|om|cm)$/;

/** The address the person most likely meant, or null when it looks right. */
export function suggestEmail(mail: string): string | null {
  const at = mail.lastIndexOf("@");
  if (at < 1) return null;
  const typed = mail.slice(at + 1).toLowerCase();
  const dot = typed.indexOf(".");
  const label = dot < 0 ? typed : typed.slice(0, dot);
  const provider = Object.keys(labels).find(
    (name) => name === label || labels[name]!.split(" ").includes(label),
  );
  if (!provider) return null;
  let ending = dot < 0 ? ".com" : typed.slice(dot).replace(endings, ".com");
  // These providers have a single domain; the rest also use .gr, .co.uk etc.
  if (provider === "gmail" || provider === "icloud") ending = ".com";
  const domain = provider + ending;
  return domain === typed ? null : mail.slice(0, at + 1) + domain;
}
