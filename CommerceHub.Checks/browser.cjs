// Optional production UI checks. Use NODE_PATH to resolve a separate playwright-core install.
const { chromium } = require("playwright-core");
const { spawn } = require("node:child_process");
const http = require("node:http");
const path = require("node:path");
const assert = require("node:assert/strict");

async function main() {
  const token = require("node:fs").readFileSync(0, "utf8").trim();
  const web = path.resolve(__dirname, "../admin-web");
  const api = process.env.COMMERCE_API_URL;
  let fail = false;
  const proxy = http.createServer((req, res) => {
    if (fail && req.url.startsWith("/api/admin/users")) {
      res.writeHead(503).end();
      return;
    }
    const upstream = http.request(api + req.url, { headers: req.headers, method: req.method }, (response) => {
      const forward = () => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      };
      if (req.url.endsWith("days=7")) setTimeout(forward, 1500);
      else forward();
    });
    upstream.on("error", () => res.writeHead(502).end());
    req.pipe(upstream);
  });
  await new Promise((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0"], {
    cwd: web,
    env: { ...process.env, COMMERCE_API_URL: "http://127.0.0.1:" + proxy.address().port },
  });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Next startup timeout")), 30000);
      server.stdout.on("data", (buf) => {
        const match = String(buf).match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) {
          clearTimeout(timer);
          resolve(match[0]);
        }
      });
      server.on("exit", () => reject(Error("Next server stopped")));
    });
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const context = await browser.newContext({ baseURL: base });
    await context.addCookies([{ name: "commercehub.admin.session", value: token, url: base, httpOnly: true }]);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const visible = (text) => page.getByText(text, { exact: true }).first().waitFor();
    const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto("/dashboard");
    await page.locator("[data-chart] svg.recharts-surface").nth(3).waitFor();
    await fits();
    await page.getByRole("button", {name: "Collapse sidebar"}).click();
    await page.getByRole("button", {name: "Expand sidebar"}).click();
    await page.getByText("Last 7 days").click();
    await visible("Loading trends…");
    await page.locator(".recharts-line").waitFor();
    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await fits();
    assert.equal(await page.locator("table").count(), 0);
    console.log("PASS desktop and mobile charts, range and loading");
    await page.getByRole("button", {name: "Open menu"}).click();
    await page.getByRole("link", {name: "Administrators"}).click();
    await page.getByRole("heading", {name: "Administrators"}).waitFor();
    await page.getByLabel("View details for Alice").waitFor();
    assert.equal(await page.getByLabel("View details for Bob").count(), 0);
    await page.goto("/dashboard/users/customers");
    await page.getByLabel("View details for Carol").waitFor();
    await page.getByLabel("View details for Bob").waitFor();
    await page.goto("/dashboard/users/vendors");
    await page.getByLabel("View details for Bob").waitFor();
    await page.getByLabel("Edit Bob", {exact: true}).click();
    await page.getByLabel("Phone number").fill("+60121234567");
    await page.getByRole("button", {name: "Save profile"}).click();
    await page.getByRole("button", {name: "Confirm", exact: true}).click();
    await visible("+60121234567");
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 8;
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await page.getByLabel("avatar image", {exact: true}).setInputFiles({
      name: "avatar.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
    });
    await page.locator('img[alt="avatar preview"][src^="blob:"]').waitFor();
    await page.getByRole("button", {name: "Upload image"}).first().click();
    await page.getByRole("button", {name: "Confirm", exact: true}).click();
    await page.waitForFunction(() => {
      const avatar = document.querySelector('img[alt="avatar preview"]');
      return avatar?.src.startsWith(location.origin + "/dashboard/images/") && avatar.naturalWidth === 8;
    });
    await page.getByRole("button", {name: "Remove image"}).first().click();
    await page.getByRole("button", {name: "Confirm", exact: true}).click();
    await page.locator('img[alt="avatar preview"]').waitFor({state: "detached"});
    console.log("PASS image preview, upload, authenticated download and removal");
    await page.goto("/dashboard/planned/orders");
    await page.getByText(/Coming soon/).first().waitFor();
    await page.goto("/dashboard/analytics");
    await page.locator(".recharts-line").waitFor();
    console.log("PASS navigation, role directories, profile editing and planned modules");
    await page.goto("/dashboard/users?search=missing");
    await visible("No accounts match these filters.");
    await page.getByText("Clear filters").click();
    await page.getByLabel("View details for Bob").click();
    await visible("Vendor inventory");
    await page.getByLabel("Product name", { exact: true }).first().fill("Item");
    await page.getByRole("button", {name: "Filter", exact: true}).click();
    await visible("Item");
    const listing = page.getByRole("table", { name: "Vendor inventory" });
    const thumbnail = listing.locator('img[alt="Item"]');
    await thumbnail.waitFor();
    await listing.getByText("View and edit", { exact: true }).click();
    const preview = listing.locator('img[alt="product preview"]');
    await preview.waitFor();
    await preview.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => ['Item', 'product preview'].every(alt =>
      document.querySelector('img[alt="' + alt + '"]')?.naturalWidth === 5));
    assert.equal(await thumbnail.evaluate(img => img.src), await preview.evaluate(img => img.src));
    await listing.getByText("View and edit", { exact: true }).click();
    console.log("PASS authenticated product thumbnail and moderation preview");
    await fits();
    await page.getByRole("tab", { name: "Customer" }).click();
    await page.getByText(/Account registered on/).waitFor();
    await page.getByLabel("Deactivate Bob").click();
    await page.getByText("Cancel").click();
    await page.getByLabel("Deactivate Bob").click();
    await page.getByRole("alertdialog").getByRole("combobox").selectOption("Security review");
    await page.getByRole("alertdialog").getByText("Deactivate", { exact: true }).click();
    await page.getByLabel("Activate Bob", { exact: true }).waitFor();
    console.log("PASS empty results, role tabs, inventory and confirmed status change");
    fail = true;
    await page.goto("/dashboard/users");
    await visible("Unable to load admin data");
    fail = false;
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await page.getByLabel("View details for Bob").waitFor();
    console.log("PASS API error and retry");
  } finally {
    await browser?.close();
    server.kill();
    proxy.closeAllConnections();
    proxy.close();
  }
}
main().catch((err) => { console.error(err); process.exitCode = 1; });
