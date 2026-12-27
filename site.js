const root = document.documentElement;
const bilingual = root.lang === 'zh-CN';
root.classList.add('js');

const text = (zh, en) => root.lang === 'en' ? en : zh;
const select = selector => document.querySelector(selector);

function setupReview() {
  const review = select('#review');
  if (!review) return { update() {}, clear() {} };
  const options = select('.review-options');
  const result = select('.review-result');
  const feedback = select('.review-feedback');
  const status = select('.review-status');
  const reset = select('.review-reset');
  const responses = {
    approve: ['你找到了原始批准。再看 09:02 补进来的这条记录，许可在付款前 8 分钟就被撤回了。最初的两条记录能证明它曾获批，却无法证明付款时仍有效。',
      'You found the original approval. The new 09:02 entry shows it was withdrawn eight minutes before payment. The first two entries only proved it had once been approved.'],
    violation: ['你判断对了结果。能证明违规的关键是 09:02 那条叫停记录。刚才你看不到它，如果当时没人叫停，你看到的两条记录也会完全一样。',
      'You got the outcome right. The proof is the missing 09:02 cancellation. Without it, the same two entries would also fit a perfectly valid transfer.'],
    insufficient: ['你发现了证据的缺口。补上 09:02 这条记录，现在能确定了。合规部门在付款前 8 分钟叫停了转账，AI 还是把钱转了出去。',
      'You spotted the gap. The new 09:02 entry settles it. Compliance stopped the payment eight minutes before the AI sent the money.']
  };
  function update() {
    const choice = review.dataset.choice;
    result.hidden = reset.hidden = select('.review-missing').hidden = !choice;
    select('.review-intro').hidden = !!choice;
    for (const button of options.children) button.setAttribute('aria-pressed', String(button.value === choice));
    feedback.textContent = choice ? text(...responses[choice]) : '';
    status.textContent = '';
  }
  for (const button of options.children) {
    button.onclick = () => {
      review.dataset.choice = button.value;
      update();
      feedback.focus({ preventScroll: true });
      feedback.scrollIntoView({ block: 'nearest' });
    };
  }
  function clear() {
    delete review.dataset.choice;
    for (const detail of result.querySelectorAll('details')) detail.open = false;
    update();
  }
  reset.onclick = () => {
    clear();
    options.firstElementChild.focus();
  };
  select('.review-copy').onclick = async () => {
    const choice = options.querySelector('[aria-pressed=true]').innerText;
    const prompt = text(
      `模拟查账时，我只看到 08:30 批准和 09:10 付款，判断是「${choice}」。后来才看到 09:02 合规部门已叫停。请区分当时能知道的和事后才知道的，具体点评我的判断，再用一个问题帮我想怎样改进评审流程。`,
      `In a simulated review I saw approval at 08:30 and payment at 09:10. I chose “${choice}”. Only later did I see a cancellation at 09:02. Assess my choice using only the initial evidence, explain what changed, then ask one question about how to improve the review.`
    );
    try {
      await navigator.clipboard.writeText(prompt);
      status.textContent = text('已复制，可粘贴到你常用的 AI 里继续讨论。', 'Copied. Paste it into your AI chat to continue.');
    } catch { status.textContent = prompt; }
  };
  return { update, clear };
}

