// Repair the executable icon after `bun build --compile --windows-icon=...`.
//
// Bun 1.3.14 on Windows writes all RT_ICON images correctly, but the RT_GROUP_ICON
// resources are wrong: the default group (IDI_MYICON) only lists the smallest
// image, and the group that lists every size stores the 128px and 256px
// `bytesInRes` values as 16-bit numbers, so Windows reads the wrong amount of
// data for the large images. Explorer and `Icon.ExtractAssociatedIcon` therefore
// pick a tiny image and stretch it.
//
// This tool repairs a compiled exe in place:
//   1. Every RT_GROUP_ICON entry gets the real size of the RT_ICON it names.
//   2. Every other icon group is pointed at the complete group's data, so no
//      matter which group Windows looks up, all sizes are available.
//
// It is idempotent and refuses to touch an exe whose icon resources it does not
// recognise. Usage: bun tools/fix-windows-icon.ts <path-to.exe>

import { readFileSync, writeFileSync } from "node:fs";

type Section = { name: string; vsize: number; va: number; rawSize: number; rawPtr: number };
type Resource = { type: string | number; id: string | number; lang: string | number; rva: number; size: number; off: number; dataEntry: number };

export type IconPatchResult = {
  groups: number;
  groupEntries: number;
  groupsRedirected: number;
  changed: boolean;
};

function parseResources(b: Buffer) {
  if (b.length < 64 || b.readUInt16LE(0) !== 0x5a4d) throw new Error("not a PE file (missing MZ header)");
  const peOff = b.readUInt32LE(0x3c);
  if (b.readUInt32LE(peOff) !== 0x00004550) throw new Error("not a PE file (missing PE signature)");
  const coff = peOff + 4;
  const numSections = b.readUInt16LE(coff + 2);
  const optSize = b.readUInt16LE(coff + 16);
  const opt = coff + 20;
  const magic = b.readUInt16LE(opt);
  const pe32plus = magic === 0x20b;
  if (magic !== 0x10b && !pe32plus) throw new Error("unsupported optional header magic 0x" + magic.toString(16));
  const dd = opt + (pe32plus ? 112 : 96);
  const resRva = b.readUInt32LE(dd + 2 * 8);
  const resSize = b.readUInt32LE(dd + 2 * 8 + 4);
  if (!resRva || !resSize) throw new Error("exe has no resource directory");
  const sections: Section[] = [];
  const secBase = opt + optSize;
  for (let i = 0; i < numSections; i++) {
    const o = secBase + i * 40;
    const name = b.subarray(o, o + 8).toString("ascii").replace(/\0+$/, "");
    sections.push({
      name,
      vsize: b.readUInt32LE(o + 8),
      va: b.readUInt32LE(o + 12),
      rawSize: b.readUInt32LE(o + 16),
      rawPtr: b.readUInt32LE(o + 20),
    });
  }
  const rvaToOff = (rva: number) => {
    for (const s of sections) {
      if (rva >= s.va && rva < s.va + Math.max(s.vsize, s.rawSize)) return s.rawPtr + (rva - s.va);
    }
    throw new Error("rva not mapped: 0x" + rva.toString(16));
  };
  const resBase = rvaToOff(resRva);
  const readName = (off: number) => {
    const len = b.readUInt16LE(off);
    let s = "";
    for (let i = 0; i < len; i++) s += String.fromCharCode(b.readUInt16LE(off + 2 + i * 2));
    return s;
  };
  const out: Resource[] = [];
  const walk = (rel: number, path: (string | number)[]) => {
    const off = resBase + rel;
    const named = b.readUInt16LE(off + 12);
    const idCount = b.readUInt16LE(off + 14);
    for (let i = 0; i < named + idCount; i++) {
      const e = off + 16 + i * 8;
      const nameField = b.readUInt32LE(e);
      const dataField = b.readUInt32LE(e + 4);
      const id: string | number = nameField & 0x80000000 ? readName(resBase + (nameField & 0x7fffffff)) : nameField;
      if (dataField & 0x80000000) {
        walk(dataField & 0x7fffffff, [...path, id]);
      } else if (path.length === 2) {
        const de = resBase + dataField;
        const rva = b.readUInt32LE(de);
        const size = b.readUInt32LE(de + 4);
        out.push({ type: path[0], id: path[1], lang: id, rva, size, off: rvaToOff(rva), dataEntry: de });
      }
    }
  };
  walk(0, []);
  return { resources: out, resBase, resSize, rvaToOff };
}

