// v26 관리자 앱 「첫 삽 현장용」 — 반장·관리자만 쓰는 "오늘 TBM 나누기" (QR·링크 만들기)
// 근로자 앱(index.html)은 이 파일을 불러오지 않음 → 근로자 화면에는 QR 만들기가 없음.
// 서버가 없어서 진짜 접근 제한은 아님: 관리자 앱 주소(lead/)를 아는 사람은 누구나 열 수 있음 (docs/오늘TBM_설계.md 10절)
// 근거: 고용노동부 「작업 전 안전점검회의(TBM) 가이드」(2023.2, sources.json tbmg-2023) — 리더가 TBM 전에 전달 사항 준비(10·20쪽),
//       당일 주제 3개 이내(5쪽), 결과 기록(18쪽)
export function makeLead(c) {
  const { h, t, ic, T0, app, deep, deepBack, setBack, sayBtn, tap, toast, UI, saveUI, dayStr, today, fmtDay, scene, zoneName, tbmItems, tbmView,
    zoneGrid, basisChips, pair, ensurePairs, copyText, cleanMemo, cleanSite, logoMark, langPage, TBM_MEMO_MAX, TBM_FOCUS_MAX, TBM_SITE_MAX } = c;
  const b64e = (s) => { let x = ''; for (const ch of new TextEncoder().encode(s)) x += String.fromCharCode(ch); return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  // 근로자 앱 주소: 관리자 앱은 <base href="../"> 라서 './' 가 근로자 앱(저장소 최상위)
  const workerURL = () => new URL('./', document.baseURI).href;
  function tbmLink(o) {
    const q = new URLSearchParams({ d: o.day.replace(/-/g, ''), z: o.ids.join('.') });
    if (o.focus.length) q.set('f', o.focus.join('.'));
    if (o.memo) q.set('m', b64e(o.memo));
    if (o.site) q.set('s', b64e(o.site));
    return workerURL() + '#tbm?' + q.toString();
  }
  async function qrInto(box, url) {
    try {
      const { qrcode } = await import('../../vendor/qrcode.js');
      const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
      box.dataset.n = String(qr.getModuleCount());
    } catch { box.append(h('p', { class: 'small' }, url)); }
  }
  const zoneTags = (ids) => h('span', { class: 'tbmd-zs' }, ids.map((id) => h('span', { class: 'tbmd-z' }, `${scene(id).no}. ${zoneName(scene(id))}`)));

  // 첫 화면: 현장 이름 → 오늘 일할 곳 → (다음) 중점 위험·메모 → QR
  function home() {
    document.querySelector('.fbar')?.remove(); document.body.classList.remove('has-fbar');
    document.body.classList.add('deep', 'lead-app');
    app().innerHTML = '';
    setBack('exit');
    const v = h('main', { id: 'view', class: 'deepview view-in lead-home' });
    app().append(h('header', { class: 'top deep' },
      h('span', { class: 'lead-mark', 'aria-hidden': 'true', html: logoMark({ size: 34 }) }), h('h1', { class: 'ttl' }, t('lead.app')),
      h('button', { class: 'btn tbmd-lang', id: 'leadLang', 'aria-label': t('i18n.pick'), onclick: () => { tap(); langPage(() => home()); } }, ic('globe', { size: 20 })),
      sayBtn()), v);
    window.scrollTo(0, 0);
    const site = h('input', { id: 'leadSite', class: 'lead-site-in', type: 'text', maxlength: String(TBM_SITE_MAX), dir: 'auto', autocomplete: 'off', placeholder: t('lead.sitePh') });
    site.value = UI.leadSite || '';
    site.addEventListener('input', () => { UI.leadSite = cleanSite(site.value); saveUI(); });
    const pick = new Set((UI.leadZones || []).filter((id) => scene(id) && id !== 'tbm'));
    const next = h('button', { class: 'btn primary big', id: 'leadNext', disabled: pick.size ? null : true, 'aria-label': t('lead.next'),
      onclick: () => {
        const ids = [...grid.querySelectorAll('[data-scene]')].map((b) => b.dataset.scene).filter((id) => pick.has(id));
        UI.leadZones = ids; UI.leadSite = cleanSite(site.value); saveUI(); tap(); tbmLead(ids);
      } }, ic('star'), h('span', {}, t('lead.next')), ic('next'));
    const grid = zoneGrid(pick, () => { next.disabled = !pick.size; });
    // 처음 온 근로자에게 근로자 앱(첫 삽) 알려 주기 — 본래 목적(현장에 들어가기 전에 위험 미리 배우기)으로 이어 줌
    const abox = h('div', { class: 'tbmd-qr', id: 'leadAppQR', role: 'img', 'aria-label': t('lead.appQR'), hidden: true });
    const abtn = h('button', { class: 'btn big', id: 'leadAppBtn', 'aria-expanded': 'false',
      onclick: () => { tap(); const on = abox.hidden; abox.hidden = !on; abtn.setAttribute('aria-expanded', String(on)); if (on && !abox.firstChild) qrInto(abox, workerURL()); } },
      ic('learn', { size: 22 }), h('span', {}, t('lead.appQR')));
    v.dataset.say = t('lead.sub');
    v.append(
      h('p', { class: 'tbmd-lead' }, t('lead.sub')),
      h('h2', { class: 'sec' }, ic('site', { size: 22 }), h('label', { for: 'leadSite' }, t('lead.site'))), site,
      h('p', { class: 'small lead-note' }, t('lead.siteNote')),
      h('h2', { class: 'sec' }, ic('map', { size: 22 }), h('span', {}, t('tbmd.pick'))), grid, next,
      h('section', { class: 'lead-app-sec' }, abtn, abox, h('p', { class: 'small' }, t('lead.appQRSub'))),
      h('p', { class: 'small lead-limit', role: 'note' }, ic('warn', { size: 16 }), ' ', t('lead.limit')));
  }

  // 중점 위험(3개까지)·메모 고르기
  function tbmLead(ids) {
    const v = deep(t('tbmd.lead'));
    deepBack(() => home());
    const day = dayStr(), items = tbmItems(ids), siteName = cleanSite(UI.leadSite);
    const prev = UI.tbmLead?.day === day && UI.tbmLead.ids?.join() === ids.join() ? UI.tbmLead : null;
    const focus = new Set((prev?.focus || []).filter((id) => items.some((x) => x.z.id === id)));
    v.dataset.say = t('tbmd.leadSub');
    Promise.all(['tbm', ...ids].map(ensurePairs)).then(() => v.querySelectorAll('.sc-pic').forEach((el) => { el.innerHTML = pair(el.dataset.pic); }));
    const hint = h('p', { class: 'small tbmd-fhint t-num', 'aria-live': 'polite' }), btns = [];
    const upd = () => { hint.textContent = t('tbmd.focusHint', { k: focus.size }); for (const b of btns) { const on = focus.has(b.dataset.id); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); b.disabled = !on && focus.size >= TBM_FOCUS_MAX; } };
    const list = h('ul', { class: 'tbmd-flist' }, items.map(({ sc, z }) => {
      const b = h('button', { class: 'tbmd-f', 'data-id': z.id, 'aria-pressed': 'false', 'aria-label': `${sc.no}. ${zoneName(sc)}: ${T0(z.line)}`,
        onclick: () => { if (focus.has(z.id)) focus.delete(z.id); else if (focus.size < TBM_FOCUS_MAX) focus.add(z.id); tap(); upd(); } },
        h('span', { class: 'sc-fig bad' }, h('span', { class: 'sc-pic', 'data-pic': z.bad, html: pair(z.bad) })),
        h('span', { class: 'tbmd-f-t' }, h('small', {}, `${sc.no}. ${zoneName(sc)}`), h('b', {}, T0(z.line))),
        h('span', { class: 'tz-ck', 'aria-hidden': 'true' }, ic('check', { size: 18 })));
      btns.push(b); return h('li', {}, b);
    }));
    const memo = h('textarea', { id: 'tbmdMemo', class: 'tbmd-memo-in', maxlength: String(TBM_MEMO_MAX), rows: '3', dir: 'auto', placeholder: t('tbmd.memoPh'), 'aria-label': t('tbmd.memo') });
    memo.value = prev?.memo || '';
    const cnt = h('small', { class: 't-num tbmd-mcnt' }), mc = () => { cnt.textContent = `${memo.value.length} / ${TBM_MEMO_MAX}`; };
    memo.addEventListener('input', mc); mc();
    const q1 = h('div', { class: 'basis-quote', hidden: true });
    v.append(
      h('div', { class: 'tbmd-head' }, h('b', {}, today()), siteName ? h('b', { class: 'tbmd-site', dir: 'auto' }, siteName) : null, zoneTags(ids)),
      h('p', { class: 'tbmd-lead' }, t('tbmd.leadSub')),
      h('h2', { class: 'sec' }, ic('star', { size: 22 }), h('span', {}, t('tbmd.focus'))), h('div', { class: 'tbmd-fh' }, hint, basisChips(['tbmg-2023'], q1)), q1, list,
      h('h2', { class: 'sec' }, ic('edit', { size: 22 }), h('label', { for: 'tbmdMemo' }, t('tbmd.memo'))), memo, cnt,
      h('p', { class: 'small tbmd-mnote' }, ic('warn', { size: 16 }), ' ', t('tbmd.memoNote')),
      h('button', { class: 'btn primary big', id: 'tbmdMake', 'aria-label': t('tbmd.make'),
        onclick: () => { const o = { day, ids, focus: items.map((x) => x.z.id).filter((id) => focus.has(id)), memo: cleanMemo(memo.value), site: siteName }; UI.tbmLead = o; saveUI(); tap(); tbmShare(o); } },
        ic('together'), h('span', {}, t('tbmd.make')), ic('next')));
    upd();
  }

  // QR·링크·기록
  async function tbmShare(o) {
    const v = deep(t('tbmd.lead'));
    deepBack(() => tbmLead(o.ids));
    const url = tbmLink(o), items = tbmItems(o.ids), fz = items.filter((x) => o.focus.includes(x.z.id));
    const order = [...fz, ...items.filter((x) => !o.focus.includes(x.z.id))];
    const box = h('div', { class: 'tbmd-qr', id: 'tbmdQR', role: 'img', 'aria-label': t('tbmd.qrTitle') });
    const now = new Date(), when = `${fmtDay(o.day)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const recRows = [[t('lead.site'), o.site || t('tbmd.none')], [t('tbmd.recWhen'), when], [t('tbmd.recZones'), o.ids.map((id) => `${scene(id).no}. ${zoneName(scene(id))}`).join(', ')],
      [t('tbmd.recFocus'), fz.length ? fz.map((x, k) => `${k + 1}) ${T0(x.z.line)}`).join('\n') : t('tbmd.none')], [t('tbmd.memoTag'), o.memo || t('tbmd.none')]];
    const recTxt = [`[${t('tbmd.rec')}]`, ...recRows.map(([k, x]) => `${k}: ${x}`), t('tbmd.recAll', { n: items.length })].join('\n');
    const q2 = h('div', { class: 'basis-quote', hidden: true });
    const title = o.site ? `${o.site} · ${t('tbmd.from')}` : t('tbmd.from');
    v.dataset.say = `${t('tbmd.qrTitle')}. ${t('tbmd.qrHow')}`;
    v.append(
      o.site ? h('p', { class: 'tbmd-head' }, h('b', { class: 'tbmd-site', dir: 'auto' }, o.site)) : null,
      h('h2', { class: 'sec' }, ic('together', { size: 22 }), h('span', {}, t('tbmd.qrTitle'))), box,
      h('p', { class: 'small tbmd-qhow' }, t('tbmd.qrHow')),
      h('div', { class: 'nav2 tbmd-qacts' },
        navigator.share ? h('button', { class: 'btn primary', id: 'tbmdSend', onclick: () => { tap(); navigator.share({ title, url }).catch(() => {}); } }, ic('chat'), h('span', {}, t('tbmd.send'))) : null,
        h('button', { class: 'btn', id: 'tbmdCopy', onclick: async () => { tap(); if (await copyText(url)) toast(t('tbmd.copied')); else prompt('', url); } }, ic('note'), h('span', {}, t('tbmd.copy')))),
      h('button', { class: 'btn big tbm-open', id: 'tbmdPresent', 'aria-label': t('tbmd.present'), onclick: () => tbmView(null, order) }, ic('eye', { size: 22 }), h('span', {}, t('tbmd.present'))),
      h('section', { class: 'tbmd-rec', id: 'tbmdRec' }, h('h2', { class: 'sec' }, ic('cert', { size: 22 }), h('span', {}, t('tbmd.rec')), basisChips(['tbmg-2023'], q2)), q2,
        h('dl', {}, recRows.flatMap(([k, x]) => [h('dt', {}, k), h('dd', { dir: 'auto' }, x)])), h('p', { class: 'tbmd-recall t-num' }, t('tbmd.recAll', { n: items.length })),
        h('p', { class: 'small' }, t('tbmd.recNote')),
        h('button', { class: 'btn', id: 'tbmdRecCopy', onclick: async () => { tap(); if (await copyText(recTxt)) toast(t('tbmd.copied')); } }, ic('note'), h('span', {}, t('tbmd.recCopy')))));
    await qrInto(box, url);
  }
  return { home, tbmLead, tbmShare, tbmLink, workerURL };
}
