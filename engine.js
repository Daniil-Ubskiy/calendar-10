// Чистая логика квеста: без DOM и без сети.
export function normalize(s) {
  return String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

// Одна опечатка прощается только в словах от 5 букв и никогда в ответах с цифрами.
// exact: опечатки не прощаем. stems: достаточно, чтобы в ответе было слово с таким началом.
export function matches(input, answers, { exact = false, stems = [] } = {}) {
  const given = normalize(input).replaceAll(' ', '');
  if (!given) return false;
  if (normalize(input).split(' ').some((w) => stems.some((x) => w.startsWith(x)))) return true;
  return answers.some((a) => {
    const want = normalize(a).replaceAll(' ', '');
    if (given === want) return true;
    return !exact && want.length >= 5 && !/\p{N}/u.test(want) && distance(given, want) <= 1;
  });
}

export function check(riddle, input) {
  if (riddle.type === 'free') return normalize(input).length > 0;
  if (riddle.type === 'choice') return input === riddle.answer;
  if (riddle.type === 'letters') return normalize(input).replaceAll(' ', '') === normalize(riddle.answer).replaceAll(' ', '');
  return matches(input, riddle.answers, riddle);
}

// Первая ошибка без подсказки, со второй подсказки по одной, с третьей можно открыть и так.
export const HINT_AFTER = 2, SKIP_AFTER = 3;

// opened: сколько ячеек пройдено. Порядок ячеек после отправки ссылки не меняем.
export class Quest {
  constructor(cells, saved = {}) {
    this.cells = cells;
    const n = Number(saved.opened);
    this.opened = Number.isInteger(n) ? Math.min(Math.max(n, 0), cells.length) : 0;
    this.misses = saved.misses ?? {};
    this.notes = saved.notes ?? {};
  }
  status(i) { return i < this.opened ? 'open' : i === this.opened ? 'next' : 'locked'; }
  get finished() { return this.opened === this.cells.length; }
  get letters() { return this.cells.slice(0, this.opened).map((c) => c.letter).filter(Boolean); }
  help(i) {
    const m = this.misses[this.cells[i].id] ?? 0;
    return { misses: m, hints: (this.cells[i].riddle.hints ?? []).slice(0, Math.max(0, m - HINT_AFTER + 1)), canSkip: m >= SKIP_AFTER };
  }
  answer(i, input) {
    if (this.status(i) !== 'next') return false;
    const { id, riddle } = this.cells[i];
    if (!check(riddle, input)) {
      this.misses[id] = (this.misses[id] ?? 0) + 1;
      return false;
    }
    if (riddle.type === 'free') this.notes[id] = String(input).trim();
    this.opened++;
    return true;
  }
  skip(i) {
    if (this.status(i) !== 'next' || !this.help(i).canSkip) return false;
    this.opened++;
    return true;
  }
  save() { return { opened: this.opened, misses: this.misses, notes: this.notes }; }
}
