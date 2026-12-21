import { albums, type Library } from "./domain";
export function inventoryPatch(before: Library, after: Library) {
  const result: { edition: string; code: string; quantity: number }[] = [];
  for (const { id, codes } of albums) {
    for (const code of codes) {
      const quantity = after[id]?.[code] ?? 0;
      if (quantity !== (before[id]?.[code] ?? 0))
        result.push({ edition: id, code, quantity });
    }
  }
  return result;
}
