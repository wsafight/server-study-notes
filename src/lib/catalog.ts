import { getCollection } from 'astro:content';
import { GLOSSARY_BY_ID } from '../data/glossary';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const to = (path: string) => `${base}${path}`;

export const topics = [
  { slug: 'mysql', title: 'MySQL', summary: '索引、事务与 SQL 优化', icon: 'database' },
  { slug: 'linux', title: 'Linux', summary: 'CPU、内存与磁盘诊断', icon: 'setting' },
  { slug: 'network', title: '网络与 HTTP', summary: '从 DNS 到反向代理', icon: 'link' },
  { slug: 'reliability', title: '服务可靠性', summary: '超时、限流与事故响应', icon: 'approve-check-circle' },
  { slug: 'redis', title: 'Redis', summary: '缓存一致性与高可用', icon: 'server' },
  { slug: 'pgsql', title: 'PostgreSQL', summary: '查询规划、清理与恢复', icon: 'database' },
  { slug: 'duck', title: 'DuckDB', summary: '文件分析与引擎源码', icon: 'seti:db' },
] as const;

export function getStudyPages() {
  return getCollection('docs', ({ data }) => !data.draft && data.template !== 'splash');
}

export async function getCatalog() {
  const pages = await getStudyPages();
  const terms = new Set<string>();
  const quizzes = new Set<string>();
  const articles = pages.filter(page => page.id.includes('/'));
  for (const page of articles) {
    const source = (page.body ?? '').replace(/```[\s\S]*?```/g, '');
    for (const [, tag, id] of source.matchAll(/<(Term|PredictQuiz)\s+[^>]*?\bid=["']([^"']+)["']/g)) {
      if (tag === 'Term') {
        if (!GLOSSARY_BY_ID[id]) throw new Error(`${page.id}: 未定义术语 ${id}`);
        terms.add(id);
      } else {
        if (quizzes.has(id)) throw new Error(`重复的自测 ID：${id}`);
        quizzes.add(id);
      }
    }
  }
  const sections = topics.map(topic => ({
    ...topic,
    articles: articles.filter(page => page.id.startsWith(`${topic.slug}/`)),
  }));
  const activities = sections.flatMap(section => section.articles.flatMap(({ id, data }) =>
    (['lab', 'output'] as const).flatMap(kind => data[kind] ? [{
      kind, title: data[kind], topic: section.title, href: to(`/${id}/#${kind}`),
    }] : []),
  ));
  return {
    sections, activities, articleCount: articles.length,
    pages: Object.fromEntries(pages.map(page => [page.id, page.data.title])),
    totals: { labs: activities.filter(item => item.kind === 'lab').length, terms: terms.size, quizzes: quizzes.size },
  };
}
