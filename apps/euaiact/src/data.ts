// The Act's data files in public/data/euaiact/, which scripts/euaiact/bundle.py writes, and their shapes.

import { textPage } from '@torahmap/site';
import type { Loaded } from '@torahmap/kit/data/files.ts';

/** The Act's folder in public/data/. */
export const EUAIACT_DATA_DIR = textPage('euaiact').dataDir;

export const STRUCTURE_FILE = `${EUAIACT_DATA_DIR}/structure.json`;
export const TEXTS_FILE = `${EUAIACT_DATA_DIR}/texts.json`;
export const REFS_FILE = `${EUAIACT_DATA_DIR}/refs.json`;

/** Where a paragraph comes from: the Act as passed, or the 2026 amendment. */
export type Origin = 'B' | 'M1 inserted' | 'M1 replaced';

export interface ActCell {
  id: string;
  origin: Origin;
}

/** A plain paragraph, or a list: its lead-in (null when it has no sentence of its own) and its points. */
export type ActGroup =
  { kind: 'plain'; cell: ActCell } | { kind: 'list'; lead: ActCell | null; points: ActCell[] };

/** An article, or a part of an annex. */
export interface ActBlock {
  number: string;
  groups: ActGroup[];
}

/** A column of blocks; `runs` are separated by a section gap. `label` names a split chapter's section. */
interface ActColumn {
  label: string | null;
  runs: ActBlock[][];
}

interface ActChapter {
  number: string;
  columns: ActColumn[];
}

interface ActAnnex {
  number: string;
  blocks: ActBlock[];
}

export interface ActStructure {
  recitals: number;
  chapters: ActChapter[];
  annexes: ActAnnex[];
}

export type ActTexts = Readonly<Record<string, string>>;

/** [from, to]: a square cites an article, paragraph, point or whole annex ("Annex III"). */
export type ActRef = readonly [string, string];

export function structureFrom(loaded: Loaded): ActStructure {
  const structure = loaded.get(STRUCTURE_FILE) as ActStructure | undefined;
  if (!structure) throw new Error(`Could not load ${STRUCTURE_FILE}`);
  return structure;
}
