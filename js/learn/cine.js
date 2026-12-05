// 첫 삽 v23.6 — 처음 실행 인트로 영상 (약 8초, 건너뛰기 가능)
// 3D 현장을 미리 렌더링한 그림(assets/scenes/…)으로 카메라가 움직이는 것처럼 연출 — WebGL·추가 파일 없이 바로 재생.
//  ① 현장 전체로 다가가며 "내일은 첫 출근"  ② 구역 깃발이 차례로 켜짐 "구역 7곳 · 위험 28곳"
//  ③ 위험한 모습에 경고 표시 → 안전 테이프가 지나가며 안전한 모습으로  ④ 로고가 떨어지며 흙먼지·화면 흔들림
// 동작 줄이기면 재생하지 않음. 색은 tokens.css 토큰만.
export function playCine(ctx) {
  const { h, t, logoMark } = ctx;
  const PRE = ctx.PRE || {}, SC = ctx.SC, map = PRE.map;
  // ③ 장면: 매달린 짐 아래로 지나감(3-1) → 통제선 밖으로 돌아감 — 검수 끝난 실사 그림이 있으면 그것, 없으면 3D 그림
  const p0 = PRE.zones?.lifting?.pairs?.['3-1'] || PRE.zones?.floor?.pairs?.['1-1'];
  const pair = p0 && { ...p0, ...(p0.real ? { bad: p0.real.bad, good: p0.real.good } : {}) };
  if (!map || !pair) return Promise.resolve(false);
  const zones = SC.scenes.length, haz = SC.scenes.reduce((a, s) => a + s.hazards.length, 0);
  const f = pair.meta?.diff || pair.meta?.focus || { x: 50, y: 50 };
  const m = pair.meta?.marks?.[0] || f; // 경고 표시 자리(3-1: 매달린 짐)
  const W = map.w || 1080, H = map.h || 1220;
  const short = (id) => t('short.' + id);

  return new Promise((resolve) => {
    const pins = (map.pins || []).slice(0, zones).map((p, k) => h('span', { class: 'cn-pin', style: `left:${p.x}%;top:${p.y}%;--k:${k}` },
      h('b', {}, String(k)), h('i', {}, short(SC.scenes[k].id))));
    const shot1 = h('div', { class: 'cn-shot s1' }, h('div', { class: 'cn-stage', style: `aspect-ratio:${W}/${H};--ar:${W / H}` }, h('img', { src: map.img, alt: '' }), ...pins));
    const shot3 = h('div', { class: 'cn-shot s3' }, h('img', { class: 'cn-blur', src: pair.bad, alt: '' }),
      h('div', { class: 'cn-frame', style: `--fx:${f.x}%;--fy:${f.y}%;--mx:${m.x}%;--my:${m.y}%` },
        h('img', { class: 'cn-bad', src: pair.bad, alt: '' }), h('img', { class: 'cn-good', src: pair.good, alt: '' }),
        h('span', { class: 'cn-beam' }), h('span', { class: 'cn-warn' }, '!'), h('span', { class: 'cn-ok' }, '✓'), h('span', { class: 'cn-tape' })));
    const dust = Array.from({ length: 14 }, (_, k) => h('span', { class: 'cn-dust', style: `--a:${(k * 360) / 14}deg;--d:${60 + (k % 4) * 22}px;--s:${6 + (k % 3) * 4}px` }));
    const shot4 = h('div', { class: 'cn-shot s4' },
      h('div', { class: 'cn-logo' }, h('span', { class: 'cn-mark', html: logoMark({ size: 104 }) }), ...dust),
      h('div', { class: 'cn-name' }, ...[...t('app.name')].map((c, k) => h('span', { style: `--k:${k}` }, c))),
      h('p', { class: 'cn-sub' }, t('title.sub')),
      h('div', { class: 'cn-steps' }, ['f1', 'f2', 'f3'].map((k, i) => h('span', { style: `--k:${i}` }, t('title.' + k)))));
    const cap = h('div', { class: 'cn-cap', 'aria-live': 'polite' });
    const skip = h('button', { class: 'cn-skip', id: 'cnSkip' }, h('span', {}, t('cine.skip')), h('b', { 'aria-hidden': 'true' }, '▶▶'));
    const el = h('div', { id: 'cine', class: 'cine', role: 'dialog', 'aria-label': t('app.name') },
      h('div', { class: 'cn-bar top' }), shot1, shot3, shot4, h('div', { class: 'cn-wipe' }), h('div', { class: 'cn-vig' }), cap, h('div', { class: 'cn-bar bot' }), skip);
    document.body.append(el);

    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const say = (txt, cls = '') => { cap.className = 'cn-cap ' + cls; cap.textContent = ''; void cap.offsetWidth; cap.textContent = txt; cap.classList.add('on'); };
    const scene = (k) => { el.dataset.s = k; };
    const wipe = () => { el.classList.remove('wiping'); void el.offsetWidth; el.classList.add('wiping'); };
    let over = false;
    const end = () => { if (over) return; over = true; timers.forEach(clearTimeout); el.classList.add('out'); setTimeout(() => el.remove(), 500); window.__cine = { done: true }; resolve(true); };
    // 건너뛰기 = 바로 로고 장면으로, 로고 장면에서 한 번 더 누르면 끝
    const toLogo = () => { timers.forEach(clearTimeout); timers.length = 0; wipe(); at(250, () => { scene(4); cap.classList.remove('on'); }); at(2300, end); };
    skip.addEventListener('click', (e) => { e.stopPropagation(); ctx.tap?.(); el.dataset.s === '4' ? end() : toLogo(); });
    el.addEventListener('click', () => { if (el.dataset.s === '4') end(); });

    requestAnimationFrame(() => el.classList.add('in'));
    scene(1); at(250, () => say(t('cine.c1')));
    at(1900, () => { el.classList.add('pins'); say(t('cine.c2', { z: zones, n: haz }), 'big'); });
    at(3900, wipe);
    at(4150, () => { scene(3); say(t('cine.c3'), 'warn'); });
    at(5300, () => { el.classList.add('fixed'); say(t('cine.c4'), 'safe'); });
    at(6500, wipe);
    at(6750, () => { scene(4); cap.classList.remove('on'); });
    at(9100, end);
    window.__cine = { done: false, zones, haz };
  });
}
