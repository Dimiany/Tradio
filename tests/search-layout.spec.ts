import { test, expect } from "@playwright/test";
test("Greek search keeps the field and filters steady and team names intact", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto("/#search");
  const input = page.locator("#sticker-search");
  await expect(input).toBeVisible();
  const filters = page.getByRole("tab", { name: /^(Όλα|Λείπουν|Διπλά) / });
  await expect(filters).toHaveCount(3);
  const positions = () =>
    filters.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { x, y } = el.getBoundingClientRect();
        return [x, y];
      }),
    );
  const start = await positions();
  const left = (await input.boundingBox())!.x;
  await input.fill("004");
  await expect(filters.first()).toHaveAccessibleName("Όλα 0");
  expect.soft(await positions()).toEqual(start);
  expect.soft((await input.boundingBox())!.x).toBe(left);
  await input.fill("zzzz");
  const team = page.getByText("Φωτογραφία ομάδας", { exact: true }).first();
  await expect(team).toBeAttached();
  expect(
    await team.evaluate((el) => {
      const range = document.createRange();
      range.setStart(el.firstChild!, 0);
      range.setEnd(el.firstChild!, "Φωτογραφία".length);
      return range.getClientRects().length;
    }),
  ).toBe(1);
});
