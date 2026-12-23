import { Quest } from './engine.js?v=36183bb77d';
import { Vault, readLink } from './vault.js?v=36183bb77d';

const root = document.getElementById('app');
const STORE = 'quest-v1';
let vault, data, quest, link;

const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(quest.save())); } catch { /* приватный режим: выручит ссылка */ }
  // Прогресс есть и в ссылке: он не потеряется при переходе из мессенджера в Safari.
  history.replaceState(null, '', `#k=${link.key}&p=${quest.opened}`);
}

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
}
const paras = (t, cls) => h('div', { class: cls }, (t ?? '').split('\n').filter(Boolean).map((p) => h('p', {}, p)));

function show(screen, ...kids) {
  const main = h('main', { class: `screen screen-${screen}` }, kids);
  root.replaceChildren(main);
  scrollTo(0, 0);
  const title = main.querySelector('h1');
  if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}

// Картинка, звук или видео: показывает загрузку и даёт повторить при сбое.
function media(asset, kind, alt = '') {
  const box = h('div', { class: `media media-${kind}` });
  const start = async () => {
    box.replaceChildren(h('p', { class: 'loading' }, 'Загружается…'));
    try {
      const src = await vault.url(asset);
      box.replaceChildren(kind === 'image' ? h('img', { src, alt })
        : h(kind, { src, controls: true, playsinline: true, preload: 'metadata' }));
    } catch {
      box.replaceChildren(h('button', { type: 'button', class: 'button', onclick: start }, 'Не загрузилось. Попробовать ещё раз'));
    }
  };
  start();
  return box;
}

function copyButton(text) {
  const b = h('button', { type: 'button', class: 'button button-quiet' }, 'Скопировать код');
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); b.textContent = 'Скопировано'; }
    catch { b.textContent = 'Нажмите на код и удерживайте'; }
  });
  return b;
}

function shareButton(label, payload, fallbackText) {
  const b = h('button', { type: 'button', class: 'button button-quiet' }, label);
  b.addEventListener('click', async () => {
    try {
      if (navigator.share) return await navigator.share(payload);
      await navigator.clipboard.writeText(fallbackText);
      b.textContent = 'Текст скопирован';
    } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Не получилось, попробуйте ещё раз'; }
  });
  return b;
}

// PDF готовим заранее: айфон разрешает «Поделиться» только сразу после нажатия.
function pdfButton(asset) {
  const slot = h('div', { class: 'pdf' });
  vault.url(asset).then(async (u) => {
    const file = new File([await (await fetch(u)).blob()], asset.name, { type: asset.mime });
    slot.append(navigator.canShare?.({ files: [file] })
      ? shareButton('Сохранить PDF', { files: [file] }, '')
      : h('a', { class: 'button button-quiet', href: u, download: asset.name }, 'Сохранить PDF'));
  }).catch(() => {});
  return slot;
}

const gifts = {
  letter: (g) => [paras(g.text, 'letter')],
  certificate: (g) => [
    g.image && media(g.image, 'image', g.title), paras(g.text, 'note'),
    g.code && h('p', { class: 'code' }, g.code), g.code && copyButton(g.code),
    g.url && h('a', { class: 'button', href: g.url, target: '_blank', rel: 'noopener noreferrer' }, 'Открыть подарок'),
    g.pdf && pdfButton(g.pdf)],
  voices: (g) => [paras(g.text, 'note'), ...g.items.map((v) => h('figure', { class: 'voice' }, h('figcaption', {}, v.from), media(v.audio, 'audio')))],
  offline: (g) => [paras(g.text, 'note'), h('p', { class: 'codeword' }, g.codeword)],
  playlist: (g) => [paras(g.text, 'note'), h('ul', { class: 'tracks' }, g.items.map((t) => h('li', {}, t.url
    ? h('a', { href: t.url, target: '_blank', rel: 'noopener noreferrer' }, t.title) : t.title)))],
  coupons: (g) => [paras(g.text, 'note'), h('ul', { class: 'coupons' }, g.items.map((c) => h('li', { class: 'coupon' }, c)))],
  photo: (g) => [h('figure', { class: 'photo' }, media(g.image, 'image', g.caption), h('figcaption', {}, g.caption))],
  video: (g) => [media(g.video, 'video'), paras(g.text, 'note')],
};

function welcome() {
  show('welcome', h('h1', {}, data.title), paras(data.intro, 'intro'),
    h('button', { type: 'button', class: 'button', onclick: board }, quest.opened ? 'Продолжить' : 'Начать'));
}

const stateWord = { open: 'открыто', next: 'можно открыть', locked: 'пока закрыто' };
function board() {
  show('board', h('h1', {}, data.boardTitle),
    h('ol', { class: 'windows' }, data.cells.map((c, i) => {
      const s = quest.status(i);
      return h('li', {}, h('button', { type: 'button', class: `window window-${s}`, disabled: s === 'locked',
        'aria-label': `Окошко ${i + 1}, ${stateWord[s]}`, onclick: () => (s === 'open' ? gift(i) : riddle(i)) },
        h('span', { class: 'window-number' }, String(i + 1)), s === 'open' && h('span', { class: 'window-title' }, c.gift.title)));
    })),
    quest.letters.length > 0 && h('p', { class: 'letters', 'aria-label': `Собранные буквы: ${quest.letters.join(', ')}` },
      quest.letters.map((l) => h('span', { class: 'letter-tile' }, l))));
}

