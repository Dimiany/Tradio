import { test, expect } from "@playwright/test";
import { pushCopy } from "../src/pushCopy";
test("worker displays subscription language and opens the trade", async ({
  page,
  context,
}) => {
  const ready = context.waitForEvent("serviceworker");
  await page.goto("/en/");
  const worker = await ready;
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await (
      await caches.open("tradio-push")
    ).put("/push-language", new Response("el"));
  });
  const result = await worker.evaluate(async () => {
    const data = {
      event: "accepted",
      trade_id: crypto.randomUUID(),
      notification_id: "99",
    };
    const sw = globalThis as unknown as {
      registration: ServiceWorkerRegistration;
      clients: { openWindow: (url: string) => Promise<void> };
    };
    let target = "",
      body = "",
      pending: Promise<unknown> = Promise.resolve();
    Object.defineProperty(sw.registration, "showNotification", {
      value: async (_: string, options: NotificationOptions) => {
        body = options.body ?? "";
      },
    });
    Object.defineProperty(sw.clients, "openWindow", {
      value: async (url: string) => {
        target = url;
      },
    });
    const waitUntil = (p: Promise<unknown>) => {
      pending = p;
    };
    dispatchEvent(
      Object.assign(new Event("push"), {
        data: { json: () => data },
        waitUntil,
      }),
    );
    await pending;
    dispatchEvent(
      Object.assign(new Event("notificationclick"), {
        notification: { close() {}, data },
        waitUntil,
      }),
    );
    await pending;
    const trade = { target, body, id: data.trade_id };
    const watch = {
      event: "spare_available",
      edition: "fixture-special",
      code: "A1",
      notification_id: "100",
    };
    dispatchEvent(
      Object.assign(new Event("push"), {
        data: { json: () => watch },
        waitUntil,
      }),
    );
    await pending;
    dispatchEvent(
      Object.assign(new Event("notificationclick"), {
        notification: { close() {}, data: watch },
        waitUntil,
      }),
    );
    await pending;
    return { ...trade, watchTarget: target, watchBody: body };
  });
  expect(result.watchBody).toBe(pushCopy.el.events.spare_available);
  expect(result.watchTarget).toBe(
    new URL("/#/trades/search::fixture-special", page.url()).href,
  );
  expect(result.body).toBe(pushCopy.el.events.accepted);
  expect(result.target).toBe(
    new URL("/#/trades/" + result.id, page.url()).href,
  );
});
