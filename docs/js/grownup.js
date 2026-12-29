import { WORDS, COLORS, SHAPES, LANGS, langsFor } from './words.js';
import { settings, save, PACE, ADDED, recordings, recordingsPersist, putRecording, deleteRecording } from './store.js';
import { recKey, encodeBackup, decodeBackup } from './backup.js';
import { say, voiceFor, unlock, setMusic, compareVoices } from './sound.js';
import { ball, shape, car } from './art.js';

const picture = (w) => (w.kind === 'color' ? ball(w.id) : w.kind === 'shape' ? shape(w.id) : w.id === 'ball' ? ball('red') : w.id === 'car' ? car('blue') : w.n ? `<b class="yay">${w.n}</b>` : '<b class="yay">🎉</b>');
let installEvent = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });
export const installed = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

export function openPanel(host, close) {
  let at = 0, rec = null, busy = false, msg = '';
  const list = () => WORDS.flatMap((w) => langsFor(settings().lang).map((lang) => ({ w, lang, key: recKey(w.id, lang) })));

  host.innerHTML = `<div class="panel"><header><h1>Grown-up settings</h1><button id="resume" class="main">Keep playing</button><button id="home">Start screen</button></header>
  <section id="s-install" hidden><h2>Put it on the home screen</h2><p>It then opens full screen, like any other app.</p><button id="install">Add to home screen</button></section>
  <section><h2>Language</h2><div class="seg" id="lang"></div></section>
  <section><h2>Music</h2><p>It always drops down while a word is being said.</p><div class="seg" id="music"></div></section>
  <section><h2>Pace</h2><p>Normal follows the timing of toy-ball color videos. Tapping speeds up the loading.</p><div class="seg" id="pace"></div></section>
  <section><h2>Picture</h2><p>Automatic draws less if this device struggles. Choose Light if it stutters or gets hot.</p><div class="seg" id="picture"></div></section>
  <section><h2>Your voices</h2><p>Record each word so he hears your family. The device's built-in voice says any word you skip. Recordings never leave this device.</p><div id="rec"></div>
  <h3>Match the two voices</h3><p>All recordings already play at one even loudness, old ones too. This sets them against the built-in voice.</p><button id="match" class="main">Match automatically</button><p class="msg" id="match-msg" role="status"></p>
  <label for="bal">Or set it by ear</label><input id="bal" type="range" min="-15" max="18" step="1"><div class="ends"><span>Recordings quieter</span><span>Recordings louder</span></div><button id="ab">Hear both</button></section>
  <section><h2>Colors and shapes</h2><p>Turn off any he isn't ready for. At least two colors stay on.</p><div id="words"></div></section>
  <section><h2>Ready for the car?</h2><ul id="ready"></ul><button id="check">Check again</button></section>
  <section><h2>Stop him swiping out</h2><p>Android can pin this app to the screen.</p><p><b>Once:</b></p><ol><li>Search your device's Settings for “pin” and turn on app pinning.</li><li>If you see an option to ask for your PIN before unpinning, turn it on.</li><li>Search Settings for “navigation” and choose the three-button bar. With swipe navigation, swiping up and holding unpins the app.</li></ol><p><b>Each trip:</b></p><ol><li>Open this app, then tap the recent apps button.</li><li>Tap this app's icon above its picture and choose Pin.</li><li>To unpin, hold Back and Recent apps together.</li></ol></section></div>`;
  const $ = (s) => host.querySelector(s);
  $('#resume').onclick = () => { stopRec(); close(false); };
  $('#home').onclick = () => { stopRec(); close(true); };
  if (installEvent && !installed()) { $('#s-install').hidden = false; $('#install').onclick = async () => { installEvent.prompt(); await installEvent.userChoice; $('#s-install').hidden = true; installEvent = null; }; }

  const bal = $('#bal'), say2 = (t) => { $('#match-msg').textContent = t; };
  bal.value = settings().balance; bal.oninput = () => save({ balance: +bal.value });
  const both = () => list().filter((x) => recordings.has(x.key) && voiceFor(x.lang)).map((x) => ({ id: x.w.id, lang: x.lang }));
  const matching = async (fn) => {
    if (busy || rec) return;
    if (!both().length) return say2('Record at least one word first, in a language this device has a voice for.');
    busy = true; $('#match').disabled = $('#ab').disabled = true;
    try { await fn(); } catch { say2('That did not work. Check that the microphone is allowed, or set it by ear below.'); }
    busy = false; if ($('#match')) $('#match').disabled = $('#ab').disabled = false;
  };
  $('#match').onclick = () => matching(async () => {
    say2('Listening. Keep quiet for a few seconds, with the volume up and nothing plugged in.');
    const all = both(), words = [...all].sort((a, b) => b.id.length - a.id.length).slice(0, 3), off = await compareVoices(words);
    if (off === null) return say2('I could not hear the voices clearly. Turn the volume up, find a quieter spot and try again.');
    save({ balance: Math.max(-15, Math.min(18, Math.round(settings().balance + off))) }); bal.value = settings().balance;
    say2('Matched. Tap Hear both to check.');
  });
  $('#ab').onclick = () => matching(async () => { unlock(); const { id, lang } = both()[0]; say2('Built-in voice'); await say(id, lang, undefined, 'builtin'); say2('Your recording'); await say(id, lang); say2(''); });

  const drawLang = () => { $('#lang').innerHTML = [['en', 'English'], ['ko', '한국어'], ['both', 'Both']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${settings().lang === v}">${t}</button>`).join(''); };
  $('#lang').onclick = (e) => { const v = e.target.dataset?.v; if (!v) return; stopRec(); save({ lang: v }); at = 0; msg = ''; drawLang(); drawRec(); check(); };

  const drawMusic = () => { $('#music').innerHTML = [['off', 'Off'], ['soft', 'Soft'], ['full', 'Full']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${settings().music === v}">${t}</button>`).join(''); };
  $('#music').onclick = (e) => { const v = e.target.dataset?.v; if (v) { save({ music: v }); setMusic(4); drawMusic(); } };
  const drawPace = () => { $('#pace').innerHTML = Object.keys(PACE).map((v) => `<button data-v="${v}" aria-pressed="${settings().pace === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join(''); };
  $('#pace').onclick = (e) => { const v = e.target.dataset?.v; if (v) { save({ pace: v }); drawPace(); } };
  const drawPicture = () => { $('#picture').innerHTML = [['auto', 'Automatic'], ['light', 'Light']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${settings().picture === v}">${t}</button>`).join(''); };
  $('#picture').onclick = (e) => { const v = e.target.dataset?.v; if (v) { save({ picture: v }); drawPicture(); } };
  const drawWords = () => { $('#words').innerHTML = [...COLORS, ...SHAPES].map((w) => `<button data-w="${w.id}" aria-pressed="${settings().on.includes(w.id)}">${picture(w)}<span>${w.en}<br>${w.ko}</span></button>`).join(''); };
  $('#words').onclick = (e) => {
    const id = e.target.closest('button')?.dataset.w; if (!id) return;
    const on = settings().on, next = on.includes(id) ? on.filter((x) => x !== id) : [...on, id];
    if (COLORS.filter((c) => next.includes(c.id)).length < 2) return;
    save({ on: next }); drawWords();
  };

  function drawRec() {
    const all = list(), it = all[at], has = recordings.has(it.key), done = all.filter((x) => recordings.has(x.key)).length;
    const isNew = (x) => ADDED.includes(x.w.id) && !recordings.has(x.key), fresh = all.filter(isNew).length;
    const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    $('#rec').innerHTML = `<p class="count">${done} of ${all.length} recorded</p>${fresh ? `<button id="r-new">Next new word (${fresh} to record)</button>` : ''}
    <div class="card">${picture(it.w)}<div><strong>${it.w[it.lang]}${isNew(it) ? ' <em class="new">New</em>' : ''}</strong><span>${LANGS[it.lang].label}${has ? ', recorded' : ''}</span></div></div>
    <div class="row"><button id="r-prev">Back</button><button id="r-rec" class="${rec ? 'on' : 'main'}" ${canRecord ? '' : 'disabled'}>${rec ? 'Stop' : has ? 'Record again' : 'Record'}</button><button id="r-play" ${rec ? 'disabled' : ''}>Listen</button><button id="r-next">Next</button></div>
    <p class="msg" role="status">${canRecord ? '' : 'Recording is not available here. '}${recordingsPersist ? '' : 'This browser is not letting the app save recordings. '}</p>
    <div class="row small"><button id="r-del" ${has && !rec ? '' : 'disabled'}>Delete this one</button><button id="r-save" ${recordings.size && !rec ? '' : 'disabled'}>Save all to a file</button><label class="btn">Load a file<input id="r-load" type="file" accept=".json,application/json"></label></div>`;
    $('.msg').append(msg);
    const move = (d) => { stopRec(); msg = ''; at = (at + d + all.length) % all.length; drawRec(); };
    if (fresh) $('#r-new').onclick = () => { for (let i = 1; i <= all.length; i++) if (isNew(all[(at + i) % all.length])) return move(i); };
    $('#r-prev').onclick = () => move(-1);
    $('#r-next').onclick = () => move(1);
    $('#r-rec').onclick = () => (rec ? stopRec() : startRec(it));
    $('#r-play').onclick = async () => { if (busy) return; busy = true; unlock(); try { await say(it.w.id, it.lang); } finally { busy = false; } };
    $('#r-del').onclick = async () => { await deleteRecording(it.key); msg = 'Deleted. The built-in voice will say this one.'; drawRec(); check(); };
    $('#r-save').onclick = async () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([await encodeBackup([...recordings].map(([key, blob]) => ({ key, blob })))], { type: 'application/json' }));
      a.download = 'car-app-voices.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      msg = 'Saved to your downloads. Load that file on another device to use the same voices.'; drawRec();
    };
    $('#r-load').onchange = async (e) => {
      try { const got = decodeBackup(await e.target.files[0].text()); for (const g of got) await putRecording(g.key, g.blob); msg = `Loaded ${got.length} recording${got.length > 1 ? 's' : ''}.`; }
      catch (err) { msg = err.message; }
      drawRec(); check();
    };
  }
  async function startRec(it) {
    if (busy) return;
    busy = true; msg = '';
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { busy = false; msg = 'The microphone is blocked. Allow it for this app in your device settings, then try again.'; return drawRec(); }
    busy = false;
    const parts = [], m = new MediaRecorder(stream);
    rec = { m, t: setTimeout(stopRec, 4000) };
    m.ondataavailable = (e) => parts.push(e.data);
    m.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(parts, { type: (m.mimeType || 'audio/webm').split(';')[0] });
      try { if (blob.size) { await putRecording(it.key, blob); msg = 'Saved. Tap Listen to hear it.'; } } catch { msg = 'That could not be saved. The device may be out of space.'; }
      if (host.querySelector('#rec')) { drawRec(); check(); }
    };
    m.start(); msg = 'Say the word now.'; drawRec();
  }
  function stopRec() { if (!rec) return; const { m, t } = rec; rec = null; clearTimeout(t); if (m.state !== 'inactive') m.stop(); }

  async function check() {
    const rows = [];
    let offline = false;
    try { offline = !!navigator.serviceWorker?.controller && !!(await caches.match('index.html')) && !!(await caches.match('js/main.js')); } catch { /* not available here */ }
    rows.push(offline ? [1, 'Saved on this device, so it works with no internet.'] : [0, 'Not saved for offline yet. Stay online, close the app, open it again, then check.']);
    for (const lang of langsFor(settings().lang)) {
      const missing = WORDS.filter((w) => !recordings.has(recKey(w.id, lang))), v = voiceFor(lang), L = LANGS[lang].label;
      if (!missing.length) rows.push([1, `All ${L} words are recorded.`]);
      else if (v?.localService) rows.push([1, `${L}: the built-in voice will say ${missing.length} word${missing.length > 1 ? 's' : ''} you haven't recorded.`]);
      else rows.push([0, `${L}: this device may not have a built-in voice that works offline. Record these: ${missing.map((w) => w[lang]).join(', ')}.`]);
    }
    rows.push([installed() ? 1 : 0, installed() ? 'Opened from the home screen.' : 'Open it from the home screen icon to hide the browser bar.']);
    const ul = $('#ready'); if (!ul) return;
    ul.innerHTML = rows.map(([ok]) => `<li class="${ok ? 'ok' : 'todo'}"></li>`).join('');
    rows.forEach(([, t], i) => { ul.children[i].textContent = t; });
  }
  $('#check').onclick = check;
  drawLang(); drawMusic(); drawPace(); drawPicture(); drawWords(); drawRec(); check();
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* optional */ }
  return stopRec;
}
