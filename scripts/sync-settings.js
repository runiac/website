// Makes docs/settings.md from docs/settings.md in the runiac repository, where a test checks that it lists every flag and
// setting. Change it there, and then run: node scripts/sync-settings.js <folder of the runiac repository>
const fs = require("fs");
const path = require("path");

const docs = path.join(__dirname, "..", "docs");
const source = process.argv[2];
if (!source) {
  console.error("usage: node scripts/sync-settings.js <folder of the runiac repository>");
  process.exit(1);
}

// links between pages have to name the file, so that they stay in the same version
const files = {};
for (const file of fs.readdirSync(docs)) {
  const slug = /^slug: \/(.*)$/m.exec(fs.readFileSync(path.join(docs, file), "utf8"));
  if (slug) files[slug[1]] = file;
}

const text = fs
  .readFileSync(path.join(source, "docs", "settings.md"), "utf8")
  .replace(/^# .*\n+/, "")
  .replace(/^- \[.*\]\(#.*\)\n/gm, "") // the site has its own table of contents
  .replace(/https:\/\/runiac\.io\/docs\/(?:next\/)?([^)#]*)/g, (link, slug) => {
    if (!files[slug]) throw new Error(`no page for ${link}`);
    return files[slug];
  });

fs.writeFileSync(
  path.join(docs, "settings.md"),
  `---\ntitle: Settings\nslug: /settings\ncustom_edit_url: https://github.com/Optum/runiac/edit/main/docs/settings.md\n---\n\n${text}`
);
