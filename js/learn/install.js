// v23.3 앱 설치 — 공유 링크를 받은 사람이 버튼 하나로 노트북·안드로이드·아이폰에 설치
//  Chrome·Edge·삼성 인터넷(안드로이드·PC): 브라우저 설치 창(beforeinstallprompt)을 바로 띄움
//  아이폰·아이패드: 브라우저가 설치 창을 지원하지 않아 "공유 → 홈 화면에 추가" 그림 안내
//  카카오톡·네이버 같은 앱 안 브라우저: 설치가 안 되므로 기본 브라우저로 열기(카카오톡은 바로, 안드로이드는 Chrome으로)
let evt = null;
const subs = new Set();
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); evt = e; subs.forEach((f) => f()); });
window.addEventListener('appinstalled', () => { evt = null; subs.forEach((f) => f()); });

const ua = navigator.userAgent || '';
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const isKakao = /KAKAOTALK/i.test(ua);
const isInApp = isKakao || /NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|everytimeApp|; wv\)/i.test(ua);
const isIOSSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua) && !isInApp;

export const installed = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const canPrompt = () => !!evt;
export const onInstallChange = (f) => subs.add(f);

// 기본 브라우저로 열기: 카카오톡은 전용 주소, 안드로이드 앱 안 브라우저는 Chrome intent
function openOutside() {
  const url = location.href.split('#')[0];
  if (isKakao) { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url); return true; }
  if (isAndroid) { location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'; return true; }
  return false;
}

// 설치 버튼을 눌렀을 때: 바로 설치 창을 띄우거나 기기에 맞는 안내 창을 연다
export async function runInstall(ctx) {
  const { h, t, ic, toast } = ctx;
  if (installed()) { toast(t('install.done')); return; }
  if (evt) { evt.prompt(); try { await evt.userChoice; } catch { /* 무시 */ } evt = null; subs.forEach((f) => f()); return; }
  let steps, outBtn = null;
  if (isInApp) {
    steps = [isIOS && !isKakao ? t('install.iosOut') : t('install.inapp')];
    if (isKakao || isAndroid) outBtn = h('button', { class: 'btn primary', id: 'instOut', onclick: () => openOutside() }, ic('next', { size: 20 }), h('span', {}, t('install.openOut')));
  } else if (isIOS) steps = isIOSSafari ? [t('install.ios1'), t('install.ios2')] : [t('install.iosOut')];
  else if (isAndroid) steps = [t('install.android')];
  else steps = [t('install.pc')];
  const close = () => dlg.remove();
  const copy = h('button', { class: 'btn', id: 'instCopy', onclick: async () => { try { await navigator.clipboard.writeText(location.href.split('#')[0]); toast(t('install.copied')); } catch { prompt('', location.href.split('#')[0]); } } }, h('span', {}, t('install.copy')));
  const dlg = h('div', { class: 'dlg-wrap', id: 'instDlg', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === dlg) close(); } },
    h('div', { class: 'dlg inst-dlg' },
      h('span', { class: 'inst-ic' }, ic('download', { size: 36 })),
      h('h2', {}, t('install.title')),
      h('p', { class: 'small' }, t('install.text')),
      h('ol', { class: 'inst-steps' }, ...steps.map((s) => h('li', {}, s))),
      isIOSSafari ? h('div', { class: 'inst-share', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg><span>→</span><b>＋</b>' }) : null,
      outBtn, copy,
      h('button', { class: 'btn ghost', id: 'instClose', onclick: close }, t('install.close'))));
  document.body.append(dlg);
}
