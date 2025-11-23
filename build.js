import fs from 'fs/promises';
import path from 'path';
import fm from 'gray-matter';
import { marked } from 'marked';

const root = process.cwd();
const POSTS = path.join(root, 'posts');
const DIST = path.join(root, 'dist');
const TEMPLATES = path.join(root, 'templates');
const STATIC = path.join(root, 'static');

await fs.rm(DIST, { recursive: true, force: true });
await fs.mkdir(DIST, { recursive: true });
await fs.mkdir(path.join(DIST, 'posts'), { recursive: true });

// copy static
try { await copyDir(STATIC, path.join(DIST, 'static')); } catch (_) {}

// copy css from templates
const templateFiles = await fs.readdir(TEMPLATES);
for (const f of templateFiles) {
  if (f.endsWith('.css')) {
    await fs.copyFile(
      path.join(TEMPLATES, f),
      path.join(DIST, f)
    );
  }
}

// now load templates
const tplPage = await fs.readFile(path.join(TEMPLATES, 'page.html'), 'utf8');
const tplIndex = await fs.readFile(path.join(TEMPLATES, 'index.html'), 'utf8');



// read posts
const files = (await fs.readdir(POSTS)).filter(f => f.endsWith('.md'));
const posts = [];
for (const file of files) {
  const raw = await fs.readFile(path.join(POSTS, file), 'utf8');
  const { data, content } = fm(raw);
  if (!data.title || !data.date) {
    console.warn('Post missing title or date:', file);
    continue;
  }
  const html = marked.parse(content);
  // slug: strip extension
  const slug = file.replace(/\.md$/, '');
  const outPath = path.join(DIST, 'posts', `${slug}.html`);
  

  const thumbHtml = data.thumbnail ? `<img src="${data.thumbnail}" alt="">` : '';

const page = replaceAll(tplPage, {
  title: escapeHtml(data.title),
  date: data.date,
  content: html,
  thumbnail: thumbHtml
});

  await fs.writeFile(outPath, page, 'utf8');

  posts.push({
    title: data.title,
    date: data.date,
    thumbnail: data.thumbnail || null,
    slug,
    excerpt: extractExcerpt(content)
  });

}


// render index posts list
const postsHtml = posts.map(p => {
  const thumb = p.thumbnail ? `<img src="./${p.thumbnail}" alt="">` : '';
  return `<article class="teaser">
    <a href="/posts/${p.slug}.html">
      ${thumb}
      <h2>${escapeHtml(p.title)}</h2>
      <p>${escapeHtml(p.excerpt)}</p>
    </a>
  </article>`;
}).join('\n');

const finalIndex = tplIndex.replace('{{posts}}', postsHtml);
await fs.writeFile(path.join(DIST, 'index.html'), finalIndex, 'utf8');


function replaceAll(template, map) {
  let out = template;
  for (const [key, value] of Object.entries(map)) {
    out = out.replaceAll(`{{${key}}}`, value);
  }
  return out;
}


function extractExcerpt(markdown) {
  const first = markdown.split(/\n\n/)[0] || '';
  return first.length > 160 ? first.slice(0, 157) + '...' : first;
}
function escapeHtml(s) {
  return (s || '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}


async function copyDir(src, dest) {
  const entries = await fs.readdir(src, { withFileTypes: true });
  await fs.mkdir(dest, { recursive: true });

  for (const e of entries) {
    const srcPath = path.join(src, e.name);
    const destPath = path.join(dest, e.name);
    if (e.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}





