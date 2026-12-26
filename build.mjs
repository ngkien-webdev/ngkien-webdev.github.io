import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./', import.meta.url));
const profileDir = resolve(root, process.env.PROFILE_DIR ?? '../profile');
const config = JSON.parse(await readFile(resolve(profileDir, 'config.json'), 'utf8'));
let data;
try {
  data = JSON.parse(await readFile(resolve(profileDir, 'data/github.json'), 'utf8'));
  assert.equal(data.username.toLowerCase(), config.username.toLowerCase());
  assert.equal(data.sample, undefined);
  assert.ok(data.calendar.length && Array.isArray(data.languages));
  for (const key of ['contributions', 'commits', 'pullRequests', 'issues', 'stars', 'repos', 'followers']) {
    assert.ok(Number.isSafeInteger(data.totals[key]) && data.totals[key] >= 0, key);
  }
} catch (error) {
  if (error.code !== 'ENOENT' || !process.argv.includes('--preview')) throw error;
}

const escape = (value) => String(value).replace(/[&<>"']/gu, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const safeLink = (value) => {
  const link = new URL(value);
  if (!['https:', 'mailto:'].includes(link.protocol)) throw new Error('Unsupported link protocol.');
  return escape(link.href);
};
const number = new Intl.NumberFormat('vi-VN');
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'UTC' });
const moment = (day) => new Date(day + 'T00:00:00Z');
const dayTime = (day) => moment(day).getTime();
const dayMs = 86_400_000;
const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18 18 6M7 6h11v11"/></svg>';
const arrowDown = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15m-6-6 6 6 6-6"/></svg>';
const github = safeLink('https://github.com/' + config.username);
const projects = {
  momoapp: {
    title: 'Ghép Mảnh',
    description: 'Ứng dụng AI hỗ trợ nhận diện và điều tra tin nhắn lừa đảo tài chính tại Việt Nam.',
    icon: '<path d="M12 2 3 6v5c0 5 4 8 9 11 5-3 9-6 9-11V6l-9-4Z"/><path d="m8 12 3 3 5-6"/>',
  },
  'shadow-wolf': {
    title: 'Shadow Wolf',
    description: 'Bảng xếp hạng và công cụ quản lý đội hình cho bang hội Shadow Wolf.',
    icon: '<path d="M3 20h18M5 16v-5m7 5V4m7 12V8"/>',
  },
  'quan-tri-huit': {
    title: 'Quản trị hồ sơ HUIT',
    description: 'Dashboard theo dõi và duyệt hồ sơ sinh viên gửi về HUIT.',
    icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
  },
  'dynamic-qr-server': {
    title: 'Dynamic QR Server',
    description: 'Máy chủ Flask gọn nhẹ để xử lý mã QR động.',
    icon: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h-3zm3 3h4v4h-4z"/>',
  },
};

function projectCards() {
  return config.projects.map((repo) => {
    const project = projects[repo.name.toLowerCase()] ?? {
      title: repo.name, description: repo.description, icon: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6"/>',
    };
    return `<a class="project" href="${safeLink(repo.url)}">
      <div class="project-top"><span class="project-icon"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${project.icon}</svg></span>
      <span class="project-arrow">${arrow}</span></div>
      <h3>${escape(project.title)}</h3>
      <p>${escape(project.description)}</p>
      <div class="tags"><span class="tag language">${escape(repo.language)}</span>${repo.tags.map((tag) => `<span class="tag">${escape(tag)}</span>`).join('')}</div>
    </a>`;
  }).join('\n');
}

function streaks(days) {
  let run = 0;
  let longest = 0;
  let previous = -Infinity;
  for (const day of days) {
    const time = dayTime(day.date);
    run = day.count ? (time - previous === dayMs ? run + 1 : 1) : 0;
    longest = Math.max(longest, run);
    previous = time;
  }
  let current = 0;
  let expected = dayTime(days.at(-1).date);
  for (const day of [...days].reverse()) {
    const time = dayTime(day.date);
    if (!current && time === expected && !day.count && day === days.at(-1)) {
      expected -= dayMs;
      continue;
    }
    if (!day.count || time !== expected) break;
    current++;
    expected -= dayMs;
  }
  return { current, longest };
}

