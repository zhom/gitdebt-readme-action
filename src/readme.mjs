/**
 * One image of a README, as gitdebt read it.
 * @typedef {object} Image
 * @property {number} line
 * @property {string} url
 * @property {string} status
 * @property {{ url: string, shows: string }} [replacement]
 *
 * @typedef {object} Check
 * @property {string} path
 * @property {Image[]} images
 * @property {number} broken
 * @property {number} replaced
 * @property {string | null} fixed the README with the replacements
 */

const SITE = "https://gitdebt.com";

/**
 * Whether `fixed` is `current` with changes only on the lines of broken
 * images. gitdebt reads the README over a cache, so a commit from the last
 * minutes can be missing in `fixed`, and writing it would undo that commit.
 * @param {string} current
 * @param {Check} check
 */
export function onlyImagesChange(current, check) {
  if (!check.fixed) return false;
  const before = current.split("\n");
  const after = check.fixed.split("\n");
  if (before.length !== after.length) return false;
  const lines = new Set(check.images.filter((image) => image.replacement).map((image) => image.line));
  return before.every((line, index) => line === after[index] || lines.has(index + 1));
}

/** @param {string} text */
const cell = (text) => text.replace(/\|/g, "%7C").replace(/[\r\n`]/g, "");

/**
 * The broken images as a Markdown table, one row for each address.
 * @param {Check} check
 */
export function table(check) {
  /** @type {Map<string, Image>} */
  const broken = new Map();
  for (const image of check.images) {
    if (image.status === "broken" && !broken.has(image.url)) broken.set(image.url, image);
  }
  return [
    "| Line | Image | Replacement |",
    "| --- | --- | --- |",
    ...[...broken.values()].map(
      ({ line, url, replacement }) =>
        `| ${line} | \`${cell(url)}\` | ${replacement ? `[${replacement.shows}](${cell(replacement.url)})` : "none"} |`,
    ),
  ].join("\n");
}

/** @param {number} count */
const images = (count) => (count === 1 ? "1 image" : `${count} images`);

/** @param {Check} check */
export function pullRequest(check) {
  return {
    title: "Fix broken images in the README",
    body: [
      `${images(check.broken)} in \`${check.path}\` ${check.broken === 1 ? "does" : "do"} not load. This pull request replaces ${check.replaced} with the image of the same kind from [gitdebt](${SITE}?ref=action). Only the addresses change.`,
      "",
      table(check),
      "",
    ].join("\n"),
  };
}
