// Copies the built web app (../dist, without the Node server bundle) into
// ./www for Capacitor. Run after `npm run web` (or `npm run build:web` in the
// folder above).
const fs = require("node:fs");
const path = require("node:path");
const from = path.resolve(__dirname, "..", "dist");
const to = path.resolve(__dirname, "www");
if (!fs.existsSync(path.join(from, "index.html"))) {
  console.error("No ../dist/index.html. Build the web app first: cd .. && npm run build:web");
  process.exit(1);
}
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true, filter: (src) => !/server\.cjs(\.map)?$/.test(src) });
console.log("Copied", from, "to", to);
