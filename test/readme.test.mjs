import assert from "node:assert/strict";
import { test } from "node:test";
import { onlyImagesChange, pullRequest, table } from "../src/readme.mjs";

const dead = "https://github-readme-stats.example/api?username=a";
const live = "https://api.gitdebt.com/api/users/a/card.svg?animate=1";
const check = {
  path: "README.md",
  broken: 2,
  replaced: 1,
  fixed: `# A\n![stats](${live})\n![x](https://x.example/x|y.svg)\nEnd`,
  images: [
    { line: 2, url: dead, status: "broken", replacement: { url: live, shows: "profile card" } },
    { line: 3, url: "https://x.example/x|y.svg", status: "broken" },
    { line: 4, url: "https://ok.example/a.svg", status: "ok" },
  ],
};
const readme = `# A\n![stats](${dead})\n![x](https://x.example/x|y.svg)\nEnd`;

test("a change on an image line is safe to write", () => {
  assert.equal(onlyImagesChange(readme, check), true);
});

test("a README with a newer commit is left alone", () => {
  assert.equal(onlyImagesChange(readme.replace("End", "New end"), check), false);
  assert.equal(onlyImagesChange(`${readme}\nMore`, check), false);
  assert.equal(onlyImagesChange(readme, { ...check, fixed: null }), false);
});

test("the table lists each broken image once", () => {
  const rows = table({ ...check, images: [...check.images, check.images[0]] }).split("\n");
  assert.equal(rows.length, 4);
  assert.equal(rows[2], `| 2 | \`${dead}\` | [profile card](${live}) |`);
  assert.equal(rows[3], "| 3 | `https://x.example/x%7Cy.svg` | none |");
});

test("the pull request states the numbers", () => {
  assert.match(pullRequest(check).body, /^2 images in `README\.md` do not load\. This pull request replaces 1 /);
});
