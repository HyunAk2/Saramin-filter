(async () => {
  // 지원 내역, 마이페이지, 로그인 화면에서는 아무것도 숨기지 않는다
  if (/^\/zf_user\/(persons|member|auth|resume)(\/|$)/.test(location.pathname)) return;

  const FULL_EVERY = 12 * 60 * 60 * 1000; // 지원 취소까지 반영하는 전체 새로고침
  const QUICK_EVERY = 20 * 1000;          // 방금 지원한 공고만 확인
  const currentId = SNF.recIdx(location.search);
  const saved = await chrome.storage.local.get({ ids: [], fullAt: 0, quickAt: 0, show: false });
  let applied = new Set(saved.ids);
  let { fullAt, quickAt, show } = saved;
  let state = '';
  let syncing = false;

  const bar = document.createElement('button');
  bar.id = 'snf-bar';
  bar.type = 'button';
  bar.addEventListener('click', () => {
    show = !show;
    chrome.storage.local.set({ show });
    render();
  });
  document.body.append(bar);

  function render() {
    const n = SNF.mark(document, applied, currentId);
    document.documentElement.classList.toggle('snf-show', show);
    const text = state || (show ? `지원한 공고 ${n}개 표시 중 · 눌러서 숨기기` : `지원한 공고 ${n}개 숨김 · 눌러서 보기`);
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
