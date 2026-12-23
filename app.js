import { Quest, SKIP_AFTER } from './engine.js?v=f478cdc1ca';
import { Vault, readLink } from './vault.js?v=f478cdc1ca';
import { svg, wave, playIco, relief } from './art.js?v=f478cdc1ca';
import { flower, cv, shot, calm, rain, settle } from './flower.js?v=f478cdc1ca';

const $ = (i) => document.getElementById(i);
const STORE = 'quest-v1';
// Вид окошек: ширина, цвет, рисунок. Порядок и тексты приходят из зашифрованных данных.
const LOOK = {
  letter: ['w4', '#ffe0cf', 'letter'], afisha: ['', '#fbd2cc', 'ticket'], voices: ['', '#fff0e4', 'voice'],
  candy: ['w4', '#ffd5bd', 'candy'], massage: ['w3', '#f9c8c2', 'spa'], playlist: ['w3', '#ffe6d6', 'vinyl'],
  apple: ['w4', '#ffecc9', 'apple'], cake: ['', '#fbd2cc', 'cake'], photo: ['w6', '#ffdfcf', 'photo'], video: ['w6', '#f7bfbb', 'film'],
};
let vault, data, quest, link, wins = [];
let ending = false; // показан финальный экран с цветком
let done = 0, cur = 0, busy = false, word = []; // done: сколько окошек уже показано открытыми

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = (s) => String(s ?? '').split('\n').filter((x) => x.trim()).map((x) => `<p>${esc(x)}</p>`).join('');
const wait = (ms) => new Promise((r) => setTimeout(r, calm.matches ? 0 : ms));
const web = (u) => (/^https:\/\//.test(u ?? '') ? esc(u) : '');

const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(quest.save())); } catch { /* приватный режим: выручит ссылка */ }
  // Прогресс есть и в ссылке: он не потеряется при переходе из мессенджера в Safari.
  history.replaceState(null, '', `#k=${link.key}&p=${quest.opened}`);
}

/* ───────── Медиа: расшифровка, загрузка, повтор ───────── */
let pending = [];
const slot = (asset, kind, alt = '') => `<div class="m" data-m="${pending.push([asset, kind, alt]) - 1}"></div>`;
const reel = (photos, alt) => `<div class="reel" role="group" aria-label="Фотографии, можно листать">${photos.map((p, i) => slot(p.image, 'image', `${alt}, фото ${i + 1}`)).join('')}</div><div class="dots" aria-hidden="true">${photos.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>`;
const rowsOf = (items, cls = '') => `<div class="paper rows ${cls}">${items.join('')}</div>`;
const name = (label, by) => `<span>${esc(label)}${by ? `<small>${esc(by)}</small>` : ''}</span>`;
const playRow = (asset, label, i = 0, by = '') => `<button data-play="${pending.push([asset, 'audio']) - 1}" disabled>${playIco}${name(label, by)}${wave(i * 2)}</button>`;

