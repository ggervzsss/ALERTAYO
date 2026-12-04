#!/usr/bin/env node
// Tailwind canonical-class linter.
//
//   node scripts/lint-tailwind.mjs          report classes that have a canonical form
//   node scripts/lint-tailwind.mjs --fix    rewrite them in place
//
// Reports the same "The class `x` can be written as `y`" suggestions as
// Tailwind CSS IntelliSense (tailwindCSS.lint.suggestCanonicalClasses). It is
// not an ESLint rule: it uses Tailwind's own pieces, set up the same way the
// @tailwindcss/turbopack loader sets them up for `next dev` / `next build`.
//   - the oxide Scanner finds class candidates, with their positions, in the
//     files the stylesheet's sources cover (auto source detection, .gitignore
//     aware, plus any @source directives);
//   - the design system loaded from the stylesheet keeps only real utilities
//     and gives each one's canonical form through canonicalizeCandidates.
//
// Exits 1 when anything is reported (or 2 on a setup error), so CI fails. On
// GitHub Actions each finding is also emitted as a workflow annotation.

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { compile, __unstable__loadDesignSystem } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";

const ROOT = process.cwd();
/** Stylesheets that load Tailwind. */
const STYLESHEETS = ["src/app/globals.css"];
/** Root font size in px, as IntelliSense's tailwindCSS.rootFontSize (default 16): `mt-[16px]` → `mt-4`. */
const ROOT_FONT_SIZE = 16;
/** File types to check. The scanner also reads other text files, but class names live here. */
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".html", ".mdx", ".md"]);
/** This file quotes example classes in its comments. */
const IGNORE = new Set([path.resolve(ROOT, "scripts/lint-tailwind.mjs")]);

const fix = process.argv.includes("--fix");
const ci = process.env.GITHUB_ACTIONS === "true";
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);

async function loadStylesheet(file) {
  const from = path.resolve(ROOT, file);
  const base = path.dirname(from);
  const css = await readFile(from, "utf8");
  const compiler = await compile(css, { from, base, onDependency() {} });
  const sources = (
    compiler.root === "none"
      ? []
      : compiler.root === null
        ? [{ base: ROOT, pattern: "**/*", negated: false }]
        : [{ ...compiler.root, negated: false }]
  ).concat(compiler.sources);
  const designSystem = await __unstable__loadDesignSystem(css, { base });
  return { designSystem, scanner: new Scanner({ sources }) };
}

/** Maps a candidate to its canonical form, or null when it is not a utility or is already canonical. */
function canonicalizer(designSystem) {
  const memo = new Map();
  return (candidate) => {
    if (memo.has(candidate)) return memo.get(candidate);
    let result = null;
    if (designSystem.candidatesToCss([candidate])[0] !== null) {
      const [canonical] = designSystem.canonicalizeCandidates([candidate], { rem: ROOT_FONT_SIZE });
      if (canonical && canonical !== candidate) result = canonical;
    }
    memo.set(candidate, result);
    return result;
  };
}

function lineCol(content, index) {
  let line = 1;
  let last = -1;
  for (let i = content.indexOf("\n"); i !== -1 && i < index; i = content.indexOf("\n", i + 1)) {
    line++;
    last = i;
  }
  return { line, col: index - last };
}

async function main() {
  const findings = [];
  let changedFiles = 0;
  const seen = new Set(IGNORE);
  const unmatched = [];

  for (const sheet of STYLESHEETS) {
    const { designSystem, scanner } = await loadStylesheet(sheet);
    const canonicalOf = canonicalizer(designSystem);
    scanner.scan();
    const files = scanner.files
      .filter((f) => EXTENSIONS.has(path.extname(f)) && !seen.has(f))
      .sort();

    for (const file of files) {
      seen.add(file);
      const content = await readFile(file, "utf8");
      const hits = [];
      for (const { candidate, position } of scanner.getCandidatesWithPositions({ content, extension: path.extname(file).slice(1) })) {
        const canonical = canonicalOf(candidate);
        if (!canonical) continue;
        // Positions are indexes into the JS string we passed in. Never rewrite
        // anything that isn't exactly the candidate; report it instead.
        if (content.slice(position, position + candidate.length) !== candidate) {
          unmatched.push(`${path.relative(ROOT, file)}: \`${candidate}\` (offset ${position})`);
          continue;
        }
        hits.push({ candidate, canonical, index: position });
      }
      if (hits.length === 0) continue;

      const rel = path.relative(ROOT, file);
      for (const h of hits) findings.push({ file: rel, ...lineCol(content, h.index), ...h });

      if (fix) {
        let out = content;
        const byIndexDesc = [...new Map(hits.map((h) => [h.index, h])).values()].sort((a, b) => b.index - a.index);
        for (const h of byIndexDesc) out = out.slice(0, h.index) + h.canonical + out.slice(h.index + h.candidate.length);
        if (out !== content) {
          await writeFile(file, out);
          changedFiles++;
        }
      }
    }
  }

  if (unmatched.length) {
    console.error(paint(31, `Could not locate ${unmatched.length} reported class(es); left untouched:`));
    for (const u of unmatched) console.error(`  ${u}`);
  }

  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.col - b.col);
  let lastFile = null;
  for (const f of findings) {
    if (f.file !== lastFile) {
      console.log(`\n${paint(4, f.file)}`);
      lastFile = f.file;
    }
    const message = `The class \`${f.candidate}\` can be written as \`${f.canonical}\``;
    console.log(`  ${paint(2, `${f.line}:${f.col}`)}  ${fix ? paint(32, "fixed  ") : paint(33, "warning")}  ${message}  ${paint(2, "tailwindcss/suggestCanonicalClasses")}`);
    if (ci && !fix) console.log(`::warning file=${f.file},line=${f.line},col=${f.col},title=Tailwind canonical class::${message}`);
  }

  if (findings.length === 0) {
    console.log("Tailwind: every class is already in its canonical form.");
    return unmatched.length ? 2 : 0;
  }
  const n = findings.length;
  if (fix) {
    console.log(`\n${paint(32, `✔ Rewrote ${n} class${n === 1 ? "" : "es"} in ${changedFiles} file${changedFiles === 1 ? "" : "s"}.`)}`);
    return unmatched.length ? 2 : 0;
  }
  console.log(`\n${paint(33, `✖ ${n} class${n === 1 ? "" : "es"} can be written in canonical form.`)} Run \`npm run lint:tailwind:fix\` to rewrite them.`);
  return 1;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err);
    process.exit(2);
  },
);
