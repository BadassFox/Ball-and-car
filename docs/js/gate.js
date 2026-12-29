export function makeSum(rand = Math.random) {
  const a = 3 + Math.floor(rand() * 7), lo = Math.max(2, 11 - a), b = lo + Math.floor(rand() * (10 - lo));
  return { a, b, answer: a + b };
}
// Resolves true once the sum is right, false after three wrong tries, Close, or 20 quiet seconds.
export function askSum(host) {
  return new Promise((done) => {
    let sum, typed = '', wrong = 0, idle;
    host.innerHTML = `<div class="gate"><p>Grown-ups only</p><h2></h2><output></output><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button data-k="${k}">${k}</button>`).join('')}<button data-k="x">Close</button><button data-k="0">0</button><button data-k="c">Clear</button></div></div>`;
    const [q, out] = [host.querySelector('h2'), host.querySelector('output')];
    const fresh = () => { sum = makeSum(); typed = ''; q.textContent = `${sum.a} + ${sum.b} = ?`; out.textContent = ''; };
    const end = (v) => { clearTimeout(idle); host.innerHTML = ''; done(v); };
    const poke = () => { clearTimeout(idle); idle = setTimeout(() => end(false), 20000); };
    fresh(); poke();
    host.querySelector('.keys').onclick = (e) => {
      const k = e.target.dataset?.k;
      if (!k) return;
      poke();
      if (k === 'x') return end(false);
      if (k === 'c') { typed = ''; out.textContent = ''; return; }
      typed += k; out.textContent = typed;
      if (typed.length < 2) return;
      if (+typed === sum.answer) return end(true);
      if (++wrong === 3) return end(false);
      fresh(); out.textContent = 'Try this one';
    };
  });
}