function mount(root) {
  root.querySelectorAll('[data-m]').forEach((box) => {
    const [asset, kind, alt] = pending[box.dataset.m];
    const go = async () => {
      box.innerHTML = '<span class="wait" role="img" aria-label="Загружается"></span>';
      try {
        const src = await vault.url(asset);
        const e = document.createElement(kind === 'image' ? 'img' : 'video');
        if (kind === 'image') e.alt = alt;
        else Object.assign(e, { controls: true, playsInline: true, preload: 'metadata' });
        e.src = kind === 'image' ? src : `${src}#t=0.1`; // иначе айфон покажет пустой первый кадр
        box.replaceChildren(e);
      } catch {
        box.innerHTML = '<button class="again">Не загрузилось. Попробовать ещё раз</button>';
        box.firstChild.onclick = go;
      }
    };
    go();
  });
  root.querySelectorAll('.reel').forEach(autoplay);
  let queue = Promise.resolve(); // песни большие, поэтому грузятся по очереди сверху вниз
  root.querySelectorAll('[data-play]').forEach((b) => {
    const [asset] = pending[b.dataset.play];
    const go = () => vault.url(asset).then((src) => {
      b.player = new Audio(src);
      b.player.onended = b.player.onpause = () => b.classList.remove('play');
      b.player.onplay = () => b.classList.add('play');
    }, () => { b.retry = go; }).finally(() => { b.disabled = false; });
    queue = queue.then(go);
  });
  root.querySelectorAll('[data-pdf]').forEach(async (b) => {
    // Файл готовим заранее: айфон разрешает «Поделиться» только сразу после нажатия.
    const [asset] = pending[b.dataset.pdf];
    try {
      const blob = await (await fetch(await vault.url(asset))).blob();
      b.file = new File([blob], asset.name, { type: asset.mime });
      b.hidden = false;
    } catch { /* сертификат и код всё равно видны на странице */ }
  });
}
// Фото листаются пальцем и сами каждые 4 секунды. Счёт начинается заново после касания.
const TURN = 4000, TICK = 200;
function autoplay(box) {
  const all = [...box.children], dots = [...box.nextElementSibling.children];
  let shown = 0, held = false, now = 0;
  const left = (e) => e.offsetLeft - (box.clientWidth - e.offsetWidth) / 2;
  const reset = () => { shown = 0; };
  box.addEventListener('scroll', () => {
    now = all.reduce((best, e, i) => (Math.abs(left(e) - box.scrollLeft) < Math.abs(left(all[best]) - box.scrollLeft) ? i : best), 0);
    dots.forEach((d, i) => d.classList.toggle('on', i === now));
  }, { passive: true });
  box.addEventListener('touchstart', () => { held = true; }, { passive: true });
  for (const n of ['touchend', 'touchcancel']) box.addEventListener(n, () => { held = false; reset(); }, { passive: true });
  box.addEventListener('wheel', reset, { passive: true });
  const timer = setInterval(() => {
    if (!box.isConnected) return clearInterval(timer);
    // Пока фото не видно или оно ещё грузится, время не идёт.
    if (held || busy || document.hidden || box.closest('[inert]') || box.querySelector('.wait')) return reset();
    shown += TICK;
    if (shown < TURN) return;
    reset(); box.scrollTo({ left: left(all[(now + 1) % all.length]), behavior: calm.matches ? 'auto' : 'smooth' });
  }, TICK);
}
const players = () => [...document.querySelectorAll('[data-play]')].map((b) => b.player).filter(Boolean);
const hush = () => { players().forEach((a) => a.pause()); document.querySelectorAll('video').forEach((v) => v.pause()); };

/* ───────── Подарки ───────── */
const gifts = {
  letter: (g) => `<div class="paper letter">${lines(g.text)}</div>`,
  certificate: (g) => `<div class="paper cert${(g.code ?? '').length > 14 ? ' long' : ''}"><div><small>Сертификат</small><strong>${esc(g.name)}</strong><small>${esc(g.sum)}</small></div><div>${
    g.code ? `<span><code>${esc(g.code)}</code>${g.pin ? `<small>${esc(g.pinLabel ?? 'Пин-код')} ${esc(g.pin)}</small>` : ''}${g.codeNote ? `<small>${esc(g.codeNote)}</small>` : ''}</span><button class="copy" data-copy="${esc(g.code.replaceAll(' ', ''))}">Скопировать</button>` : '<small>С любовью, для тебя</small>'}</div></div>`
    + (web(g.url) ? `<a class="go open" href="${web(g.url)}" target="_blank" rel="noopener noreferrer">${esc(g.action ?? 'Открыть подарок')}</a>` : '')
    + (g.image ? `<div class="paper scan">${slot(g.image, 'image', g.name)}</div>` : '')
    + (g.pdf ? `<button class="quiet act" data-pdf="${pending.push([g.pdf, 'pdf']) - 1}" hidden>Сохранить PDF</button>` : ''),
  voices: (g) => rowsOf(g.items.map((v, i) => playRow(v.audio, v.from, i))),
  offline: (g) => `<div class="paper code">${esc(g.codeword)}</div>`,
  playlist: (g) => rowsOf(g.items.map((t) => (t.audio ? playRow(t.audio, t.title, 0, t.by) : web(t.url) ? `<a href="${web(t.url)}" target="_blank" rel="noopener noreferrer">${playIco}${name(t.title, t.by)}</a>` : `<div>${svg('vinyl')}${name(t.title, t.by)}</div>`)), 'songs'),
  coupons: (g) => rowsOf(g.items.map((c) => `<div>${svg('coupons')}<span>${esc(c)}</span></div>`)),
  photo: (g) => `<div class="shot">${g.photos ? reel(g.photos, g.caption) : slot(g.image, 'image', g.caption)}${esc(g.caption)}</div>`,
  video: (g) => `<div class="film">${slot(g.video, 'video')}</div>`,
};
const plain = new Set(['letter', 'photo']); // текст этих подарков уже внутри карточки

