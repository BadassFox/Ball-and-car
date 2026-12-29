// Everything the app can say. To add a color or shape, add a line here.
export const LANGS = { en: { label: 'English', tts: 'en-US' }, ko: { label: '한국어', tts: 'ko-KR' } };

export const WORDS = [
  { id: 'red', kind: 'color', en: 'Red', ko: '빨간색', hex: '#ef2d3c' },
  { id: 'blue', kind: 'color', en: 'Blue', ko: '파란색', hex: '#1f7cf2' },
  { id: 'yellow', kind: 'color', en: 'Yellow', ko: '노란색', hex: '#ffd21f' },
  { id: 'green', kind: 'color', en: 'Green', ko: '초록색', hex: '#1fae4b' },
  { id: 'circle', kind: 'shape', en: 'Circle', ko: '동그라미' },
  { id: 'square', kind: 'shape', en: 'Square', ko: '네모' },
  { id: 'triangle', kind: 'shape', en: 'Triangle', ko: '세모' },
  { id: 'ball', kind: 'thing', en: 'Ball', ko: '공' },
  { id: 'car', kind: 'thing', en: 'Car', ko: '자동차' },
  { id: 'yay', kind: 'cheer', en: 'Yay!', ko: '잘했어!' },
];
export const word = (id) => WORDS.find((w) => w.id === id);
export const COLORS = WORDS.filter((w) => w.kind === 'color');
export const SHAPES = WORDS.filter((w) => w.kind === 'shape');

export const langsFor = (choice) => (choice === 'both' ? ['en', 'ko'] : [choice === 'ko' ? 'ko' : 'en']);

// A lesson is one scene: { word, star: 'ball'|'car', color, shape? }
export function lessonPool(on, rand = Math.random) {
  const colors = COLORS.filter((c) => on.includes(c.id)).map((c) => c.id);
  const usable = colors.length ? colors : ['red'];
  const any = () => usable[Math.floor(rand() * usable.length)];
  const pool = [];
  for (const star of ['ball', 'car']) {
    for (const color of usable) pool.push({ word: color, star, color });
    for (const s of SHAPES) if (on.includes(s.id)) pool.push({ word: s.id, star, color: any(), shape: s.id });
    pool.push({ word: star, star, color: any() });
  }
  return pool;
}

// Two different things to choose from: one ball, one car, different words, neither the word just taught.
export function pickPair(pool, last, rand = Math.random) {
  const from = (list) => list[Math.floor(rand() * list.length)];
  const balls = pool.filter((l) => l.star === 'ball' && l.word !== last?.word);
  const first = from(balls);
  const cars = pool.filter((l) => l.star === 'car' && l.word !== last?.word && l.word !== first.word);
  const second = from(cars.filter((l) => l.color !== first.color).length ? cars.filter((l) => l.color !== first.color) : cars);
  return rand() < 0.5 ? [first, second] : [second, first];
}
