// This script is deferred, so all responsive units are present before queuing.
(function loadAdSense() {
  const src = document.currentScript?.dataset.adsenseSrc;
  if (!src || location.hostname !== 'mcjoi.github.io') return;
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = src;
  document.head.appendChild(script);
  const queue = window.adsbygoogle = window.adsbygoogle || [];
  document.querySelectorAll('.ad-slot > ins.adsbygoogle').forEach(() => queue.push({}));
})();

(function() {
  const body = document.body;
  const menuBtn = document.querySelector('.menu-btn');
  const drawer = document.querySelector('.drawer');
  const overlay = document.querySelector('.drawer-overlay');
  const closeBtn = document.querySelector('.drawer-close');
  const desktop = window.matchMedia('(min-width: 960px)');
  const background = document.querySelectorAll('.appbar, main.page');

  function setOpen(open) {
    const modal = open && !desktop.matches;
    body.classList.toggle('drawer-open', modal);
    drawer.inert = !desktop.matches && !modal;
    menuBtn.setAttribute('aria-expanded', String(modal));
    background.forEach(el => { el.inert = modal; });
    if (modal) closeBtn.focus();
  }

  function closeDrawer() {
    if (!body.classList.contains('drawer-open')) return;
    setOpen(false);
    menuBtn.focus();
  }

  menuBtn.addEventListener('click', () => setOpen(true));
  closeBtn.addEventListener('click', closeDrawer);
  overlay.addEventListener('click', closeDrawer);
  drawer.addEventListener('click', event => {
    if (event.target.closest('a')) closeDrawer();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeDrawer();
  });
  desktop.addEventListener('change', () => setOpen(false));
  setOpen(false);
})();
    

(function() {
  let data = null;
  let dataPromise = null;
  const overlay = document.querySelector('.search-overlay');
  const dialog = document.querySelector('.search-dialog');
  const openBtn = document.querySelector('.search-btn');
  const closeBtn = document.querySelector('.search-close');
  const input = document.querySelector('.search-input');
  const results = document.querySelector('.search-results');
  if (!overlay || !dialog || !openBtn || !closeBtn || !input || !results) return;

  const loadData = () => {
    if (data) return Promise.resolve(data);
    if (!dataPromise) {
      dataPromise = fetch('\/index.json')
        .then(response => response.ok ? response.json() : [])
        .then(items => {
          data = Array.isArray(items) ? items : [];
          return data;
        })
        .catch(() => {
          data = [];
          return data;
        });
    }
    return dataPromise;
  };

  const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

  const open = () => {
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    loadData();
    setTimeout(() => input.focus(), 50);
  };
  const close = () => {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    input.value = '';
    results.innerHTML = '';
  };

  const render = (items) => {
    if (!items.length) {
      results.innerHTML = '<div class="search-empty">No results</div>';
      return;
    }
    results.innerHTML = items.map(item => (
      `<a class="search-item" href="${escapeHtml(item.url)}">
        <div class="search-item-title">${escapeHtml(item.title)}</div>
        <div class="search-item-excerpt">${escapeHtml(item.excerpt)}</div>
      </a>`
    )).join('');
  };

  const runSearch = (q) => {
    const query = q.trim().toLowerCase();
    if (!query) {
      results.innerHTML = '';
      return;
    }
    loadData().then((items) => {
      const matches = items.filter(item =>
        String(item.title || '').toLowerCase().includes(query) ||
        String(item.excerpt || '').toLowerCase().includes(query)
      );
      render(matches.slice(0, 50));
    });
  };

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  input.addEventListener('input', (e) => runSearch(e.target.value));
})();
    

(function() {
  const blocks = Array.from(document.querySelectorAll('.post-content pre'));
  if (!blocks.length) return;
  blocks.forEach((block, index) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'code-block collapsed';

    const header = document.createElement('div');
    header.className = 'code-block-header';

    const title = document.createElement('span');
    title.className = 'code-block-title';
    title.textContent = 'Code';

    const toggle = document.createElement('button');
    toggle.className = 'code-block-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'Show';

    const copy = document.createElement('button');
    copy.className = 'code-block-copy';
    copy.type = 'button';
    copy.setAttribute('aria-label', 'Copy code');
    copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H6a2 2 0 0 0-2 2v12h2V3h10V1zm3 4H10a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H10V7h9v14z"/></svg>';

    const actions = document.createElement('div');
    actions.className = 'code-block-actions';
    actions.appendChild(toggle);
    actions.appendChild(copy);

    header.appendChild(title);
    header.appendChild(actions);

    const body = document.createElement('div');
    body.className = 'code-block-body';
    body.appendChild(block.cloneNode(true));

    wrapper.appendChild(header);
    wrapper.appendChild(body);

    block.replaceWith(wrapper);

    const toggleBlock = () => {
      const isCollapsed = wrapper.classList.toggle('collapsed');
      toggle.setAttribute('aria-expanded', String(!isCollapsed));
      toggle.textContent = isCollapsed ? 'Show' : 'Hide';
    };

    const copyCode = async () => {
      const codeEl = wrapper.querySelector('pre code') || wrapper.querySelector('pre');
      if (!codeEl) return;
      const text = codeEl.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
        copy.classList.add('copied');
        setTimeout(() => {
          copy.classList.remove('copied');
        }, 1200);
      } catch (err) {
        copy.classList.add('failed');
        setTimeout(() => {
          copy.classList.remove('failed');
        }, 1200);
      }
    };

    header.addEventListener('click', (e) => {
      if (e.target === toggle || e.target === copy) return;
      toggleBlock();
    });

    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleBlock();
    });

    copy.addEventListener('click', (e) => {
      e.stopPropagation();
      copyCode();
    });
  });
})();
    
function setupGrids() {
  for (const grid of document.querySelectorAll('.grid[data-limit]')) {
    const more = grid.nextElementSibling;
    if (!more?.classList.contains('more-wrap')) continue;
    const cards = Array.from(grid.children);
    const size = Number(grid.dataset.limit);
    let limit = size;
    function show() {
      cards.forEach((card,i) => card.classList.toggle('hidden', i >= limit));
      more.classList.toggle('hidden', limit >= cards.length);
    }
    more.querySelector('button').addEventListener('click', () => {
      limit += size;
      show();
    });
    show();
  }
}
setupGrids();
document.addEventListener('gallery:ready', setupGrids, {once:true});