/* ───────── Календарь ───────── */
function drawGrid() {
  $('grid').innerHTML = data.cells.map((c, i) => {
    const [w, color, a] = LOOK[c.id];
    return `<button class="win ${w}" style="--c:${color}" data-i="${i}"><span class="in">${svg(a)}</span><span class="door">${relief}<b>${i + 1}</b><em></em></span></button>`;
  }).join('');
  wins = [...document.querySelectorAll('.win')];
  $('slots').innerHTML = '<i></i>'.repeat(9);
}
function paint() {
  const total = data.cells.length, final = data.cells.at(-1).riddle.answer.replaceAll(' ', '');
  wins.forEach((w, i) => {
    const o = i < done, n = i === done;
    w.classList.toggle('open', o); w.classList.toggle('next', n);
    w.querySelector('em').textContent = n ? 'Открыть' : '';
    w.setAttribute('aria-label', `Окошко ${i + 1}, ${o ? data.cells[i].gift.title : n ? 'можно открыть' : 'пока закрыто'}`);
  });
  $('count').textContent = done === total ? 'Все подарки твои' : done ? `Открыто ${done} из ${total}` : 'Десять окошек';
  $('lead').textContent = data.leads[done];
  const got = data.cells.slice(0, Math.min(done, 9)).map((c) => c.letter);
  $('slots').setAttribute('aria-label', got.length ? `Собранные буквы: ${got.join(', ')}` : 'Здесь появятся буквы');
  [...$('slots').children].forEach((s, i) => {
    const on = i < done;
    if (on && !s.firstChild) s.append(document.createElement('b'));
    if (on) s.firstChild.textContent = done === total ? final[i] : data.cells[i].letter; else s.textContent = '';
    s.classList.toggle('on', on);
  });
  flower.goal = 0.2 + done * 0.08;
}
function place() { // цветок: крупно на входе, выше и меньше в календаре
  const app = $('app').clientHeight, f = cv.offsetHeight, intro = !$('intro').classList.contains('off');
  if (ending) { cv.style.transform = `translateY(${app * 0.29 - f / 2}px) scale(${Math.min(1.04, app / 660)})`; return; }
  const y = intro ? app * 0.31 - f / 2 : Math.min(app * 0.19, 158) - f / 2 - $('cal').scrollTop * 0.75;
  cv.style.transform = `translateY(${y}px) scale(${intro ? 1.5 : 0.93})`;
}

