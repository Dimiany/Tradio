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
  for (const width of [390, 1280]) {
    const page = await browser.newPage({
      locale: "en",
      viewport: { width, height: 850 },
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.name));
    page.on("console", (msg) => {
      if (msg.text().includes("Content Security Policy")) errors.push("CSP");
    });
    let denied = false;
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
      assert.equal(req.headers().authorization, "Bearer fixture");
      if (denied)
        return route.fulfill({ headers, status: 403, json: { code: "42501" } });
      const { p_owner, p_from } = req.postDataJSON();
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
      if (url.pathname !== "/rest/v1/rpc/admin_metrics") return route.abort();
      return route.fulfill({
        headers,
        json: [0, 1, 3].map((i) => ({
          day: new Date(Date.parse(p_from) + i * 86400000)
            .toISOString()
            .slice(0, 10),
          dau: 4 + i,
          wau: 20 + i,
          mau: 64 + i,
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
    await signIn();
    await page.waitForSelector("#chart path");
    assert.equal(await page.locator("#chart path").count(), 3);
    assert.equal(await page.locator("tbody tr").count(), 3);
    assert.equal(await page.locator("#events dd").last().innerText(), "30");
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
    await page.clock.fastForward(60_000);
    await page.waitForSelector("#email");
    await page.reload();
    await page.waitForSelector("#email");
    assert.equal(signIns, 1);
    await signIn();
    await page.waitForSelector("#chart path");
    await page.click("#out");
    await page.reload();
    await page.waitForSelector("#email");
    assert.equal(await page.locator("tbody tr").count(), 0);
    await signIn();
    await page.waitForSelector("#chart path");
    denied = true;
    await page.reload();
    await page.getByText("Owner access required.").waitFor();
    assert.equal(await page.locator("tbody tr").count(), 0);
    await page.reload();
    await page.waitForSelector("#email");
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Passed synthetic dashboard at " + width + "px");
  }
} finally {
  await browser.close();
}
