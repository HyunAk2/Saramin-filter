const {JSDOM}=require('jsdom'),assert=require('assert');const S=require('../core.js');
const L=n=>`<a href="/zf_user/jobs/relay/view?view_type=list&amp;rec_idx=${n}&amp;x=1">j</a>`;
const d=new JSDOM(`<div class="item_recruit" value="1">${L(1)}</div><div class="item_recruit" value="2">${L(2)}</div>
<div id="rec-3" class="list_item">${L(3)}<div class="similar_recruit">${L(1)}</div></div>
<div id="rec-4" class="list_item">${L(4)}<ul class="similar_recruit"><li id="s">${L(1)}</li></ul></div>
<ul><li id="grand_link_1" class="item">${L(1)}</li><li id="p" class="option">${L(2)}</li><li id="q">${L(11)}</li></ul>`).window.document;
const hid=()=>[...d.querySelectorAll('.snf-applied')].map(e=>e.id||e.getAttribute('value')).join();
assert.equal(S.mark(d,new Set(['1'])),1);assert.equal(hid(),'1,s,grand_link_1');
S.mark(d,new Set(['2','4']));assert.equal(hid(),'2,rec-4,p');
S.mark(d,new Set(['2']),'2');console.log('ok',hid());
(async()=>{const pg=a=>new JSDOM(`<form id="list_search_form"></form><form id="list_form">${a.map(i=>`<div class="_apply_list" data-rec_idx="${i}"></div>`).join('')}</form>`).window.document;
const pages=[['5','4'],['3','2'],['1']];let n=0;const g=async u=>{n++;return pg(pages[/page\/(\d+)/.exec(u)[1]-1]||pages[0])};
assert.equal([...await S.collect(g,new Set(['9']),true)].join(),'5,4,3,2,1');assert.equal(n,4);n=0;
assert.equal((await S.collect(g,new Set(['4','3','2','1']),false)).size,5);assert.equal(n,2);
assert.equal(await S.collect(async()=>new JSDOM('x').window.document,new Set(),true),null);
assert(/start_date=2025-12-22&end_date=2026-12-22/.test(S.applyUrl(1,new Date(2026,11,22))));console.log('collect ok')})();

const M = (t, k) => S.matches(t, k);
assert(M('JAVA / ORACLE 개발자', 'java') && M('SpringBoot', 'java') && M('자바 개발', 'java'));
assert(!M('Javascript 개발자', 'java') && !M('자바라 생산직', 'java') && !M('백엔드/서버개발', 'java'));
assert(M('백엔드/서버개발', 'backend') && M('Java', 'backend') && !M('프론트엔드', 'backend') && M('프론트엔드', 'all'));
const q = new JSDOM(`<div id="rec-1" class="list_item"><div class="job_tit"><a>개발자</a></div><div class="job_sector"><span>웹개발</span><span>Java</span><span>JSP</span></div></div>
<div id="rec-2" class="list_item"><div class="job_tit"><a>디자이너</a></div></div><ul><li id="grand_link_3">Spring 개발</li><li id="menu">메뉴</li></ul>`).window.document;
assert.equal(S.filterTopic(q, 'java'), 2);
assert.deepEqual([...q.querySelectorAll('.snf-offtopic')].map(e => e.id), ['rec-2']);
assert(M('Java 백엔드 개발자', 'both') && M('서버개발 / Spring', 'both'));
assert(!M('백엔드/서버개발', 'both') && !M('SpringBoot', 'both') && !M('프론트엔드', 'both'));
assert.equal(S.filterTopic(q, 'both'), 0);
assert.equal(S.filterTopic(q, 'all'), 3);
console.log('topic ok');
