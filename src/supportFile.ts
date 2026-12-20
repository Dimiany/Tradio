export type SupportFile = { name: string; key: string; data: string };

export function chooseSupportFile(
  selected: (value: SupportFile) => void,
  invalid: () => void,
  busy: (reading: boolean) => void,
) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/png,image/jpeg,application/pdf";
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size < 12 || file.size > 5242880) return invalid();
    busy(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      busy(false);
      const url = reader.result;
      if (typeof url !== "string") return invalid();
      const data = url.slice(url.indexOf(",") + 1);
      const prefix = atob(data.slice(0, 16));
      if (
        !prefix.startsWith("\x89PNG\r\n\x1a\n") &&
        !prefix.startsWith("\xff\xd8\xff") &&
        !prefix.startsWith("%PDF-")
      )
        return invalid();
      selected({ name: file.name, key: crypto.randomUUID(), data });
    };
    reader.readAsDataURL(file);
  };
  input.click();
}