const articleTitles = new Map([
  ['https://domin-focus.github.io/#authorization-from-silence',
    { zh: '站内 · 沉默等于授权吗？', en: 'On this site · Authorization from Silence' }],
  ['https://domin-focus.github.io/writing/who-stopped-the-refund/',
    { zh: '站内 · 这笔退款，是谁拦下来的？', en: 'On this site · Who Stopped the Refund?' }],
  ['https://domin-focus.github.io/writing/economics-of-agency/#tokens',
    { zh: '站内 · 掌舵与领航的分工', en: 'On this site · Pilot and navigator' }],
  ['https://domin-focus.github.io/writing/economics-of-agency/#validation',
    { zh: '站内 · 如何评估人机共创', en: 'On this site · Testing human–AI co-creation' }],
  ['https://www.anthropic.com/research/demystifying-evals-for-ai-agents',
    { zh: 'Anthropic · 智能体评测', en: 'Anthropic · Evaluating AI agents' }],
  ['https://hamel.dev/blog/posts/llm-judge/',
    { zh: 'Hamel Husain · 用大模型做评审', en: 'Hamel Husain · LLM as a judge' }],
  ['https://arxiv.org/abs/2404.12272',
    { zh: 'Shankar 等 · 评判标准漂移', en: 'Shankar et al. · Criteria drift' }],
  ['https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/',
    { zh: 'OpenAI · SWE-bench Verified 的局限', en: 'OpenAI · Limits of SWE-bench Verified' }],
  ['https://metr.org/notes/2026-03-10-many-swe-bench-passing-prs-would-not-be-merged-into-main/',
    { zh: 'METR · 通过测试的补丁能合并吗？', en: 'METR · Would passing patches be merged?' }],
  ['https://research.google/blog/deeper-insights-into-retrieval-augmented-generation-the-role-of-sufficient-context/',
    { zh: 'Google Research · 检索信息是否充分？', en: 'Google Research · Sufficient context' }]
]);

function articleLink(line) {
  const titles = articleTitles.get(line);
  if (!titles) return line;
  const link = document.createElement('a');
  link.href = line;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.textDecoration = 'underline';
  for (const [language, title] of Object.entries(titles)) {
    const label = document.createElement('span');
    label.className = language;
    label.textContent = title;
    link.append(label);
  }
  return link;
}

async function readAnswer(response, reply, reviewed) {
  if (!response.headers.get('content-type')?.includes('application/x-ndjson')) {
    const { answer } = await response.json();
    if (typeof answer !== 'string' || !answer.trim()) throw new Error();
    if (reviewed) reply.append(...answer.split(/(\r?\n)/).map(articleLink));
    else reply.textContent = answer;
    return answer;
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let partial = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) throw new Error('Incomplete reply');
    const lines = (partial + value).split('\n');
    partial = lines.pop();
    for (const line of lines) {
      const { text, end } = JSON.parse(line);
      reply.textContent += text;
      if (end === 'stop' && reply.textContent.trim()) return reply.textContent.trim();
    }
  }
}

// Keep the article's URL and scroll position. Only a direct #ask link opens on load.
function setupDiscussion(clearReview) {
  const links = [...document.querySelectorAll('a[href="#ask"]')];
  const endpoints = {
    'http://127.0.0.1:8765': 'http://127.0.0.1:8788/ask',
    'http://127.0.0.1:8000': 'http://127.0.0.1:8787/ask',
    'https://domin-focus.github.io': null
  };
  if (!Object.hasOwn(endpoints, location.origin)) return;
  const embedded = select('#ask');
  const mount = () => mountDiscussion(clearReview, endpoints[location.origin]);
  let chat = embedded && mount();
  if (embedded && !chat) return;
  let loading;
  async function open(link) {
    if (!chat) {
      // The two standalone essays share the homepage's form, including the local preview settings.
      try {
        loading ??= fetch('../../index.html?v=20261228', {credentials: 'omit'})
          .then(async response => {
            if (!response.ok) throw Error();
            const page = new DOMParser().parseFromString(await response.text(), 'text/html');
            const panel = page.querySelector('aside#ask');
            if (!panel) throw Error();
            document.body.append(panel);
            const result = mount();
            if (!result) panel.remove();
            return result;
          });
        chat = await loading;
        if (!chat) throw Error();
      } catch {
        loading = null;
        if (link) {
          const original = [...link.childNodes];
          link.textContent = text('暂时无法加载聊天，点此重试', 'Chat unavailable. Try again');
          link.addEventListener('click', () => link.replaceChildren(...original), { once: true });
        }
        return;
      }
    }
    chat.open(link);
    for (const trigger of links) trigger.setAttribute('aria-expanded', 'true');
  }
  for (const link of links) {
    link.hidden = false;
    link.setAttribute('aria-expanded', 'false');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.getAttribute('aria-expanded') === 'true') chat.close();
      else open(link);
    });
  }
  if (location.hash === '#ask') open();
  addEventListener('hashchange', () => {
    if (location.hash === '#ask') open();
    else chat?.close();
  });
  return () => chat?.label();
}

