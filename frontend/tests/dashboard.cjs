const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const page = await b.newPage(),
      requests = [];
    page.on("request", (r) => {
      if (!r.url().startsWith("file:")) requests.push(r.url());
    });
    await page.goto(
      pathToFileURL(require("path").resolve("../reports-local/index.html"))
        .href,
    );
    const load = (id, n) =>
      page
        .locator("#" + id)
        .setInputFiles({
          name: "sample.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(
            "Query,Page,Country,Device,Date,Clicks,Impressions,Position\n<img>,/a,India,Mobile,2026-12-01,1," +
              n +
              ",15\n<img>,/b,India,Desktop,2026-12-01,1,20,13",
          ),
        });
    await load("current", 100);
    await load("previous", 200);
    await page
      .getByText("Declining visibility · review queue · 1")
      .waitFor({ timeout: 4000 });
    assert.equal(await page.locator("img").count(), 0);
    await page.locator("#device").selectOption("Mobile");
    assert.equal(
      await page.locator("strong").first().textContent(),
      "1 clicks",
    );
    await page.locator("#clear").click();
    assert.equal(await page.locator("strong").count(), 0);
    assert.deepEqual(requests, []);
    console.log("Dashboard browser checks passed");
  } finally {
    await b.close();
  }
})();
