// 가짜 사람인 목록 화면에 확장 프로그램을 띄우고, 체크 상자를 직접 눌러 본다
const { JSDOM } = require('jsdom');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const code = ['core.js', 'content.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
const wait = ms => new Promise(r => setTimeout(r, ms));

// 공고 1: Java 백엔드, 2: Spring (지원함), 3: 프론트엔드, 4: 서버개발(Java 아님), 5: 자바스크립트
const CARDS = [
  [1, 'Java 백엔드 개발자'],
  [2, 'Spring 개발자'],
  [3, '프론트엔드 React'],
  [4, '서버개발 Node.js'],
  [5, 'Javascript 개발']
].map(([n, t]) => `<div id="rec-${n}" class="list_item"><div class="job_tit"><a href="/zf_user/jobs/relay/view?rec_idx=${n}">${t}</a></div></div>`).join('');

const APPLIED_PAGE = '<form id="list_search_form"></form><form id="list_form"><div class="_apply_list" data-rec_idx="2"></div></form>';

async function open(store = {}) {
  const dom = new JSDOM(`<body>${CARDS}</body>`, {
    url: 'https://www.saramin.co.kr/zf_user/search/recruit?searchword=java',
    runScripts: 'outside-only'
  });
  const w = dom.window;
  w.chrome = { storage: { local: {
    get: async defaults => ({ ...defaults, ...store }),
    set: async values => { Object.assign(store, values); }
  } } };
  w.fetch = async () => ({ ok: true, text: async () => APPLIED_PAGE });
  w.eval(code.join(';\n')); // 크롬이 두 파일을 같은 공간에서 실행하는 것처럼
  await wait(150); // 지원 내역 읽기가 끝날 때까지

  const d = w.document;
  const panel = d.getElementById('snf-panel');
  const box = panel.querySelector('.snf-focus input');
  const buttons = [...panel.querySelectorAll('button')];
  return {
    d, store, box, buttons,
    bar: buttons[buttons.length - 1],
    // style.css와 같은 규칙으로 화면에 보이는 공고 번호를 고른다
    visible: () => [...d.querySelectorAll('.list_item')].filter(c =>
      !c.classList.contains('snf-offtopic') &&
      !(c.classList.contains('snf-applied') && !d.documentElement.classList.contains('snf-show'))
    ).map(c => c.id.slice(4)).join(),
    count: () => panel.querySelector('span').textContent,
    toggle(on) {
      box.checked = on;
      box.dispatchEvent(new w.Event('change'));
    }
  };
}

(async () => {
  // 1. 처음에는 체크가 꺼져 있고, 지원한 공고 2만 숨겨진다
  let p = await open();
  assert(p.box, '체크 상자가 있어야 한다');
  assert.equal(p.box.checked, false);
  assert.equal(p.box.parentElement.textContent, 'Java·Spring 공고만, 지원한 공고 숨기기');
  assert.equal(p.visible(), '1,3,4,5');
  console.log('처음 화면 ok');

  // 2. 지원한 공고를 보이게 바꾼 뒤 체크하면, Java·Spring 공고만 남고 지원한 공고는 다시 숨는다
  p.bar.click();
  assert.equal(p.visible(), '1,2,3,4,5');
  p.toggle(true);
  assert.equal(p.visible(), '1', '백엔드라는 말이 없어도 Java면 남고, 자바스크립트와 지원한 Spring 공고는 숨는다');
  assert.equal(p.count(), '남은 공고 1개');
  assert(p.buttons.every(b => b.disabled), '체크 중에는 다른 버튼을 누를 수 없다');
  assert(p.bar.textContent.startsWith('지원한 공고 1개 숨김'));
  assert(!p.bar.textContent.includes('눌러서'));
  assert.equal(p.store.focus, true, '체크 상태를 저장한다');
  console.log('체크 켜기 ok');

  // 3. 체크를 풀면 원래 상태(전체 직무, 지원한 공고 보이기)로 돌아간다
  p.toggle(false);
  assert.equal(p.visible(), '1,2,3,4,5');
  assert(p.buttons.every(b => !b.disabled));
  assert.equal(p.store.focus, false);
  console.log('체크 끄기 ok');

  // 4. 백엔드 버튼을 고른 상태에서 체크했다 풀면 백엔드 필터로 돌아간다
  p.bar.click(); // 지원한 공고 다시 숨김
  p.buttons[1].click(); // 백엔드
  assert.equal(p.visible(), '1,4');
  p.toggle(true);
  assert.equal(p.visible(), '1');
  p.toggle(false);
  assert.equal(p.visible(), '1,4');
  assert.equal(p.buttons[1].getAttribute('aria-pressed'), 'true');
  console.log('원래 직무로 돌아가기 ok');

  // 5. 다시 열어도 체크 상태가 유지된다
  p = await open({ focus: true });
  assert.equal(p.box.checked, true);
  assert.equal(p.visible(), '1');
  console.log('저장된 체크 상태 ok');

  // 6. 페이지를 넘겨 새 공고가 붙어도 체크 조건이 적용된다
  p.d.body.insertAdjacentHTML('beforeend',
    '<div id="rec-6" class="list_item"><div class="job_tit"><a href="/zf_user/jobs/relay/view?rec_idx=6">자바 개발</a></div></div>' +
    '<div id="rec-7" class="list_item"><div class="job_tit"><a href="/zf_user/jobs/relay/view?rec_idx=7">디자이너</a></div></div>');
  await wait(200);
  assert.equal(p.visible(), '1,6');
  console.log('새로 붙은 공고 ok');

  console.log('content 테스트 모두 통과');
})().catch(e => { console.error(e); process.exit(1); });
