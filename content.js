(async () => {
  // 지원 내역, 마이페이지, 로그인 화면에서는 아무것도 숨기지 않는다
  if (/^\/zf_user\/(persons|member|auth|resume)(\/|$)/.test(location.pathname)) return;

  const FULL_EVERY = 12 * 60 * 60 * 1000; // 지원 취소까지 반영하는 전체 새로고침
  const QUICK_EVERY = 20 * 1000;          // 방금 지원한 공고만 확인
  const currentId = SNF.recIdx(location.search);
  const saved = await chrome.storage.local.get({ ids: [], fullAt: 0, quickAt: 0, show: false, topic: 'all', focus: false });
  let applied = new Set(saved.ids);
  let { fullAt, quickAt, show, topic, focus } = saved;
  let state = '';
  let syncing = false;

  const panel = document.createElement('div');
  panel.id = 'snf-panel';

  // 체크하면 백엔드이면서 Java·Spring인 공고만 남기고, 지원한 공고는 항상 숨긴다
  const focusBox = document.createElement('input');
  focusBox.type = 'checkbox';
  focusBox.checked = focus;
  focusBox.addEventListener('change', () => {
    focus = focusBox.checked;
    chrome.storage.local.set({ focus });
    render();
  });
  const focusLabel = document.createElement('label');
  focusLabel.className = 'snf-focus';
  focusLabel.append(focusBox, '백엔드 Java·Spring만, 지원한 공고 숨기기');
  panel.append(focusLabel);
  const button = () => {
    const b = document.createElement('button');
    b.type = 'button';
    panel.append(b);
    return b;
  };

  const topics = Object.entries({ all: '전체', backend: '백엔드', java: 'Java·Spring' }).map(([key, label]) => {
    const b = button();
    b.textContent = label;
    b.addEventListener('click', () => {
      topic = key;
      chrome.storage.local.set({ topic });
      render();
    });
    return [key, b];
  });
  const count = document.createElement('span');
  const find = document.createElement('a');
  find.href = '/zf_user/search/recruit?searchword=' + encodeURIComponent('백엔드 java spring') + '&recruitPageCount=100';
  find.textContent = '백엔드 Java Spring 검색';
  panel.append(count, find);

  const bar = button();
  bar.addEventListener('click', () => {
    show = !show;
    chrome.storage.local.set({ show });
    render();
  });
  document.body.append(panel);

  function render() {
    const n = SNF.mark(document, applied, currentId);
    const showNow = show && !focus;
    document.documentElement.classList.toggle('snf-show', showNow);
    const left = `남은 공고 ${SNF.filterTopic(document, focus ? 'both' : topic)}개`;
    if (count.textContent !== left) count.textContent = left;
    topics.forEach(([key, b]) => {
      b.setAttribute('aria-pressed', !focus && key === topic);
      b.disabled = focus;
    });
    bar.disabled = focus;
    const text = state || (showNow ? `지원한 공고 ${n}개 표시 중 · 눌러서 숨기기` : `지원한 공고 ${n}개 숨김` + (focus ? '' : ' · 눌러서 보기'));
    if (bar.textContent !== text) bar.textContent = text;
  }

  async function getDoc(url) {
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return new DOMParser().parseFromString(await res.text(), 'text/html');
  }

  async function sync() {
    const now = Date.now();
    const full = now - fullAt > FULL_EVERY;
    if (syncing || (!full && now - quickAt < QUICK_EVERY)) return;
    syncing = true;
    if (full) { state = '지원 내역을 읽는 중…'; render(); }
    try {
      const ids = await SNF.collect(getDoc, applied, full);
      if (ids) {
        applied = ids;
        quickAt = now;
        if (full) fullAt = now;
        state = '';
      } else {
        applied = new Set();
        fullAt = quickAt = 0;
        state = '사람인에 로그인하면 지원한 공고를 숨깁니다';
      }
      await chrome.storage.local.set({ ids: [...applied], fullAt, quickAt });
    } catch (e) {
      console.warn('[미지원 공고만 보기]', e);
      state = '지원 내역을 읽지 못했습니다 · 새로고침해 주세요';
    }
    syncing = false;
    render();
  }

  render();
  let timer;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(render, 100);
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('focus', sync);
  sync();
})();
