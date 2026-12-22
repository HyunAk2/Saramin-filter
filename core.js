// 화면 구조에 의존하는 부분만 모아 둔 파일
const SNF = {
  CARD: '.item_recruit, .list_item, li',

  recIdx(url) {
    const m = /[?&]rec_idx=(\d+)/.exec(url || '');
    return m ? m[1] : null;
  },

  // 최근 1년 지원 내역 주소 (최근에 지원한 순서, 한 번에 100건)
  applyUrl(page, now = new Date()) {
    const f = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    const from = new Date(now);
    from.setFullYear(from.getFullYear() - 1);
    return `/zf_user/persons/apply-status-list/page/${page}?pageCount=100&search_period=12` +
      `&start_date=${f(from)}&end_date=${f(now)}&read_status=tot&order_type=apply_reg`;
  },

  // 지원 내역 화면에서 공고 번호를 읽는다. 로그인이 안 되어 있으면 null
  parseApplied(doc) {
    if (!doc.querySelector('#list_search_form')) return null;
    return [...doc.querySelectorAll('#list_form ._apply_list')].map(r => r.dataset.rec_idx).filter(Boolean);
  },

  // full이면 전부 새로 읽고, 아니면 known에 없는 최근 지원만 더한다. 로그인이 안 되어 있으면 null
  async collect(getDoc, known, full) {
    const ids = new Set(full ? [] : known);
    for (let page = 1; page <= 50; page++) {
      const found = SNF.parseApplied(await getDoc(SNF.applyUrl(page)));
      if (!found) return null;
      const before = ids.size;
      found.forEach(id => ids.add(id));
      // 마지막 쪽을 넘기면 사람인이 첫 쪽을 다시 보여 주므로, 새 번호가 없으면 끝이다
      if (ids.size === before) break;
    }
    return ids;
  },

  // 카드 자체에 적힌 공고 번호 (없으면 null)
  ownId(card) {
    if (card.matches('.item_recruit')) return card.getAttribute('value');
    const m = /(?:^rec-|_link_)(\d+)$/.exec(card.id);
    return m ? m[1] : null;
  },

  // 직무 필터. '자바라', '자바스크립트', '스프링쿨러'는 제외한다
  TOPICS: {
    java: /(^|[^a-z])java(?!\s*script)|자바(?!라|\s*스크립트)|spring|스프링(?!쿨러)|(^|[^a-z])(jsp|jpa)([^a-z]|$)|전자정부/i,
    backend: /백\s*엔드|back[\s-]*end|서버\s*개발/i
  },

  matches(text, topic) {
    if (topic === 'java') return SNF.TOPICS.java.test(text);
    if (topic === 'backend') return SNF.TOPICS.backend.test(text) || SNF.TOPICS.java.test(text);
    if (topic === 'both') return SNF.TOPICS.backend.test(text) && SNF.TOPICS.java.test(text);
    return true;
  },

  // 제목과 직무 태그. 붙어 있는 태그가 한 단어로 읽히지 않게 띄어 쓴다
  cardText(card) {
    const parts = card.querySelectorAll('.job_tit a, .job_sector');
    const out = [];
    const walk = n => n.nodeType === 3 ? out.push(n.data) : n.childNodes.forEach(walk);
    (parts.length ? parts : [card]).forEach(walk);
    return out.map(t => t.trim()).filter(Boolean).join(' ');
  },

  // 고른 직무가 아닌 공고 카드를 숨기고, 화면에 남은 공고 수를 돌려준다
  filterTopic(root, topic) {
    const left = new Set();
    root.querySelectorAll('.item_recruit, .list_item, li[id*="_link_"]').forEach(card => {
      const id = SNF.ownId(card);
      if (!id) return;
      const ok = SNF.matches(SNF.cardText(card), topic);
      card.classList.toggle('snf-offtopic', !ok);
      if (ok && !card.classList.contains('snf-applied')) left.add(id);
    });
    return left.size;
  },

  // applied에 있는 공고의 카드에 표시를 붙이고, 숨긴 공고 수를 돌려준다
  mark(root, applied, currentId) {
    root.querySelectorAll('.snf-applied').forEach(c => {
      const id = c.dataset.snfId;
      if (!applied.has(id)) c.classList.remove('snf-applied');
    });
    root.querySelectorAll('a[href*="rec_idx="]').forEach(a => {
      const id = SNF.recIdx(a.getAttribute('href'));
      if (!id || id === currentId || !applied.has(id)) return;
      const card = a.closest(SNF.CARD);
      if (!card) return;
      const own = SNF.ownId(card);
      if (own && own !== id) return; // 카드 안의 '비슷한 공고' 링크
      card.dataset.snfId = id;
      card.classList.add('snf-applied');
    });
    return new Set([...root.querySelectorAll('.snf-applied')].map(c => c.dataset.snfId)).size;
  }
};
if (typeof module !== 'undefined') module.exports = SNF;
