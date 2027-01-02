// Run after build:admin. Intercept every request, including Auth, without network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const root = "admin/dist/";
const csp = readFileSync(root + "_headers", "utf8").match(
  /Content-Security-Policy: (.+)/,
)[1];
const browser = await chromium.launch();
try {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({
      locale: "en",
      viewport: { width, height: 850 },
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.name));
    page.on("console", (msg) => {
      if (msg.text().includes("Content Security Policy")) errors.push("CSP");
    });
    let denied = false,
      malformed = false,
      empty = false;
    let reports = [
      {
        id: "r1",
        kind: "trade",
        reason: "no_show",
        created_at: "2026-12-20T10:00:00Z",
        reporter: "Ana",
        reported: "Bea",
        body: null,
        trade_state: "accepted",
      },
      {
        id: "r2",
        kind: "message",
        reason: "abuse",
        created_at: "2026-12-21T10:00:00Z",
        reporter: "Bea",
        reported: null,
        body: "<b>Rude</b> text",
        trade_state: null,
      },
    ];
    const resolved = [];
    let signIns = 0;
    let signOuts = 0;
    await page.route("**/*", (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin === "http://localhost") {
        const file =
          url.pathname === "/" ? "index.html" : url.pathname.slice(1);
        if (!/^[a-z]+\.(js|css|html)$/.test(file)) return route.abort();
        return route.fulfill({
          path: root + file,
          headers: { "Content-Security-Policy": csp },
        });
      }
      const headers = {
        "Access-Control-Allow-Origin": "http://localhost",
        "Access-Control-Allow-Headers": "authorization,apikey,content-type",
        "Access-Control-Allow-Methods": "POST",
      };
      if (req.method() === "OPTIONS")
        return route.fulfill({ headers, status: 204 });
      if (url.pathname === "/auth/v1/token") {
        signIns++;
        return route.fulfill({
          headers,
          json: {
            user: { id: "synthetic" },
            access_token: "fixture",
            expires_in: 600,
          },
        });
      }
      if (url.pathname === "/auth/v1/logout") {
        signOuts++;
        return route.fulfill({ headers, status: 204 });
      }
      if (req.headers().authorization !== "Bearer fixture")
        errors.push("Missing or incorrect RPC authorization");
      if (denied)
        return route.fulfill({ headers, status: 403, json: { code: "42501" } });
      const { p_owner, p_from, p_to } = req.postDataJSON();
      assert.equal(p_owner, "synthetic");
      if (url.pathname === "/rest/v1/rpc/admin_totals")
        return route.fulfill({
          headers,
          json: [
            {
              collectors: 500,
              live_albums: 2,
              inventory_rows: 3250,
              open_trades: 9,
              completed_trades: 80,
              open_reports: 2,
            },
          ],
        });
      if (url.pathname === "/rest/v1/rpc/admin_collectors") {
        const { p_after, p_search, p_days } = req.postDataJSON();
        const users = Array.from({ length: 22 }, (_, i) => ({
          username: "Pilot" + String(i + 1).padStart(2, "0"),
          joined: "2026-10-12",
          last_active: i % 2 ? "2026-12-22" : null,
          singles: 50 + i,
          duplicates: 10 + i,
          available: 7 + i,
        }));
        return route.fulfill({
          headers,
          json: users
            .filter(
              (u) =>
                (!p_after || u.username > p_after) &&
                u.username.includes(p_search) &&
                (!p_days || u.last_active),
            )
            .slice(0, 21),
        });
      }
      if (url.pathname === "/rest/v1/rpc/admin_collector")
        return route.fulfill({
          headers,
          json: {
            email: "a.long.synthetic.address@example.invalid",
            confirmed: true,
            openTrades: 2,
            completedTrades: 5,
            albums: [
              {
                album: "euroleague-2025-26",
                en: "Panini Euroleague 2025-26",
                el: "Panini Euroleague 2025-26",
                mode: "full",
                total: 468,
                stickers: 24,
                singles: 21,
                duplicates: 3,
                available: 3,
              },
              {
                album: "euroleague-2026-27",
                en: "Panini Euroleague 2026-2027",
                el: "Panini Euroleague 2026-2027",
                mode: "full",
                total: 508,
                stickers: 354,
                singles: 206,
                duplicates: 165,
                available: 165,
              },
            ],
          },
        });
      if (url.pathname === "/rest/v1/rpc/admin_reports")
        return route.fulfill({ headers, json: reports });
      if (url.pathname === "/rest/v1/rpc/admin_resolve_report") {
        const { p_kind, p_report, p_outcome } = req.postDataJSON();
        const known = reports.some((r) => r.id === p_report);
        resolved.push([p_kind, p_report, p_outcome]);
        // The second decision finds the report already closed elsewhere.
        reports = reports.filter((r) => r.id !== p_report);
        return known && p_report === "r1"
          ? route.fulfill({ headers, status: 204 })
          : route.fulfill({ headers, status: 404, json: { code: "PT404" } });
      }
      if (url.pathname === "/rest/v1/rpc/admin_stock")
        return route.fulfill({
          headers,
          json: [
            {
              active_today: 18,
              holders: 328,
              spare_holders: 149,
              singles: 2420,
              kept: 3100,
              duplicates: 1200,
              reserved_copies: 125,
              available: malformed ? 1200 : 1075,
            },
          ],
        });
      if (url.pathname !== "/rest/v1/rpc/admin_metrics") return route.abort();
      const days = 1 + (Date.parse(p_to) - Date.parse(p_from)) / 86400000;
      const indexes =
        days === 7 ? [0, 1, 3] : Array.from({ length: days }, (_, i) => i);
      return route.fulfill({
        headers,
        json: empty
          ? []
          : indexes.map((i) => ({
              day: new Date(Date.parse(p_from) + i * 86400000)
                .toISOString()
                .slice(0, 10),
              dau: 12 + (i % 5) + Math.floor(i / 3),
              wau: 30 + i + (i % 4),
              mau: 64 + 2 * i,
              registrations: 3,
              trades_proposed: 2,
              trades_accepted: 1,
              trades_completed: 1,
              messages_sent: 10,
            })),
      });
    });
    await page.clock.install();
    await page.goto("http://localhost/");
    const signIn = async () => {
      await page.fill("#email", "fixture@example.invalid");
      await page.fill("#password", "fixture");
      await page.click("#submit");
    };
    const logoutResponse = () =>
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/auth/v1/logout" &&
          response.request().method() === "POST",
      );
    await signIn();
    await page.waitForSelector("#chart path");
    assert.equal(await page.locator("#chart path").count(), 3);
    assert.equal(await page.locator("tbody tr").count(), 30);
    assert.equal(
      await page.locator("#events dd:not(.hint)").last().innerText(),
      "300",
    );
    assert.deepEqual(
      await page.locator("#stock dd:not(.hint)").allTextContents(),
      ["4,300", "2,420", "3,100", "1,200", "125", "1,075"],
    );
    assert.equal(
      await page.locator("#counts dd:not(.hint)").first().innerText(),
      "18",
    );
    const report = page.locator("#reports li");
    assert.equal(await report.count(), 2);
    assert.equal(await report.first().locator("button").count(), 3);
    assert.equal(
      await report.last().locator("blockquote").innerText(),
      "<b>Rude</b> text",
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.ADMIN_SCREENSHOTS)
      await page.screenshot({
        path: process.env.ADMIN_SCREENSHOTS + "/reports-" + width + ".png",
      });
    // Nothing is sent before the confirmation, and Back leaves the report open.
    await report.first().getByText("Cancel trade").click();
    await report.first().getByText("Back", { exact: true }).click();
    assert.deepEqual(resolved, []);
    await report.first().getByText("Complete trade").click();
    await report.first().getByText("Confirm", { exact: true }).click();
    await page.getByText("Report closed.").waitFor();
    assert.equal(await report.count(), 1);
    await report.first().getByText("Hide message").click();
    await report.first().getByText("Confirm", { exact: true }).click();
    await page.getByText("This report had already changed.").waitFor();
    await page.getByText("No open reports.").waitFor();
    assert.deepEqual(resolved, [
      ["trade", "r1", "completed"],
      ["message", "r2", "hidden"],
    ]);
    await page.selectOption("#metric", "messages_sent");
    assert.equal(await page.locator("#chart path").count(), 1);
    assert.equal(await page.locator("#legend b").innerText(), "10");
    await page.selectOption("#metric", "active");
    await page.clock.fastForward(540_000);
    await page.reload();
    await page.waitForSelector("#chart path");
    assert.equal(signIns, 1);
    assert.equal(signOuts, 0);
    await page.selectOption("#range", "7");
    await page.getByText(/3\/7 days available/).waitFor();
    await page.click("#language");
    await page.getByText("Επισκόπηση").waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.selectOption("#range", "30");
    await page.getByText(/30\/30 διαθέσιμες ημέρες/).waitFor();
    await page.click("#directory summary");
    await page.getByText("Pilot20").waitFor();
    assert.equal(await page.locator("#directory tbody tr").count(), 20);
    // One collector opens at a time, and closes again.
    const email = page.getByText("a.long.synthetic.address@example.invalid");
    assert.equal(await email.count(), 0);
    await page.getByRole("button", { name: "Pilot02" }).click();
    await email.waitFor();
    await page.getByText("354 / 508", { exact: true }).waitFor();
    if (process.env.ADMIN_SCREENSHOTS)
      await page.locator("#directory .details").screenshot({
        path: process.env.ADMIN_SCREENSHOTS + "/details-" + width + ".png",
      });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("button", { name: "Pilot03" }).click();
    await page
      .getByRole("button", { name: "Pilot03", expanded: true })
      .waitFor();
    await email.waitFor();
    assert.equal(await email.count(), 1);
    await page.click("#next");
    await page.getByText("Pilot22").waitFor();
    assert.equal(await email.count(), 0);
    await page.click("#prev");
    await page.getByText("Pilot01").waitFor();
    await page.fill("#query", "Pilot03");
    await page.press("#query", "Enter");
    await page.waitForFunction(
      () => document.querySelectorAll("#directory tbody tr").length === 1,
    );
    await page.selectOption("#window", "1");
    await page.getByText("Δεν βρέθηκαν συλλέκτες").waitFor();
    await page.fill("#query", "Pilot0");
    await page.press("#query", "Enter");
    await page.getByText("Pilot08").waitFor();
    assert.equal(await page.locator("#directory tbody tr").count(), 4);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width <= 390)
      assert.ok(
        await page
          .locator("#directory .scroll")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
    if (process.env.ADMIN_SCREENSHOTS)
      await page.screenshot({
        path: process.env.ADMIN_SCREENSHOTS + "/cockpit-" + width + ".png",
        fullPage: true,
      });
    empty = true;
    await page.click("#refresh");
    await page.getByText("Δεν υπάρχουν δεδομένα για την περίοδο").waitFor();
    assert.equal(
      await page.locator("#events dd:not(.hint)").first().innerText(),
      "—",
    );
    await page.click("#directory summary");
    await page.getByText("Pilot01").waitFor();
    await Promise.all([logoutResponse(), page.clock.fastForward(60_000)]);
    await page.waitForSelector("#email");
    assert.equal(signOuts, 1);
    assert.equal(await page.locator("#query").inputValue(), "");
    assert.equal(await page.locator("#directory tbody tr").count(), 0);
    assert.equal(await page.locator("#stock dd:not(.hint)").count(), 0);
    await page.reload();
    await page.waitForSelector("#email");
    assert.equal(signIns, 1);
    empty = false;
    await signIn();
    await page.waitForSelector("#chart path");
    await Promise.all([logoutResponse(), page.click("#out")]);
    assert.equal(signOuts, 2);
    assert.equal(await page.locator("#query").inputValue(), "");
    assert.equal(await page.locator("#directory tbody tr").count(), 0);
    assert.equal(await page.locator("#stock dd:not(.hint)").count(), 0);
    await page.reload();
    await page.waitForSelector("#email");
    await page.click("#language");
    malformed = true;
    await Promise.all([logoutResponse(), signIn()]);
    await page.getByText("Αποτυχία φόρτωσης. Συνδέσου ξανά.").waitFor();
    malformed = false;
    assert.equal(await page.locator("tbody tr").count(), 0);
    denied = true;
    await Promise.all([logoutResponse(), signIn()]);
    await page.getByText("Απαιτούνται δικαιώματα διαχειριστή.").waitFor();
    denied = false;
    await signIn();
    await page.waitForSelector("#chart path");
    denied = true;
    await Promise.all([logoutResponse(), page.reload()]);
    await page.getByText("Owner access required.").waitFor();
    assert.equal(await page.locator("tbody tr").count(), 0);
    await page.reload();
    await page.waitForSelector("#email");
    assert.equal(signOuts, 5);
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Passed synthetic dashboard at " + width + "px");
  }
} finally {
  await browser.close();
}