function riddle(i) {
  const { riddle: r } = data.cells[i];
  const help = h('div', { class: 'help', 'aria-live': 'polite' });
  const form = h('form', { class: `answer answer-${r.type}` });
  const drawHelp = (missed) => {
    const { hints, canSkip } = quest.help(i);
    help.replaceChildren(...[missed && h('p', { class: 'miss' }, 'Почти! Попробуй ещё раз.'),
      ...hints.map((t) => h('p', { class: 'hint' }, t)),
      canSkip && h('button', { type: 'button', class: 'button button-quiet', onclick: () => { if (quest.skip(i)) opened(i); } }, 'Открыть всё равно')].filter(Boolean));
  };
  const submit = (v) => {
    if (!v.trim()) return;
    if (quest.answer(i, v)) return opened(i);
    save();
    form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
    drawHelp(true);
  };
  if (r.type === 'choice') {
    form.append(...r.options.map((o) => h('button', { type: 'button', class: 'button option', onclick: () => submit(o) }, o)));
  } else if (r.type === 'letters') {
    form.append(lettersInput(r, submit));
  } else {
    const field = r.type === 'free' ? h('textarea', { rows: 5, 'aria-label': 'Твой ответ', placeholder: 'Напиши здесь' })
      : h('input', { type: 'text', 'aria-label': 'Твой ответ', autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'done', placeholder: 'Твой ответ' });
    form.append(field, h('button', { type: 'submit', class: 'button' }, 'Ответить'));
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(field.value); });
  }
  show('riddle', h('button', { type: 'button', class: 'back', onclick: board }, 'К окошкам'),
    h('h1', {}, `Окошко ${i + 1}`), paras(r.text, 'question'), r.emoji && h('p', { class: 'emoji' }, r.emoji),
    r.image && media(r.image, 'image', 'Картинка к загадке'), r.audio && media(r.audio, 'audio'), form, help);
  drawHelp(false);
}

function lettersInput(r, submit) {
  const size = r.answer.replaceAll(' ', '').length;
  const picked = [];
  const box = h('div', { class: 'assembly' });
  const draw = () => {
    let n = 0;
    box.replaceChildren(
      h('div', { class: 'slots' }, r.answer.split(' ').map((w) => h('div', { class: 'slot-word' }, [...w].map(() => {
        const at = n++, tile = picked[at];
        return h('button', { type: 'button', class: 'slot', disabled: tile == null, 'aria-label': tile == null ? 'Пустое место' : `Убрать ${quest.letters[tile]}`,
          onclick: () => { picked.splice(at, 1); draw(); } }, tile == null ? '' : quest.letters[tile]);
      })))),
      h('div', { class: 'tiles' }, quest.letters.map((l, t) => h('button', { type: 'button', class: 'letter-tile', disabled: picked.includes(t),
        onclick: () => { picked.push(t); draw(); if (picked.length === size) submit(picked.map((x) => quest.letters[x]).join('')); } }, l))));
  };
  draw();
  return box;
}

// Подгружаем медиа заранее, чтобы финальное видео не заставило ждать.
function preload() {
  const next = data.cells[quest.opened], final = data.cells.at(-1);
  if (next?.gift.image) vault.url(next.gift.image).catch(() => {});
  if (quest.opened >= data.cells.length - 3 && final.gift.video) vault.url(final.gift.video).catch(() => {});
}

function opened(i) {
  save(); preload();
  const c = data.cells[i];
  show('opening', h('div', { class: 'opening-window', 'aria-hidden': 'true' }), h('h1', {}, 'Открылось!'),
    c.letter && h('p', { class: 'new-letter' }, 'Твоя буква ', h('span', { class: 'letter-tile' }, c.letter)),
    h('button', { type: 'button', class: 'button', onclick: () => gift(i) }, 'Посмотреть подарок'));
}

function gift(i) {
  const c = data.cells[i], g = c.gift, note = quest.notes[c.id];
  show('gift', h('button', { type: 'button', class: 'back', onclick: board }, 'К окошкам'),
    h('h1', {}, g.title), h('div', { class: `gift gift-${g.type}` }, gifts[g.type](g)),
    note && h('blockquote', { class: 'memory' }, note),
    note && shareButton('Отправить Дане и Полине', { text: note }, note),
    h('button', { type: 'button', class: 'button', onclick: board }, quest.finished ? 'Ко всем подаркам' : 'Дальше'));
}

const problem = (title, text) => show('problem', h('h1', {}, title), h('p', {}, text),
  h('button', { type: 'button', class: 'button', onclick: () => location.reload() }, 'Попробовать ещё раз'));

async function start() {
  link = readLink(location.hash);
  if (!link.key) return problem('Ссылка открылась не целиком', 'Вернись в сообщение и нажми на ссылку ещё раз.');
  try {
    vault = await Vault.open(link.key);
    data = await vault.quest();
  } catch (e) {
    return e.name === 'OperationError' ? problem('Ссылка открылась не целиком', 'Вернись в сообщение и нажми на ссылку ещё раз.')
      : problem('Не получилось загрузить', 'Проверь интернет и попробуй ещё раз.');
  }
  const saved = load();
  if (link.opened != null) saved.opened = link.opened; // ссылка главнее: так Даня может вернуть маму на нужную ячейку
  quest = new Quest(data.cells, saved);
  save(); preload(); welcome();
}
addEventListener('hashchange', start);
start();
