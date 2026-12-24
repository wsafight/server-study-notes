import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, 'src/content/docs');
const CONFIG_PATH = path.join(ROOT, 'astro.config.mjs');

function walkDocs(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDocs(full, out);
    } else if (entry.name.endsWith('.md') || entry.name.endsWith('.mdx')) {
      out.push(full);
    }
  }
  return out;
}

function toSlug(filePath) {
  const rel = path.relative(DOCS_DIR, filePath).replace(/\\/g, '/');
  const noExt = rel.replace(/\.(md|mdx)$/, '');
  if (noExt === 'index') return 'index';
  return noExt.replace(/\/index$/, '');
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { raw: null, body: content, data: {} };
  const raw = match[1];
  const data = {};
  for (const line of raw.split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].trim();
  }
  return { raw, body: content.slice(match[0].length), data };
}

function extractSidebarSlugs(configText) {
  const slugs = new Set();
  const itemsBlockRegex = /items:\s*\[([\s\S]*?)\]/g;
  let match;
  while ((match = itemsBlockRegex.exec(configText)) !== null) {
    const block = match[1];
    const strRegex = /"([a-z0-9/_-]+)"/g;
    let s;
    while ((s = strRegex.exec(block)) !== null) {
      if (!s[1].startsWith('/')) slugs.add(s[1]);
    }
  }
  return slugs;
}

const configText = fs.readFileSync(CONFIG_PATH, 'utf8');
const sidebarSlugs = extractSidebarSlugs(configText);
const docFiles = walkDocs(DOCS_DIR).sort();
const slugSet = new Set(docFiles.map(toSlug));

const errors = [];
const warnings = [];
const stats = {
  total: docFiles.length,
  mdxCount: 0,
  missingDescription: [],
  shortDocs: [],
  brokenLinks: [],
  missingImages: [],
};

for (const file of docFiles) {
  const rel = path.relative(ROOT, file);
  const slug = toSlug(file);
  const content = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.mdx')) stats.mdxCount += 1;

  const { raw, body, data } = parseFrontmatter(content);
  if (!raw) {
    errors.push(`[frontmatter] 缺少 frontmatter: ${rel}`);
    continue;
  }
  if (!data.title) {
    errors.push(`[frontmatter] 缺少 title: ${rel}`);
  }
  if (!data.description) {
    stats.missingDescription.push(rel);
    warnings.push(`[description] 缺少 description: ${rel}`);
  }

  const cleanBody = body.replace(/```[\s\S]*?```/g, '').trim();
  if (slug !== 'index' && cleanBody.length < 300) {
    stats.shortDocs.push({ rel, len: cleanBody.length });
  }

  if (slug !== 'index' && !sidebarSlugs.has(slug)) {
    errors.push(`[sidebar] 孤儿文档未加入 astro.config.mjs 侧边栏: ${slug} (${rel})`);
  }

  // Check relative links and local images (ignoring fenced code blocks)
  const withoutCode = body.replace(/```[\s\S]*?```/g, '');
  const linkRegex = /(!?)\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let lm;
  while ((lm = linkRegex.exec(withoutCode)) !== null) {
    const isImage = lm[1] === '!';
    const rawTarget = lm[2].split('#')[0].split('?')[0];
    if (
      !rawTarget ||
      rawTarget.startsWith('http://') ||
      rawTarget.startsWith('https://') ||
      rawTarget.startsWith('mailto:') ||
      rawTarget.startsWith('#')
    ) {
      continue;
    }
    if (isImage) {
      const imgPath = rawTarget.startsWith('/')
        ? path.join(ROOT, 'public', rawTarget)
        : path.resolve(path.dirname(file), rawTarget);
      if (!fs.existsSync(imgPath)) {
        stats.missingImages.push(`${rel} -> ${rawTarget}`);
        errors.push(`[image] 图片不存在: ${rel} -> ${rawTarget}`);
      }
    } else if (rawTarget.startsWith('./') || rawTarget.startsWith('../')) {
      const resolvedDir = path.basename(file).startsWith('index.')
        ? path.dirname(file)
        : path.dirname(file);
      const targetBase = path.resolve(resolvedDir, rawTarget);
      const relTarget = path.relative(DOCS_DIR, targetBase).replace(/\\/g, '/').replace(/\/$/, '').replace(/\.(md|mdx)$/, '');
      if (relTarget && !slugSet.has(relTarget) && !fs.existsSync(targetBase)) {
        // Starlight page URLs are directory-style: /topic/page/ so ../other resolves relative to page dir
        const fromPageDir = path.resolve(DOCS_DIR, slug, rawTarget);
        const relFromPage = path.relative(DOCS_DIR, fromPageDir).replace(/\\/g, '/').replace(/\/$/, '').replace(/\.(md|mdx)$/, '');
        if (!slugSet.has(relFromPage)) {
          stats.brokenLinks.push(`${rel} -> ${rawTarget}`);
          errors.push(`[link] 内部链接失效: ${rel} -> ${rawTarget}`);
        }
      }
    }
  }
}

for (const s of sidebarSlugs) {
  if (!slugSet.has(s)) {
    errors.push(`[sidebar] 侧边栏配置指向不存在的文档: ${s}`);
  }
}

console.log(`Checked ${stats.total} docs (${stats.mdxCount} MDX).`);
console.log(`Missing descriptions: ${stats.missingDescription.length}`);
console.log(`Short docs (<300 chars): ${stats.shortDocs.length}`);
if (stats.shortDocs.length > 0) {
  for (const d of stats.shortDocs) {
    console.log(`  - ${d.rel} (${d.len} chars)`);
  }
}
if (warnings.length > 0 && process.argv.includes('--verbose')) {
  console.log('\nWarnings:');
  for (const w of warnings) console.log(`  ${w}`);
}
if (errors.length > 0) {
  console.error(`\nFound ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log('Content verification passed.');