export function patchWindowsIcon(exePath: string): IconPatchResult {
  const b = readFileSync(exePath);
  const { resources, rvaToOff } = parseResources(b);
  const icons = resources.filter((r) => r.type === 3);
  const groups = resources.filter((r) => r.type === 14);
  if (icons.length === 0 || groups.length === 0) throw new Error("exe has no icon resources to repair");

  const iconById = new Map<string, Resource>();
  for (const icon of icons) iconById.set(`${icon.id}/${icon.lang}`, icon);

  const groupInfo = groups.map((g) => {
    const count = b.readUInt16LE(g.off + 4);
    const entries: { at: number; sizeField: number; id: number; bytes: number; width: number; height: number; bpp: number }[] = [];
    for (let i = 0; i < count; i++) {
      const at = g.off + 6 + i * 14;
      entries.push({
        at,
        width: b[at] || 256,
        height: b[at + 1] || 256,
        bpp: b.readUInt16LE(at + 6),
        bytes: b.readUInt32LE(at + 8),
        sizeField: at + 8,
        id: b.readUInt16LE(at + 12),
      });
    }
    return { g, count, entries };
  });
  // The complete group lists every icon image; the bogus IDI_MYICON group only
  // lists one. Prefer the group with the most entries, and require that it can
  // account for every RT_ICON resource of its language.
  const canonical = [...groupInfo].sort((a, c) => c.count - a.count)[0];
  if (canonical.count !== icons.length) {
    throw new Error(`icon group lists ${canonical.count} images but the exe has ${icons.length} RT_ICON resources`);
  }
  const canonicalIds = new Set(canonical.entries.map((e) => e.id));
  for (const icon of icons) {
    if (icon.lang !== canonical.g.lang || !canonicalIds.has(icon.id as number)) {
      throw new Error(`RT_ICON ${icon.id}/${icon.lang} is not listed by the icon group`);
    }
  }

  let changed = false;
  let groupEntries = 0;
  let groupsRedirected = 0;
  // 1. Correct bytesInRes in every group; each one must describe all sizes.
  for (const info of groupInfo) {
    if (info.count !== canonical.count) continue;
    for (const e of info.entries) {
      const icon = iconById.get(`${e.id}/${info.g.lang}`);
      if (!icon) throw new Error(`icon group entry ${e.id} has no RT_ICON resource`);
      if (e.bytes !== icon.size) {
        b.writeUInt32LE(icon.size, e.sizeField);
        changed = true;
      }
      groupEntries++;
    }
  }
  // 2. Point every incomplete group at the complete group's data.
  for (const info of groupInfo) {
    if (info.count === canonical.count) continue;
    const { g } = info;
    if (g.rva !== canonical.g.rva || g.size !== canonical.g.size) {
      b.writeUInt32LE(canonical.g.rva, g.dataEntry);
      b.writeUInt32LE(canonical.g.size, g.dataEntry + 4);
      groupsRedirected++;
      changed = true;
    }
  }
  // Sanity: every group's data entry now points at a complete icon list.
  for (const g of groups) {
    const off = rvaToOff(b.readUInt32LE(g.dataEntry));
    const size = b.readUInt32LE(g.dataEntry + 4);
    if (b.readUInt16LE(off + 2) !== 1 || b.readUInt16LE(off + 4) !== canonical.count || size !== 6 + canonical.count * 14) {
      throw new Error("icon group still incomplete after repair");
    }
  }
  if (changed) writeFileSync(exePath, b);
  return { groups: groups.length, groupEntries, groupsRedirected, changed };
}

if (import.meta.main) {
  const exePath = process.argv[2];
  if (!exePath) {
    console.error("usage: bun tools/fix-windows-icon.ts <path-to.exe>");
    process.exit(2);
  }
  const result = patchWindowsIcon(exePath);
  console.log(
    `windows icon: ${result.groups} group(s), ${result.groupEntries} entries checked, ` +
      `${result.groupsRedirected} group(s) redirected, ${result.changed ? "patched" : "already valid"}`,
  );
}