/* ───────── Окошко раскрывается из ячейки на весь экран ───────── */
const back = (n) => `<div class="top"><button class="x" data-close aria-label="Вернуться к календарю"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button><span>${n}</span></div>`;
function rect() {
  const a = $('app').getBoundingClientRect(), r = wins[cur].getBoundingClientRect(), s = $('box').style;
  s.setProperty('--t', `${r.top - a.top}px`); s.setProperty('--l', `${r.left - a.left}px`);
  s.setProperty('--r', `${a.right - r.right}px`); s.setProperty('--b', `${a.bottom - r.bottom}px`);
}
function drawMemory() {
  const note = quest.notes[data.cells[cur].id], box = $('room').querySelector('.note');
  if (box) box.innerHTML = note ? `<div class="memory">${esc(note)}</div><button class="quiet act" data-share>${esc(data.share)}</button>` : '';
}
function drawRoom(i) {
  const c = data.cells[i], g = c.gift, last = i === data.cells.length - 1;
  $('room').innerHTML = `${back(i + 1)}${last || c.id === 'photo' ? '' : `<div class="hero">${svg(LOOK[c.id][2])}</div>`}<h2 tabindex="-1">${esc(g.title)}</h2>`
    + (g.text && !plain.has(g.type) ? `<p class="say">${esc(g.text)}</p>` : '') + gifts[g.type](g)
    + (c.riddle.type === 'free' ? '<div class="note"></div>' : '')
    + `<div class="got">${c.letter ? `<span>Буква для последнего окошка</span><b>${esc(c.letter)}</b>` : ''}</div><button class="go" data-close>${last ? 'К цветку' : 'Дальше'}</button>`;
  drawMemory();
  [...$('room').children].forEach((e, k) => e.style.setProperty('--i', k));
}
function drawRiddle(i) {
  const r = data.cells[i].riddle;
  let input;
  if (r.type === 'choice') input = `<div class="pick">${r.options.map((o, k) => `<button data-pick="${k}">${esc(o)}</button>`).join('')}</div>`;
  else if (r.type === 'letters') {
    let n = 0;
    input = `<div class="word">${r.answer.split(' ').map((w, wi) => [...w].map((_, k) => `<button data-slot="${n}" class="${wi && !k ? 'sp' : ''}" aria-label="Место ${++n}, пусто"></button>`).join('')).join('')}</div>`
      + `<div class="tray">${data.cells.filter((c) => c.letter).map((c, k) => `<button data-let="${k}">${esc(c.letter)}</button>`).join('')}</div>`;
  } else {
    const free = r.type === 'free';
    input = `<form><${free ? 'textarea rows="4"' : 'input'} class="field" id="answer" autocomplete="off" autocapitalize="sentences" enterkeyhint="${free ? 'enter' : 'done'}" aria-label="Твой ответ" placeholder="${free ? 'Помню, как мы…' : 'Твой ответ'}">${free ? '</textarea>' : ''}<button class="go act">Открыть</button></form>`;
  }
  $('riddle').innerHTML = back(i + 1) + (r.sign ? `<div class="sign">${esc(r.sign)}</div>` : '')
    + (r.image ? `<div class="pic${r.whole ? ' tall' : ''}">${slot(r.image, 'image', 'Картинка к загадке')}</div>` : '')
    + (r.photos ? reel(r.photos, 'Картинка к загадке') : '')
    + (r.audio ? rowsOf([playRow(r.audio, 'Послушай')], 'one') : '')
    + `<h2 tabindex="-1"${r.text.length > 70 ? ' class="long"' : ''}>${esc(r.text)}</h2>${input}<div id="tip" role="status"></div><canvas class="bloom" aria-hidden="true"></canvas>`;
  const bl = $('riddle').querySelector('.bloom');
  bl.width = bl.height = shot.width || 1;
  if (shot.width) bl.getContext('2d').drawImage(shot, 0, 0);
  if (i === quest.opened && quest.help(i).misses) drawTip();
}
function drawTip() {
  const { misses, hints } = quest.help(cur);
  $('tip').innerHTML = `<p id="hint"></p>${misses >= SKIP_AFTER ? '<button class="quiet" data-skip>Открыть всё равно</button>' : ''}`;
  $('hint').textContent = (misses === 1 ? 'Почти. ' : '') + (hints.at(-1) ?? '');
}

