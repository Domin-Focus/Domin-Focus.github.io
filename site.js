const root = document.documentElement;
const bilingual = root.lang === 'zh-CN';
root.classList.add('js');
try {
  root.classList.toggle('dark', localStorage.getItem('theme') === 'dark');
  if (bilingual && localStorage.getItem('lang') === 'en') root.lang = 'en';
} catch { /* Reading preferences are optional. */ }

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

const text = (zh, en) => root.lang === 'en' ? en : zh;
const select = selector => document.querySelector(selector);

document.addEventListener('DOMContentLoaded', () => {
  // Keep clean URLs on GitHub Pages and allow opening the folder offline.
  if (location.protocol === 'file:') {
    for (const a of document.links) {
      if (a.protocol === 'file:' && a.pathname.endsWith('/')) a.pathname += 'index.html';
    }
  }
  const theme = select('.theme');
  function labelTheme() {
    theme.title = root.classList.contains('dark') ? text('切换至浅色', 'Use light theme') : text('切换至深色', 'Use dark theme');
    theme.setAttribute('aria-label', theme.title);
  }
  labelTheme();
  theme.onclick = () => {
    remember('theme', root.classList.toggle('dark') ? 'dark' : 'light');
    labelTheme();
  };
  function bindLanguage(onChange) {
    const button = select('.language');
    const label = () => { button.title = text('Switch to English', '切换至中文'); };
    label();
    button.onclick = () => {
      root.lang = text('en', 'zh-CN');
      remember('lang', text('zh', 'en'));
      label();
      labelTheme();
      onChange();
    };
  }
  if (!select('#posts')) {
    if (bilingual) {
      const title = () => { document.title = select(text('h1 .zh', 'h1 .en')).textContent + ' — Dominic Lee'; };
      title();
      bindLanguage(title);
    }
    const update = () => { select('.back-top').hidden = scrollY < 480; };
    addEventListener('scroll', update, { passive: true });
    update();
    return;
  }

  const pages = [...select('main').children];
  const posts = [...document.querySelectorAll('#posts .post')];
  const query = select('#query');
  const copy = select('.copy');
  const status = select('.social [role=status]');
  const title = document.title;
  let selectedTag = '';
  let messageTimer;

  copy.onclick = async () => {
    const url = select('link[rel=canonical]').href;
    clearTimeout(messageTimer);
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = text('已复制链接', 'Link copied');
    } catch {
      status.textContent = url;
    }
    messageTimer = setTimeout(() => { status.textContent = ''; }, 3500);
  };

  function showPosts(target, matches) {
    const container = select(target);
    container.replaceChildren(...matches.map(post => post.cloneNode(true)));
    if (!matches.length) container.textContent = text('没有找到相关文章。', 'No matching posts.');
  }

  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g, '-');
  function search() {
    const words = normalize(query.value).trim().split(/\s+/);
    showPosts('#search .results', posts.filter(post => {
      const content = normalize([post.textContent, post.dataset.subtitle, post.dataset.tags].join(' '));
      return words.every(word => content.includes(word));
    }));
  }
  query.addEventListener('input', search);

  function archive() {
    const years = select('.years');
    years.replaceChildren();
    let previous;
    for (const post of posts) {
      const date = post.querySelector('time');
      const year = date.dateTime.slice(0, 4);
      if (year !== previous) {
        const h2 = document.createElement('h2');
        h2.textContent = year;
        years.append(h2);
        previous = year;
      }
      const link = document.createElement('a');
      const headline = post.querySelector('h2 a');
      link.href = headline.href;
      link.className = 'entry';
      const name = headline.querySelector(text('.zh', '.en')) || headline;
      link.append(name.textContent, date.cloneNode(true));
      years.append(link);
    }
  }

  function tags() {
    const topics = select('.topics');
    const labels = new Set(posts.flatMap(post => post.dataset.tags.split(',')));
    topics.replaceChildren();
    for (const tag of labels) {
      const button = document.createElement('button');
      button.textContent = text(...tag.split('|'));
      button.onclick = () => {
        selectedTag = selectedTag === tag ? '' : tag;
        update();
      };
      button.dataset.tag = tag;
      topics.append(button);
    }
    function update() {
      for (const button of topics.children) button.setAttribute('aria-pressed', String(selectedTag === button.dataset.tag));
      showPosts('#tags .results', posts.filter(post => !selectedTag || post.dataset.tags.split(',').includes(selectedTag)));
    }
    update();
  }

  function render() {
    const hash = location.hash.slice(1);
    const target = ['focus', 'connect'].includes(hash) ? 'about' : hash;
    const view = pages.find(page => page.id === target) || select('#writing');
    for (const page of pages) page.hidden = page !== view;
    for (const link of document.querySelectorAll('nav a')) {
      if (link.hash === '#' + view.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    copy.title = text('复制主页链接', 'Copy homepage link');
    copy.setAttribute('aria-label', copy.title);
    const heading = view.querySelector('h1');
    const name = heading.querySelector(text('.zh', '.en')) || heading.firstChild;
    document.title = view.id === 'writing' ? title : name.textContent + ' — Dominic Lee';
    if (view.id === 'archive') archive();
    if (view.id === 'tags') tags();
    if (view.id === 'search') {
      query.placeholder = text('搜索标题、摘要或标签', 'Search titles, summaries or tags');
      search();
      query.focus({ preventScroll: true });
    }
    if (hash === 'focus' || hash === 'connect') document.getElementById(hash).scrollIntoView();
    else if (hash !== 'main') window.scrollTo(0, 0);
  }

  bindLanguage(() => {
    status.textContent = '';
    render();
  });
  addEventListener('hashchange', () => {
    if (location.hash !== '#main') render();
  });
  render();
});
