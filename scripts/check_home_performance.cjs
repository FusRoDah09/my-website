// Usage: node scripts/check_home_performance.cjs [path-to-playwright] [browser-executable]
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");

module.exports = async function checkHome(chromium, launchOptions = {}) {
  const root = path.resolve("_site");
  const mime = { ".html": "text/html", ".css": "text/css", ".webp": "image/webp", ".webm": "video/webm", ".mp4": "video/mp4" };
  const server = http.createServer(async (req, res) => {
    try {
      let target = path.resolve(root, "." + new URL(req.url, "http://localhost").pathname);
      if (!target.startsWith(root + path.sep) && target !== root) throw new Error("Invalid path");
      if ((await fs.stat(target)).isDirectory()) target = path.join(target, "index.html");
      const body = await fs.readFile(target);
      res.writeHead(200, { "Content-Type": mime[path.extname(target)] || "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...launchOptions });
    for (const [width, reducedMotion] of [[390, "no-preference"], [1280, "no-preference"], [390, "reduce"]]) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion });
      const requests = [];
      const errors = [];
      page.on("request", req => requests.push(new URL(req.url()).pathname));
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://www.hit-counter.net/**", route => route.fulfill({
        contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="16"/>',
      }));
      await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "networkidle" });
      assert.deepEqual(errors, []);
      assert(!requests.some(url => url.endsWith(".css")), "CSS must not block on network requests");
      assert(!requests.includes("/images/meowl-petting.webp"), "Petting media must wait for interaction");
      assert(!requests.includes("/images/cat-hb.webp"), "Original banner must not download");
      assert(!requests.includes("/images/concac.webp"), "Original navigation cat must not download");
      assert(await page.locator('link[as="image"]').count() === 1);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "No horizontal overflow");
      const dimensions = await page.locator("#cat-banner").boundingBox();
      assert.equal(dimensions.height, 250);
      const content = await page.locator("main").boundingBox();
      assert(Math.abs(dimensions.width - content.width) < 1, "Banner must fill the content width");
      await page.waitForFunction(() => document.querySelector("#cat-banner").currentTime > 0);
      assert.equal(await page.locator("#cat-banner").evaluate(video => video.videoWidth), 360);
      assert.equal(await page.locator("#cat-banner-play").count(), 0);
      await page.locator("#meowl-pet-button").focus();
      await page.keyboard.down("Space");
      await page.waitForFunction(() => document.querySelector("#meowl-image").src.endsWith("meowl-petting.webp"));
      await page.keyboard.up("Space");
      assert.equal(await page.locator("#meowl-pet-button").getAttribute("aria-pressed"), "false");
      assert((await page.locator("#meowl-image").getAttribute("src")).endsWith("meowl-rest.webp"));
      console.log(`PASS homepage: ${width}px, reduced motion ${reducedMotion}, banner and pet interaction`);
      await page.close();
    }
    const blockedPage = await browser.newPage();
    await blockedPage.addInitScript(() => {
      HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("Autoplay blocked", "NotAllowedError"));
    });
    await blockedPage.route("https://www.hit-counter.net/**", route => route.abort());
    await blockedPage.goto(`http://127.0.0.1:${server.address().port}/`);
    await blockedPage.waitForFunction(() => {
      const banner = document.querySelector("#cat-banner");
      return banner.tagName === "IMG" && banner.complete && banner.naturalWidth > 0;
    });
    assert.equal(await blockedPage.locator("#cat-banner").getAttribute("src"), "/images/cat-banner-hq-fallback.webp");
    assert.equal(await blockedPage.locator("#cat-banner-play").count(), 0);
    await blockedPage.close();
    console.log("PASS blocked autoplay: animated image fallback without a button");
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/writings/2024-11-24-mba-is-not-important/`);
    assert.equal(await page.locator("article h1").count(), 1);
    assert.equal(await page.locator("style").count(), 1);
    assert.equal(await page.locator('link[rel="stylesheet"]').count(), 0);
    console.log("PASS article: content and inline styles");
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
};

if (require.main === module) {
  module.exports(require(process.argv[2] || "playwright").chromium,
    process.argv[3] ? { executablePath: process.argv[3] } : {})
    .catch(error => { console.error(error); process.exitCode = 1; });
}
