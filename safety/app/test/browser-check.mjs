import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer-core";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json"
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(repo, rel);
  if (!file.startsWith(repo) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
const browser = await puppeteer.launch({
  executablePath: "/usr/local/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"]
});
const page = await browser.newPage();
const errors = [];
const missing = [];
page.on("pageerror", (err) => errors.push(String(err)));
page.on("response", (res) => {
  if (res.status() >= 400 && !res.url().includes(".map") && !res.url().includes("/_vercel/insights/")) missing.push(res.status() + " " + res.url());
});

await page.goto(base + "/safety/app/", { waitUntil: "networkidle0" });
await page.waitForSelector("h1");
const title = await page.$eval("h1", (el) => el.textContent);
if (!title.includes("Set up a safety program")) throw new Error("start screen missing: " + title);
const bodyText = await page.$eval("body", (el) => el.innerText);
if (/Example Company|SafetyLedger|Load example/i.test(bodyText)) throw new Error("demo data is visible");

await page.click("[data-act=new-co]");
await page.waitForSelector("h1");
const setup = await page.$eval("h1", (el) => el.textContent);
if (setup !== "Company profile") throw new Error("setup did not open: " + setup);
await page.type("input[name=name]", "Northwind Shop");
await page.click("form[data-form=profile] button");
await page.waitForFunction(() => location.hash.includes("/setup/2"));

await page.goto(base + "/safety/app/#/dashboard", { waitUntil: "networkidle0" });
const kpis = await page.$$eval(".kpi-n", (els) => els.map((el) => el.textContent.trim()));
if (kpis.join(",") !== "0,0,0,0") throw new Error("new company counts were " + kpis.join(","));

await page.goto(base + "/safety/app/#/company", { waitUntil: "networkidle0" });
await page.type("form[data-form=site] input[name=name]", "Main Shop");
await page.click("form[data-form=site] button");
await page.waitForFunction(() => document.body.innerText.includes("Main Shop"));

await page.goto(base + "/safety/app/#/inspections", { waitUntil: "networkidle0" });
await page.click("a[href='#/inspect/facility-monthly']");
await page.waitForSelector("[data-act=mark-pass]");
await page.type("input[name=inspector]", "Pat Lee");
await page.click("[data-act=mark-pass]");
await page.click("form[data-form=inspection] button.btn-gold");
try {
  await page.waitForFunction(() => document.body.innerText.includes("Download PDF") && document.body.innerText.includes("Pat Lee"), { timeout: 8000 });
} catch (err) {
  const hash = await page.evaluate(() => location.hash);
  const text = await page.evaluate(() => document.body.innerText.slice(0, 1800));
  const toast = await page.evaluate(() => { const t = document.getElementById("toast"); return t && !t.hidden ? t.textContent : ""; });
  throw new Error("inspection did not save\nhash=" + hash + "\ntoast=" + toast + "\n" + text + "\n" + errors.join("\n"));
}

const png = "/tmp/sm-finding.png";
fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
const [chooser] = await Promise.all([
  page.waitForFileChooser(),
  page.click("[data-act=record-photo]")
]);
await chooser.accept([png]);
await page.waitForSelector("img.thumb");

const downloadDir = "/tmp/sm-pdf";
fs.mkdirSync(downloadDir, { recursive: true });
const client = await page.createCDPSession();
await client.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: downloadDir });
await page.click("[data-act=pdf]");
await new Promise((r) => setTimeout(r, 1500));
const pdfs = fs.readdirSync(downloadDir).filter((n) => n.endsWith(".pdf"));
if (!pdfs.length) throw new Error("PDF was not downloaded");
const pdfBytes = fs.readFileSync(path.join(downloadDir, pdfs[0]));
if (!pdfBytes.slice(0, 5).toString().startsWith("%PDF")) throw new Error("downloaded file is not a PDF");

await page.goto(base + "/privacy/safety-management/", { waitUntil: "networkidle0" });
const policy = await page.$eval("h1", (el) => el.textContent);
if (!policy.includes("Safety Management privacy policy")) throw new Error("privacy page missing");
const deletion = await page.$eval("body", (el) => el.innerText);
if (!deletion.includes("Delete account")) throw new Error("privacy page does not explain account deletion");

await page.goto(base + "/", { waitUntil: "networkidle0" });
const home = await page.$eval("body", (el) => el.innerText);
if (!home.includes("Thomas Associates")) throw new Error("home page did not render");

await page.goto(base + "/safety/", { waitUntil: "networkidle0" });
const safety = await page.$eval("body", (el) => el.innerText);
if (!safety.includes("Safety Management")) throw new Error("safety page missing the app");

if (errors.length) throw new Error("page errors:\n" + errors.join("\n"));
if (missing.length) throw new Error("missing files:\n" + missing.join("\n"));
await browser.close();
server.close();
console.log("browser check passed", { kpis, pdf: pdfs[0], bytes: pdfBytes.length });
