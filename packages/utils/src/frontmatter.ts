/** The `key: value` lines of a Markdown file's opening `---` block. */
export function parseFrontmatter(md: string): Record<string, string> {
  const match = md.match(/^---\s*\n([\s\S]*?)\n---/);
  const fields: Record<string, string> = {};
  if (!match) return fields;
  for (const line of match[1].split('\n')) {
    const [key, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    if (key.trim() && value) fields[key.trim()] = value;
  }
  return fields;
}

/** The Markdown after its opening `---` block. */
export function stripFrontmatter(md: string): string {
  return md.replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, '');
}