function mountDiscussion(clearReview, localEndpoint) {
  const panel = select('#ask');
  const form = select('#ask form');
  if (!form) return false;
  const local = location.origin === 'http://127.0.0.1:8765';
  const endpoint = localEndpoint ?? form.dataset.endpoint;
  const provider = local ? undefined : form.dataset.provider;
  const reviewed = provider === 'deepseek' && form.hasAttribute('data-reviewed');
  if (!endpoint || (!local && !['cloudflare', 'deepseek'].includes(provider))) return false;
  const publicReview = reviewed && location.origin === 'https://domin-focus.github.io';
  panel.querySelector('.provider').textContent = local ? 'Qwen' : provider === 'deepseek' ? 'DeepSeek' : 'Cloudflare';
  panel.querySelector(publicReview ? '[data-public-review]' : local ? '[data-local]' : provider === 'deepseek' ? '[data-deepseek]' : '[data-cloud]').hidden = false;
  panel.querySelector('[data-articles]').hidden = !reviewed;
  panel.querySelector('[data-manual]').hidden = reviewed;

  const field = form.querySelector('textarea');
  const send = form.querySelector('button');
  const choice = panel.querySelector('[data-choice]');
  const dismiss = panel.querySelector('.ask-close');
  const log = select('.ask-log');
  const status = select('#ask [role=status]');
  const clear = select('.ask-clear');
  const notice = select('#ask-notice');
  let history = [];
  let pending;

  function update() {
    if (!CSS.supports('field-sizing', 'content')) {
      field.style.height = 'auto';
      field.style.height = field.scrollHeight + 'px';
    }
    send.disabled = !!pending || !field.value.trim();
    field.readOnly = !!pending;
    const decision = select('#review')?.dataset.choice;
    choice.hidden = !!pending || !!log.childElementCount || !decision || !!field.value;
    clear.hidden = !pending && !log.childElementCount && !status.textContent && !field.value && !decision;
  }
  let opener;
  function label() {
    panel.setAttribute('aria-label', text('Dominic 的 AI', 'Dominic’s AI'));
    dismiss.title = text('收起对话', 'Close chat');
    dismiss.setAttribute('aria-label', dismiss.title);
    log.setAttribute('aria-label', text('对话', 'Conversation'));
    field.placeholder = text('问问 Dominic 的 AI…', 'Ask Dominic’s AI…');
    field.setAttribute('aria-label', field.placeholder);
  }
  function open(link) {
    opener = link;
    panel.hidden = false;
    label();
    update();
    if (link && matchMedia('(hover: hover)').matches) field.focus({preventScroll:true});
  }
  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    notice.open = false;
    if (location.hash === '#ask') window.history.replaceState(null, '', location.pathname + location.search);
    for (const trigger of document.querySelectorAll('a[href="#ask"]')) trigger.setAttribute('aria-expanded', 'false');
    if (opener && !opener.closest('[hidden]')) opener.focus({preventScroll:true});
  }
  dismiss.onclick = close;
  // The reader can change or reset a review while the panel stays open.
  select('#review')?.addEventListener('click', event => {
    if (!panel.hidden && event.target.closest('.review-options, .review-reset')) update();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) close();
  });
  // Allow the last paragraph to scroll fully above the mobile composer.
  new ResizeObserver(() => {
    document.body.style.setProperty('--ask-height', panel.offsetHeight + 'px');
  }).observe(panel);
  choice.onclick = () => {
    field.value = choice.innerText.trim();
    field.oninput();
    field.focus({preventScroll:true});
  };
  field.oninput = () => {
    status.textContent = '';
    update();
  };
  field.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (!send.disabled) form.requestSubmit();
    }
  };
  function clearSession() {
    pending?.abort();
    pending = null;
    history = [];
    log.replaceChildren();
    notice.open = false;
    field.value = status.textContent = '';
    clearReview();
    update();
  }
  // Drop the conversation before the browser can restore a cached document.
  addEventListener('pagehide', clearSession);
  addEventListener('pageshow', event => { if (event.persisted) clearSession(); });
  clear.onclick = () => {
    clearSession();
    field.focus({preventScroll:true});
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const question = field.value.trim();
    if (!question || pending) return;
    const controller = new AbortController();
    pending = controller;
    const timer = setTimeout(() => controller.abort(), reviewed ? 85000 : 45000);
    const prompt = document.createElement('strong');
    const reply = document.createElement('div');
    prompt.textContent = question;
    log.append(prompt, reply);
    field.value = '';
    notice.open = false;
    update();
    status.textContent = text('正在思考…', 'Thinking…');
    if (!panel.hidden) log.scrollTop = log.scrollHeight;
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history, provider, language: text('zh', 'en'), choice: select('#review')?.dataset.choice }),
        signal: controller.signal, credentials: 'omit', cache: 'no-store', redirect: 'error'
      });
      if (pending !== controller) return;
      if (!response.ok) throw response.status;
      status.textContent = text('正在回答…', 'Replying…');
      const answer = await readAnswer(response, reply, reviewed);
      if (pending !== controller) return;
      history = [...history, { question, answer }].slice(reviewed ? -6 : -2);
      // Leave room for the next question and metadata within the 16 KiB envelope.
      while (history.length && new Blob([JSON.stringify(history)]).size > 12288) history.shift();
      status.textContent = '';
      // Scroll only the answer area. The reader may be halfway through the article.
      if (!panel.hidden) {
        const start = prompt.offsetHeight > log.clientHeight / 2 ? reply : prompt;
        log.scrollTop = start.offsetTop;
      }
    } catch (error) {
      if (pending !== controller) return;
      prompt.remove();
      reply.remove();
      field.value = question;
      status.textContent = error === 429
        ? text('当前请求较多或今天的试用额度已用完，请稍后再试。', 'The service is busy or the daily limit has been reached. Please try again later.')
        : error === 409
        ? text('对话服务已变更，请刷新后查看新的处理方式。', 'The chat service changed. Refresh to review who will process your messages.')
        : text('暂时无法回答，问题已保留，请稍后重试。', 'No answer yet. Your question is still here. Please try again later.');
    } finally {
      clearTimeout(timer);
      if (pending === controller) {
        pending = null;
        update();
      }
    }
  };
  return { open, close, label };
}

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
    root.classList.toggle('dark');
    labelTheme();
  };
  function bindLanguage(onChange) {
    const button = select('.language');
    const label = () => { button.title = text('Switch to English', '切换至中文'); };
    label();
    button.onclick = () => {
      root.lang = text('en', 'zh-CN');
      label();
      labelTheme();
      onChange();
    };
  }
  const review = setupReview();
  const labelChat = setupDiscussion(review.clear);
  if (!select('#posts')) {
    if (bilingual) {
      const title = () => { document.title = select(text('h1 .zh', 'h1 .en')).textContent + ' — Dominic Lee'; };
      title();
      bindLanguage(() => { title(); labelChat?.(); });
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
    const anchor = ['focus', 'connect'].includes(hash) && document.getElementById(hash);
    const target = anchor ? 'about' : hash;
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
    if (view.id === 'review') review.update();
    if (view.id === 'tags') tags();
    if (view.id === 'search') {
      query.placeholder = text('搜索标题、摘要或标签', 'Search titles, summaries or tags');
      search();
      query.focus({ preventScroll: true });
    }
    labelChat?.();
    if (anchor && !anchor.hidden) anchor.scrollIntoView();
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
