/* Copies the Safety Management page into www/ for Capacitor.
   The website keeps the original files and their paths. */
var fs = require("fs");
var path = require("path");

var root = path.join(__dirname, "..");
var repo = path.join(root, "..", "..");
var www = path.join(root, "www");

function mkdir(p) { fs.mkdirSync(p, { recursive: true }); }
function copy(from, to) { mkdir(path.dirname(to)); fs.copyFileSync(from, to); }

mkdir(www);
fs.rmSync(www, { recursive: true, force: true });
mkdir(path.join(www, "css"));
mkdir(path.join(www, "js", "vendor"));
mkdir(path.join(www, "images"));

var html = fs.readFileSync(path.join(root, "index.html"), "utf8");
html = html
  .replaceAll("../../css/styles.css", "css/styles.css")
  .replaceAll("../../js/main.js", "js/nav.js")
  .replaceAll("../../images/logo.jpg", "images/logo.jpg")
  .replaceAll("../../favicon.svg", "favicon.svg")
  .replaceAll('href="../index.html"', 'href="https://thomasassociatesllc.com/safety/"');
fs.writeFileSync(path.join(www, "index.html"), html);

copy(path.join(repo, "css", "styles.css"), path.join(www, "css", "styles.css"));
copy(path.join(root, "css", "app.css"), path.join(www, "css", "app.css"));
copy(path.join(root, "js", "nav.js"), path.join(www, "js", "nav.js"));
["config.js", "templates.js", "sync.js", "pdf.js", "native.js", "store.js", "app.js"].forEach(function (name) {
  copy(path.join(root, "js", name), path.join(www, "js", name));
});
copy(path.join(root, "js", "vendor", "supabase.js"), path.join(www, "js", "vendor", "supabase.js"));
copy(path.join(root, "js", "vendor", "jspdf.umd.min.js"), path.join(www, "js", "vendor", "jspdf.umd.min.js"));
copy(path.join(repo, "images", "logo.jpg"), path.join(www, "images", "logo.jpg"));
copy(path.join(repo, "favicon.svg"), path.join(www, "favicon.svg"));
copy(path.join(root, "sw.js"), path.join(www, "sw.js"));

console.log("Prepared " + www);
