// Usage: node scripts/package-offline.cjs [path/to/game.html]
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "../public");
const destination = path.resolve(process.argv[2] || "卡包怪物_v5.2_午夜巡遊.html");
const read = file => fs.readFileSync(path.join(root,file), "utf8");
const assets = {};
function embed(file) {
  if (!assets[file]) assets[file] = "data:image/webp;base64," + fs.readFileSync(path.join(root,file)).toString("base64");
  return assets[file];
}
global.window = globalThis;
require("../public/db.js");
for (const c of DB.cards) embed("art/" + c.id + ".webp");
for (const p of DB.packs) embed("packs/" + p.id + ".webp");

let html = read("index.html")
  .replace(/href="([^"]+\.webp)"/g, (_, file) => 'href="' + embed(file) + '"')
  .replace(/<link rel="stylesheet" href="([\w.-]+\.css)[^"]*"\s*\/>/g, (_,file) => {
    const css = read(file).replace(/url\(["']?([^"')]+\.webp)["']?\)/g, (_,art) => 'url("' + embed(art) + '")');
    return '<style>\n' + css + '\n</style>';
  })
  .replace(/<script src="([\w.-]+\.js)[^"]*"><\/script>/g, (_, file) => {
    let js = read(file);
    new (require("node:vm").Script)(js, {filename:file});
    if (file === "ui.js") {
      js = "window.ASSET_URLS = " + JSON.stringify(assets) + ";\n" + js.replace("    registerAssetServiceWorker();", "");
    }
    return "<script>\n" + js.replace(/<\/script/gi, '<\\/script') + "\n</script>";
  });
if (/<script src=|<link rel="stylesheet"/.test(html)) throw new Error("External script or stylesheet");
html = html.replace("</head>", () => "<!--\n" + read("icons-license.txt") + "\n-->\n</head>");
fs.writeFileSync(destination,html);
console.log(destination,Object.keys(assets).length,"embedded images,",Buffer.byteLength(html),"bytes");
