// Copies the DIGIT UI component CSS into public/, keeping only rules that target DIGIT classes.
// Plain element rules (body, h1, table, td, button…) are dropped so they cannot restyle the rest of the app.
import fs from "node:fs";
import postcss from "postcss";

const src = "node_modules/@egovernments/digit-ui-components-css/dist/index.css";
const root = postcss.parse(fs.readFileSync(src, "utf8"));
const scoped = (sel) => sel.includes(":root") || /[.#[]/.test(sel);
let dropped = 0;
root.walkRules((rule) => {
  if (rule.parent?.type === "atrule" && /keyframes/i.test(rule.parent.name)) return;
  const keep = rule.selectors.filter(scoped);
  if (!keep.length) {
    rule.remove();
    dropped++;
  } else if (keep.length < rule.selectors.length) rule.selectors = keep;
});
root.walkAtRules((at) => at.nodes && at.nodes.length === 0 && at.remove());
fs.writeFileSync("public/digit-ui.css", root.toString());
console.log(`digit-ui.css written; dropped ${dropped} element-only rules`);