async function openCell(i) {
  if (busy) return;
  if (i > done) {
    const w = wins[i]; w.classList.remove('no'); void w.offsetWidth; w.classList.add('no');
    $('lead').textContent = `Сначала открой окошко ${done + 1}`; return;
  }
  busy = true; cur = i; word = []; pending = []; settle(); flower.snap();
  const b = $('box'), won = i < quest.opened;
  b.className = `screen${won ? ' won' : ''}`; b.style.setProperty('--c', LOOK[data.cells[i].id][1]);
  drawRoom(i); drawRiddle(i); mount(b);
  $('room').scrollTop = $('riddle').scrollTop = 0; $('riddle').inert = won; $('room').inert = !won;
  rect(); b.hidden = false; void b.offsetWidth; b.classList.add('full'); $('cal').inert = true;
  await wait(950);
  $(won ? 'room' : 'riddle').querySelector('h2').focus({ preventScroll: true });
  flower.sleep = true; busy = false;
}
async function closeBox() {
  if (busy) return;
  if (cur === data.cells.length - 1 && quest.finished) return finale();
  busy = true; hush(); flower.sleep = false; document.activeElement?.blur();
  const b = $('box'), fresh = quest.opened > done, door = wins[cur].querySelector('.door'), total = data.cells.length;
  if (fresh) { cv.style.transitionDuration = ''; done = quest.opened; door.style.transition = 'none'; paint(); void wins[cur].offsetWidth; }
  rect(); b.classList.remove('full');
  if (fresh) {
    const s = $('cal'), top = done < total && done > 2 ? wins[done].offsetTop - s.clientHeight * 0.55 : 0;
    wait(900).then(() => s.scrollTo({ top, behavior: calm.matches ? 'auto' : 'smooth' }));
  }
  await wait(900);
  b.hidden = true; $('room').innerHTML = $('riddle').innerHTML = ''; door.style.transition = ''; $('cal').inert = false; busy = false;
}
// Цветок ненадолго закрывается в бутон и медленно раскрывается целиком.
async function finale() {
  busy = true; hush(); document.activeElement?.blur();
  const b = $('box'), f = $('finale'), { answer } = data.cells.at(-1).riddle;
  done = quest.opened; paint(); ending = true;
  $('wish').setAttribute('aria-label', answer);
  let k = 0;
  $('wish').innerHTML = answer.split(' ').map((w, wi) => [...w].map((l, li) => `<i class="${wi && !li ? 'gap' : ''}" style="--k:${k++}">${esc(l)}</i>`).join('')).join('');
  $('bye').textContent = data.finale.title; $('thanks').textContent = data.finale.text;
  cv.style.transitionDuration = '0s'; place();
  $('cal').classList.add('off'); $('cal').inert = true;
  f.className = 'screen'; f.hidden = false;
  flower.rate = 6; flower.goal = 0.12; flower.sleep = false;
  b.classList.add('away');
  await wait(1000);
  b.hidden = true; b.classList.remove('away', 'full'); $('room').innerHTML = $('riddle').innerHTML = '';
  flower.rate = 0.42; flower.goal = 1; flower.drag = 0.045; $('app').classList.add('bloomed');
  await wait(1500); rain(26);
  await wait(1700); f.classList.add('on'); rain(24);
  await wait(3000);
  f.inert = false; $('bye').focus({ preventScroll: true }); busy = false;
  await wait(2500); if (ending) rain(16);
}
async function toGifts() {
  if (busy) return;
  busy = true; const f = $('finale'); f.classList.add('out'); f.inert = true; settle();
  $('app').classList.remove('bloomed'); ending = false; flower.rate = 1.5;
  $('cal').scrollTop = 0; cv.style.transitionDuration = ''; place();
  $('cal').classList.remove('off'); $('cal').inert = false;
  await wait(700); f.hidden = true; busy = false;
}
async function win() {
  save(); preload(); drawMemory();
  busy = true; hush(); document.activeElement?.blur(); $('riddle').inert = true;
  await wait(180);
  $('room').scrollTop = 0; $('box').classList.add('won'); rain(cur === data.cells.length - 1 ? 46 : 14);
  await wait(1500);
  $('room').inert = false; $('room').querySelector('h2').focus({ preventScroll: true }); busy = false;
}
function check(v) {
  if (busy) return;
  if (!v.trim()) { $('tip').innerHTML = '<p id="hint">Напиши хотя бы пару слов.</p>'; return; }
  if (quest.answer(cur, v)) return win();
  save(); drawTip();
  const f = $('riddle').querySelector('form,.pick,.word');
  f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
}
function letters() {
  const tiles = data.cells.map((c) => c.letter).filter(Boolean);
  const slots = [...document.querySelectorAll('[data-slot]')];
  slots.forEach((e, k) => { const l = word[k] == null ? '' : tiles[word[k]]; e.textContent = l; e.setAttribute('aria-label', l ? `Убрать ${l}` : `Место ${k + 1}, пусто`); });
  document.querySelectorAll('[data-let]').forEach((e, k) => { e.disabled = word.includes(k); });
  if (word.filter((x) => x != null).length === slots.length) check(word.map((k) => tiles[k]).join(''));
}
async function flash(b, text) { const was = b.dataset.was ??= b.textContent; b.textContent = text; await new Promise((r) => setTimeout(r, 1800)); b.textContent = was; }
async function share(b, payload, text) {
  try {
    if (navigator.canShare?.(payload)) await navigator.share(payload);
    else if (text) { await navigator.clipboard.writeText(text); flash(b, 'Текст скопирован'); }
    else Object.assign(document.createElement('a'), { href: URL.createObjectURL(b.file), download: b.file.name }).click();
  } catch (e) { if (e.name !== 'AbortError') flash(b, 'Не получилось'); }
}