function activityGraph(days) {
  const firstDay = moment(days[0].date);
  const origin = firstDay.getTime() - firstDay.getUTCDay() * dayMs;
  const months = [];
  let lastMonth = -1;
  let lastMonthColumn = -4;
  const cells = days.map(({ date: day, count, level }) => {
    const current = moment(day);
    const offset = Math.round((current.getTime() - origin) / dayMs);
    const column = Math.floor(offset / 7);
    if (current.getUTCMonth() !== lastMonth && column - lastMonthColumn >= 2) {
      months.push(`<text x="${column * 15}" y="13">T${current.getUTCMonth() + 1}</text>`);
      lastMonth = current.getUTCMonth();
      lastMonthColumn = column;
    }
    const shade = Number.isInteger(level) && level >= 0 && level <= 4 ? level : 0;
    return `<rect class="level-${shade}" x="${column * 15}" y="${25 + (offset % 7) * 15}" width="12" height="12" rx="2"><title>${number.format(count)} đóng góp · ${date.format(current)}</title></rect>`;
  }).join('');
  const width = (Math.floor((dayTime(days.at(-1).date) - origin) / (7 * dayMs)) + 1) * 15;
  return `<svg class="activity-graph" viewBox="0 0 ${width} 130" role="img" aria-labelledby="calendar-title">
    <title id="calendar-title">Lịch đóng góp từ ${date.format(firstDay)} đến ${date.format(moment(days.at(-1).date))}</title>
    ${months.join('')}${cells}</svg>`;
}

function languagesPanel(languages) {
  const ordered = [...languages].filter(({ bytes }) => bytes > 0).sort((a, b) => b.bytes - a.bytes);
  const total = ordered.reduce((sum, { bytes }) => sum + bytes, 0);
  const shown = ordered.slice(0, 5);
  if (ordered.length > 5) shown.push({ name: 'Khác', bytes: ordered.slice(5).reduce((sum, { bytes }) => sum + bytes, 0) });
  if (!total) return '';
  const percent = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });
  return `<div class="activity-panel language-panel"><h3>Ngôn ngữ</h3>
    <div class="lang-track" aria-hidden="true">${shown.map(({ bytes }, index) => `<span class="lang-${index}" style="--portion:${(bytes / total * 100).toFixed(4)}%"></span>`).join('')}</div>
    <ul class="lang-legend">${shown.map(({ name, bytes }, index) => `<li><i class="lang-${index}"></i><span>${escape(name)}</span><small>${percent.format(bytes / total)}</small></li>`).join('')}</ul>
  </div>`;
}

function activity() {
  if (!data) return '<p class="activity-panel">Số liệu sẽ hiển thị sau khi đồng bộ với GitHub.</p>';
  const days = [...data.calendar].sort((a, b) => a.date.localeCompare(b.date));
  const { current, longest } = streaks(days);
  const cards = [['contributions', 'Đóng góp'], ['commits', 'Commits'], ['pullRequests', 'Pull requests'], ['stars', 'Sao nhận được']];
  return `<dl class="metrics">${cards.map(([key, label]) =>
    `<div class="stat"><dt>${label}</dt><dd>${number.format(data.totals[key])}</dd></div>`).join('')}</dl>
    <div class="activity-panel calendar-panel">
      <header><div><h3>Lịch đóng góp</h3><p>${date.format(moment(days[0].date))} – ${date.format(moment(days.at(-1).date))}</p></div>
      <div class="streaks"><span>Hiện tại <strong>${number.format(current)} ngày</strong></span><span>Dài nhất <strong>${number.format(longest)} ngày</strong></span></div></header>
      ${activityGraph(days)}
      <div class="graph-legend"><span>Ít</span>${[0, 1, 2, 3, 4].map((level) => `<i class="level-${level}"></i>`).join('')}<span>Nhiều</span></div>
    </div>
    <div class="activity-details">${languagesPanel(data.languages)}<div class="activity-panel activity-totals"><h3>Hồ sơ công khai</h3>
      <dl><div><dt>Kho mã</dt><dd>${number.format(data.totals.repos)}</dd></div><div><dt>Issues</dt><dd>${number.format(data.totals.issues)}</dd></div><div><dt>Người theo dõi</dt><dd>${number.format(data.totals.followers)}</dd></div></dl>
    </div></div>`;
}

