/** Strip .md/.mdx extension from content collection IDs for clean URLs */
export function cleanSlug(id: string): string {
  return id.replace(/\/index\.mdx?$/, '').replace(/\.mdx?$/, '');
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const MD_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** A description may hold [text](url) links. Plain text for meta tags, RSS and cards: links become their text. */
export function descText(md: string): string {
  return md.replace(MD_LINK, '$1');
}

/** The same description as HTML for the article header: escaped, with [text](url) as real links (http(s) or site paths only). */
export function descHtml(md: string): string {
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let out = '';
  let last = 0;
  for (const m of md.matchAll(MD_LINK)) {
    out += esc(md.slice(last, m.index));
    const url = m[2];
    out += /^(https?:\/\/|\/)/.test(url) ? `<a href="${esc(url)}">${esc(m[1])}</a>` : esc(m[0]);
    last = m.index! + m[0].length;
  }
  return out + esc(md.slice(last));
}
