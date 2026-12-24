import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'parse5';

const files = new Set(readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => relative('dist', join(entry.parentPath, entry.name)).replaceAll('\\', '/')));
const pages = new Map();
const errors = [];

for (const file of files) {
  if (!file.endsWith('.html')) continue;
  const ids = new Set();
  const links = [];
  let canonical;
  function visit(node) {
    if (node.attrs?.length) {
      const attrs = Object.fromEntries(node.attrs.map(attr => [attr.name, attr.value]));
      if (attrs.id) {
        if (ids.has(attrs.id)) errors.push(`${file}: 重复 ID ${attrs.id}`);
        ids.add(attrs.id);
      }
      if (attrs.rel === 'canonical') canonical = attrs.href;
      if (attrs.href && (node.tagName === 'a' || ['icon', 'stylesheet', 'preload', 'modulepreload'].includes(attrs.rel))) {
        links.push(attrs.href);
      }
      if (attrs.src && ['img', 'script', 'source'].includes(node.tagName)) links.push(attrs.src);
    }
    node.childNodes?.forEach(visit);
  }
  visit(parse(readFileSync(`dist/${file}`, 'utf8')));
  pages.set(file, { ids, links, canonical });
}

const base = new URL(pages.get('index.html').canonical);
if (!base.pathname.endsWith('/')) base.pathname += '/';
for (const [file, page] of pages) {
  const source = new URL(file.replace(/index\.html$/, ''), base);
  for (const link of page.links) {
    const url = new URL(link, source);
    if (url.origin !== base.origin) continue;
    const relative = decodeURIComponent(url.pathname.slice(base.pathname.length));
    const target = url.pathname.endsWith('/') ? `${relative}index.html` : relative;
    const anchor = decodeURIComponent(url.hash.slice(1));
    if (!url.pathname.startsWith(base.pathname) || !files.has(target)) {
      errors.push(`${file} → ${link}：目标不存在`);
    } else if (anchor && pages.has(target) && !pages.get(target).ids.has(anchor)) {
      errors.push(`${file} → ${link}：锚点不存在`);
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`已校验 ${pages.size} 个 HTML 页面的站内链接、静态资源和锚点。`);
}