const title = escape(config.name);
const siteUrl = safeLink('https://' + config.username + '.github.io/');
const contacts = config.links.filter(({ url }) => url).map(({ name, url }) =>
  `<a href="${safeLink(url)}">${escape(name)} ${arrow}</a>`).join('');
const description = 'Portfolio của ' + config.name + ' · ứng dụng AI, dashboard và hoạt động mã nguồn trên GitHub.';

const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0a1423">
  <meta name="description" content="${escape(description)}">
  <meta property="og:title" content="${title} · Portfolio">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:image" content="${siteUrl}chibi.jpg">
  <link rel="canonical" href="${siteUrl}">
  <link rel="icon" href="mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="style.css">
  <title>${title} · Portfolio</title>
</head>
<body>
  <a class="skip" href="#main">Đến nội dung</a>
  <header class="topbar"><div class="shell nav">
    <a class="brand" href="#home"><img src="mark.svg" width="27" height="27" alt="">${title}</a>
    <nav aria-label="Điều hướng chính"><a href="#projects">Dự án</a><a href="#activity">GitHub</a><a href="#contact">Liên hệ</a></nav>
    <a class="profile-link" href="${github}">Hồ sơ GitHub ${arrow}</a>
  </div></header>
  <main id="main">
    <section id="home" class="shell hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <p class="role"><span></span> Web Developer <b>·</b> Việt Nam</p>
        <h1 id="hero-title">${title}</h1>
        <p class="hero-summary">Ứng dụng AI và dashboard<br class="wide"> cho những bài toán thực tế.</p>
        <div class="actions"><a class="button primary" href="#projects">Xem dự án ${arrowDown}</a><a class="button secondary" href="${github}">GitHub ${arrow}</a></div>
      </div>
      <figure class="hero-art">
        <img src="chibi.jpg" width="960" height="960" fetchpriority="high" alt="Minh họa chibi toàn cảnh Ngọc Kiên đứng thuyết trình cạnh màn chiếu, trước khán giả.">
        <figcaption><span class="caption-dot"></span> Thuyết trình nghiên cứu <span class="caption-kind">Minh họa chibi</span></figcaption>
      </figure>
    </section>
    <section id="projects" class="shell section" aria-labelledby="projects-title">
      <div class="section-intro"><h2 id="projects-title">Dự án nổi bật</h2><a href="${github}?tab=repositories">Tất cả kho mã ${arrow}</a></div>
      <div class="projects">${projectCards()}</div>
    </section>
    <section id="activity" class="shell section" aria-labelledby="activity-title">
      <div class="section-intro"><div><h2 id="activity-title">Hoạt động GitHub</h2><p>Số liệu công khai, đồng bộ hằng ngày.</p></div></div>
      ${activity()}
    </section>
    <section class="shell section stack-section" aria-labelledby="tools-title"><h2 id="tools-title">Công nghệ sử dụng</h2>
      <ul class="stack">${config.stack.map(({ name }) => `<li>${escape(name)}</li>`).join('')}</ul>
    </section>
  </main>
  <footer id="contact"><div class="shell footer">
    <div><a class="brand" href="#home"><img src="mark.svg" width="27" height="27" alt="">${title}</a><p>Kết nối với mình</p></div>
    <nav aria-label="Liên hệ">${contacts}</nav>
  </div></footer>
</body>
</html>`;

const out = resolve(root, 'dist');
await mkdir(out, { recursive: true });
await Promise.all([
  writeFile(resolve(out, 'index.html'), html + '\n'),
  copyFile(resolve(root, 'style.css'), resolve(out, 'style.css')),
  copyFile(resolve(root, 'mark.svg'), resolve(out, 'mark.svg')),
  copyFile(resolve(profileDir, '..', config.photo.path), resolve(out, 'chibi.jpg')),
]);
console.log(`Portfolio built for ${config.username} ${data ? 'with public GitHub data' : '(preview without metrics)'}.`);
