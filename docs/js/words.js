// Everything the app can say. To add a color or shape, add a line here.
// Never change an id: recordings are stored under it.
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
  ...[['One', '하나'], ['Two', '둘'], ['Three', '셋'], ['Four', '넷'], ['Five', '다섯'], ['Six', '여섯'], ['Seven', '일곱'], ['Eight', '여덟'], ['Nine', '아홉'], ['Ten', '열']]
    .map(([en, ko], i) => ({ id: `n${i + 1}`, kind: 'number', n: i + 1, en, ko })),
];
export const word = (id) => WORDS.find((w) => w.id === id);
export const COLORS = WORDS.filter((w) => w.kind === 'color');
export const SHAPES = WORDS.filter((w) => w.kind === 'shape');

export const NUMBERS = WORDS.filter((w) => w.kind === 'number');

export const langsFor = (choice) => (choice === 'both' ? ['en', 'ko'] : [choice === 'ko' ? 'ko' : 'en']);

export const shuffle = (list, rand = Math.random) => list.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
// The colors for one round, never starting with the color just seen.
export function round(on, last, rand = Math.random) {
  const list = shuffle(COLORS.filter((c) => on.includes(c.id)), rand);
  if (list.length > 1 && list[0].id === last) list.push(list.shift());
  return list;
}
