// Every document ships in Chinese (the default, plain .md) and English (.en.md).
// The two versions keep the same structure, each links to the other, and every
// relative link and heading anchor resolves inside the repository.

import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..", "..");

function markdownIn(dir: string): string[] {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => (dir ? `${dir}/${entry.name}` : entry.name))
    .sort();
}

const documents = [...markdownIn(""), ...markdownIn("docs"), ...markdownIn(".github")];
const pairs = documents
  .filter((file) => !file.endsWith(".en.md"))
  .map((zh) => ({ zh, en: zh.replace(/\.md$/, ".en.md"), dir: dirname(zh) }));
const englishOnly = documents.filter((file) => file.endsWith(".en.md"));

function read(file: string): string {
  return readFileSync(join(ROOT, file), "utf8");
}

function withoutFences(md: string): string {
  return md.replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm, "");
}

function counts(md: string): { headings: number; fences: number; tableRows: number } {
  const body = withoutFences(md);
  return {
    headings: body.split(/\r?\n/).filter((line) => /^#{1,6} /.test(line)).length,
    fences: (md.match(/^```/gm) ?? []).length,
    tableRows: body.split(/\r?\n/).filter((line) => /^\s*\|/.test(line)).length,
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GitHub's heading anchors: lowercase, drop punctuation, spaces become hyphens.
function slug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]*>/g, "")
    .replace(/[`*_~]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
}

function anchorsOf(file: string): Set<string> {
  const found = new Set<string>();
  const seen = new Map<string, number>();
  const body = withoutFences(read(file));
  for (const line of body.split(/\r?\n/)) {
    const heading = /^(#{1,6})[ \t]+(.*?)[ \t]*#*[ \t]*$/.exec(line);
    if (heading) {
      const base = slug(heading[2]!);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      found.add(n === 0 ? base : `${base}-${n}`);
    }
    for (const m of line.matchAll(/\b(?:id|name)="([^"]+)"/g)) found.add(m[1]!);
  }
  return found;
}

function linksOf(md: string): string[] {
  const body = withoutFences(md);
  const links: string[] = [];
  for (const m of body.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) links.push(m[1]!);
  for (const m of body.matchAll(/\b(?:href|src)="([^"]+)"/g)) links.push(m[1]!);
  return links;
}

function switches(md: string, other: string): boolean {
  const head = md.split(/\r?\n/).slice(0, 24).join("\n");
  const name = escapeRegExp(basename(other));
  return new RegExp(`\\]\\(${name}\\)|href="${name}"`).test(head);
}

describe("every document has a Chinese default and an English pair", () => {
  test("the pair list covers all markdown docs outside tests", () => {
    expect(pairs.length).toBeGreaterThanOrEqual(10);
    for (const pair of pairs) {
      expect(existsSync(join(ROOT, pair.zh))).toBe(true);
      expect(existsSync(join(ROOT, pair.en))).toBe(true);
    }
    expect(englishOnly.every((file) => pairs.some((pair) => pair.en === file))).toBe(true);
  });

  for (const pair of pairs) {
    test(`${pair.zh} is Chinese and complete`, () => {
      const zh = read(pair.zh);
      const en = read(pair.en);
      expect(zh.length).toBeGreaterThan(200);
      expect(en.length).toBeGreaterThan(200);
      const han = (zh.match(/\p{Script=Han}/gu) ?? []).length;
      expect(han).toBeGreaterThan(20);
      expect(counts(en)).toEqual(counts(zh));
      expect(switches(zh, pair.en)).toBe(true);
      expect(switches(en, pair.zh)).toBe(true);
    });
  }
});

describe("documentation links and anchors resolve", () => {
  const problems: string[] = [];
  for (const file of documents) {
    const md = read(file);
    for (const raw of linksOf(md)) {
      const link = raw.replace(/^<|>$/g, "");
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(link) || link.startsWith("//")) continue;
      const [pathPart, fragment] = link.split("#");
      const target = pathPart ? resolve(ROOT, dirname(file), pathPart) : join(ROOT, file);
      if (!pathPart && !fragment) continue;
      if (pathPart && (!existsSync(target) || !statSync(target).isFile())) {
        problems.push(`${file}: missing target ${link}`);
        continue;
      }
      if (fragment && target.endsWith(".md")) {
        const rel = target.slice(ROOT.length + 1).replaceAll("\\", "/");
        if (!anchorsOf(rel).has(decodeURIComponent(fragment))) {
          problems.push(`${file}: missing anchor #${fragment} in ${rel}`);
        }
      }
    }
  }

  test("no relative link or anchor is broken", () => {
    expect(problems).toEqual([]);
  });
});