$('app').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t || !data) return;
  const d = t.dataset;
  if (d.i) openCell(+d.i);
  else if ('close' in d) closeBox();
  else if ('gifts' in d) toGifts();
  else if (d.pick) check(data.cells[cur].riddle.options[d.pick]);
  else if ('skip' in d) { if (!busy && quest.skip(cur)) win(); }
  else if (d.let) { if (busy) return; let k = 0; while (word[k] != null) k++; word[k] = +d.let; letters(); }
  else if (d.slot) { if (busy) return; word[+d.slot] = null; letters(); }
  else if (d.copy) navigator.clipboard?.writeText(d.copy).then(() => flash(t, 'Готово'), () => flash(t, 'Не вышло'));
  else if (d.play) {
    if (!t.player) { t.disabled = true; t.retry?.(); return; }
    const on = !t.player.paused; hush();
    if (!on) t.player.play().catch(() => t.classList.remove('play'));
  } else if (d.pdf) share(t, { files: [t.file] });
  else if ('share' in d) { const text = quest.notes[data.cells[cur].id]; share(t, { text }, text); }
});
$('app').addEventListener('submit', (e) => { e.preventDefault(); check($('answer').value); });
$('cal').addEventListener('scroll', () => { cv.style.transitionDuration = '0s'; place(); }, { passive: true });
let gx = null;
$('intro').addEventListener('pointerdown', (e) => { gx = e.clientX; });
addEventListener('pointermove', (e) => { if (gx != null) { flower.drag = (e.clientX - gx) * 0.006; gx = e.clientX; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { gx = null; });
new ResizeObserver(place).observe($('app'));

// Медиа подгружаем заранее, чтобы финальное видео не заставило ждать.
function preload() {
  const final = data.cells.at(-1).gift;
  if (final.video && quest.opened >= data.cells.length - 3) vault.url(final.video).catch(() => {});
}
function intro(title, text, label, act) {
  $('hello').textContent = title; $('greeting').textContent = text;
  $('start').textContent = label; $('start').disabled = false; $('start').onclick = act;
}
const broken = () => intro('Ссылка открылась не целиком', 'Вернись в сообщение и нажми на неё ещё раз.', 'Попробовать ещё раз', () => location.reload());

async function start() {
  place();
  link = readLink(location.hash);
  if (!link.key) return broken();
  try {
    vault = await Vault.open(link.key);
    data = await vault.quest();
  } catch (e) {
    return e.name === 'OperationError' ? broken()
      : intro('Не получилось загрузить', 'Проверь интернет и попробуй ещё раз.', 'Попробовать ещё раз', () => location.reload());
  }
  const saved = load();
  if (link.opened != null) saved.opened = link.opened; // ссылка главнее: так можно вернуться на нужную ячейку
  quest = new Quest(data.cells, saved); done = quest.opened;
  save(); preload(); drawGrid(); paint();
  intro(data.title, data.intro, done ? 'Продолжить' : 'Начать', () => {
    cv.style.transitionDuration = ''; $('intro').classList.add('off'); $('intro').inert = true;
    $('cal').classList.remove('off'); $('cal').inert = false; place();
  });
}
addEventListener('hashchange', () => location.reload());
start();
