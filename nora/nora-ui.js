// ===================== НОРА DARK ZAICHIK: интерфейс =====================
// Всё решает сервер (noraGet / noraAct / noraChat …), страница только показывает и анимирует.
// NZ.init({ root, assets:'nora/a/', call:(fn,args)=>Promise, me:{nick,avatar}, onCoins:(c)=>{}, proto:bool })
(function () {
  'use strict';
  var NZ = window.NZ = {}, C, K = NORA_C, V = null, UI = {}, busy = false, wait = false, T = null, typer = null, POLL = null;
  var EM = { calm: 0, joy: 1, angry: 2, sad: 3, shock: 4, sly: 5 }, DZF = { calm: 'dz_g2', joy: 'dz_f0', angry: 'dz_f2', sad: 'dz_f3', shock: 'dz_f4', sly: 'dz_f1' };
  var PI = { idle: 0, talk: 1, atk: 2, hit: 3, def: 4, win: 5 };
  var LS = (function () { try { return JSON.parse(localStorage.getItem('nz_ui') || '{}'); } catch (e) { return {}; } })();
  if (LS.snd === undefined) LS.snd = !matchMedia('(pointer:coarse)').matches; if (LS.others === undefined) LS.others = true;
  function lsSave() { try { localStorage.setItem('nz_ui', JSON.stringify(LS)); } catch (e) {} }
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function A(f) { return C.assets + f; }
  function face(g, em) { return g === 'dz' ? A(DZF[em || 'calm'] + '.jpg') : A(g + '_f' + EM[em || 'calm'] + '.jpg'); }
  function pose(g, p) { return g === 'dz' ? A('dz_body.webp') : g === 'mot' ? A('mot_p0.webp') : A(g + '_p' + K.G[g].poses[PI[p]] + '.webp'); }
  function F() { return K.FIELDS.find(function (f) { return f.id === V.run.fid; }); }
  function LVK(k) { return K.LV[k - 1]; }
  function R() { return V && V.run; }
  function lg(t) { if (!UI.ul) return; UI.log = (UI.log || []).concat([t]).slice(-8); UI.ul.replaceChildren(); UI.log.slice().reverse().forEach(function (x) { UI.ul.append(el('li', null, x)); }); }

  // ---------- звук ----------
  var AC = null;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (AC.state === 'suspended') AC.resume(); return AC; }
  function tone(f, d, type, vol, to, delay) { var a = ac(); if (!a) return; var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(vol || .06, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02); }
  function noise(d, vol, delay) { var a = ac(); if (!a) return; var n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0); for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n); var s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = vol || .08; s.connect(g).connect(a.destination); s.start(a.currentTime + (delay || 0)); }
  function sfx(k) { if (!LS.snd) return; try {
    if (k === 'dice') for (var i = 0; i < 5; i++) noise(.03, .05, i * .07);
    if (k === 'step') tone(520, .06, 'square', .035, 780);
    if (k === 'coin') { tone(988, .08, 'square', .05); tone(1319, .16, 'square', .05, null, .08); }
    if (k === 'hurt') { tone(330, .35, 'sawtooth', .07, 70); noise(.15, .06); }
    if (k === 'heal') [523, 659, 784].forEach(function (f, i) { tone(f, .12, 'triangle', .07, null, i * .08); });
    if (k === 'hit') { noise(.12, .1); tone(160, .15, 'square', .07, 60); }
    if (k === 'slash') tone(900, .18, 'sawtooth', .05, 120);
    if (k === 'win') [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, .14, 'square', .05, null, i * .11); });
    if (k === 'lose') [392, 330, 262, 196].forEach(function (f, i) { tone(f, .25, 'triangle', .07, null, i * .22); });
    if (k === 'snap') { noise(.05, .15); tone(1500, .3, 'sine', .05, 3000, .05); }
  } catch (e) {} }
  var MOTIF = { mot: [784, 880, 988, 1175], pan: [196, 233, 262, 196], hye: [659, 622, 659, 622, 880], mon: [392, 440, 523, 440], ibe: [440, 554, 659, 831], rhi: [131, 131, 196, 262], vul: [185, 175, 165, 156], dz: [220, 277, 220, 330, 311] };
  function motif(g) { if (!LS.snd) return; (MOTIF[g] || []).forEach(function (f, i) { tone(f, .18, g === 'dz' || g === 'vul' ? 'sawtooth' : 'square', .045, null, i * .16); }); }

  // ---------- рисунки ----------
  var PIPS = { 1: [[6, 6]], 2: [[3, 3], [9, 9]], 3: [[3, 3], [6, 6], [9, 9]], 4: [[3, 3], [9, 3], [3, 9], [9, 9]], 5: [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]], 6: [[3, 3], [9, 3], [3, 6], [9, 6], [3, 9], [9, 9]] };
  function dieSvg(n, red) { var s = '<svg viewBox="0 0 13 13" shape-rendering="crispEdges" role="img" aria-label="' + n + '"><path d="M2 0h9v1h1v1h1v9h-1v1h-1v1H2v-1H1v-1H0V2h1V1h1z" fill="#1b0f3a"/><path d="M2 1h9v1h1v9h-1v1H2v-1H1V2h1z" fill="#f3eeff"/><path d="M11 2h1v9h-1v1H2v-1h9z" fill="#b9a9e8"/><path d="M2 1h8v1H2zM1 2h1v7H1z" fill="#fff"/>';
    (PIPS[n] || []).forEach(function (p) { s += '<rect x="' + (p[0] - 1) + '" y="' + (p[1] - 1) + '" width="2" height="2" fill="' + (red ? '#d01c3a' : '#3b1f8a') + '"/>'; }); return s + '</svg>'; }
  function avaRects(str) { if (!/^[0-9a-d]{144}$/.test(str || '')) return ''; var s = ''; for (var i = 0; i < 144; i++) { var c = parseInt(str[i], 16); if (c) s += '<rect x="' + (i % 12) + '" y="' + ((i / 12) | 0) + '" width="1.03" height="1.03" fill="' + K.AVP[c] + '"/>'; } return s; }
  function sprRects(spr) { var pal = spr[0], h = ''; spr[1].forEach(function (row, y) { row.split('').forEach(function (ch, x) { if (pal[ch]) h += '<rect x="' + x + '" y="' + y + '" width="1.03" height="1.03" fill="' + pal[ch] + '"/>'; }); }); return h; }

  // ---------- верх ----------
  function shell(title) {
    var root = C.root; root.replaceChildren(); root.classList.add('nz');
    var top = el('div', 'top'); var h = el('h1', null, 'Нора Dark Zaichik'); h.append(el('small', null, title || 'вопросы по Marvel Rivals, кубики и стражи'));
    var sp = el('span', 'sp'), coins = el('span', 'pill'); coins.innerHTML = 'Монеты: <b>' + (V ? V.coins : '—') + '</b>'; UI.coins = coins;
    var snd = el('button', 'btn g', LS.snd ? '♪ Звук: вкл' : '♪ Звук: выкл'); snd.setAttribute('aria-pressed', LS.snd);
    snd.onclick = function () { LS.snd = !LS.snd; lsSave(); snd.textContent = LS.snd ? '♪ Звук: вкл' : '♪ Звук: выкл'; snd.setAttribute('aria-pressed', LS.snd); if (LS.snd) sfx('coin'); };
    top.append(h, sp, coins); if (V && V.title) { var tt = el('span', 'pill'); tt.innerHTML = 'Титул: <b>' + esc(V.title) + '</b>'; top.append(tt); } top.append(snd);
    var wrap = el('div', 'wrap'); root.append(top, wrap); return wrap;
  }
  function setCoins(c) { if (V) V.coins = c; if (UI.coins) UI.coins.innerHTML = 'Монеты: <b>' + c + '</b>'; if (C.onCoins) C.onCoins(c); }
  function err(e) { var m = (e && e.message) || String(e); if (UI.dl) { say('dz', 'sly', m, [{ t: 'Понятно', fn: idleOrPend }]); } else alert(m); }

  // ---------- главная ----------
  NZ.init = function (cfg) { C = cfg; load(); };
  NZ._dbg = function () { return { busy: busy, wait: wait, vpend: V && V.run && V.run.pend && V.run.pend.kind, dl: UI.dl && UI.dl.innerText.slice(0, 60) }; };
  function load() { var w = shell(); w.append(el('p', 'hint', 'Открываю нору…'));
    C.call('noraGet', []).then(function (v) { V = v; if (C.onCoins) C.onCoins(v.coins); if (V.run) game(); else home(); }).catch(function (e) { w.replaceChildren(el('p', null, (e && e.message) || String(e))); }); }
  var ORDER_T = { noTwo: function (f) { return 'Пройди поле «' + f + '» без двух кубиков'; }, hots: function (f) { return 'Осмотри все 3 точки на поле «' + f + '» и победи стража'; }, noHurt: function () { return 'Пройди любое поле, не потеряв ни одной жизни'; }, res: function () { return 'Победи стража, выбрав с ним уважение'; }, errand: function () { return 'Выполни поручение любого стража'; }, two3: function () { return 'Дойди до стража, бросив два кубика хотя бы 3 раза'; } };
  function home() {
    stopPoll(); UI = {}; var ap = shell();
    var h = el('div', 'hero'), im = el('img'); im.src = A('dz_body.webp'); im.alt = 'Dark Zaichik';
    var b = el('div', 'bub'); b.append(el('h2', null, 'Восемь полей. Восемь стражей. Одна нора.'), el('p', null, 'Кидай кубик, отвечай на вопросы по Marvel Rivals, говори со стражами — и дойди до моего склепа. Ошибёшься слишком много раз — копилка сгорит, а уровень начнётся заново.'));
    var md = el('div', 'mood'), mi = el('img'); mi.src = face('dz', 'sly'); mi.alt = ''; md.append(mi, el('span', null, 'Сегодня Dark Zaichik ' + V.mood + '.' + (V.night ? ' Ночь: награды ×1,5, видно только 3 клетки.' : ''))); b.append(md);
    h.append(im, b); ap.append(h);
    var o = V.order, of = K.FIELDS.find(function (x) { return x.id === o.fid; }), ob = el('div', 'order' + (o.done ? ' done' : ''));
    ob.append(el('b', null, o.done ? 'Заказ дня выполнен ✓' : 'Заказ дня'), el('span', null, ORDER_T[o.k](of ? of.name : '') + ' — ' + K.ORDER_PRIZE + ' монет.')); ap.append(ob);
    var rg = V.roamer, rb = el('div', 'roam'), ri = el('img'); ri.src = face(rg, 'sly'); ri.alt = ''; var rt = el('div'); rt.append(el('b', null, 'Страж недели: ' + K.G[rg].name), el('div', 'hint', 'Бродит по чужим полям и может устроить внезапную дуэль: 3 вопроса, нужно 2 верных. Победа — ×15 монет и тёплые отношения.')); rb.append(ri, rt); ap.append(rb);
    var L = el('div', 'lvls');
    K.LV.forEach(function (lv) { var lock = lv.k > V.open, c = el('div', 'lv' + (lock ? ' lock' : '')), fl = el('div', 'fl');
      [0, 1].forEach(function (j) { var Fd = K.FIELDS[(lv.k - 1) * 2 + j], d = el('div'); d.style.backgroundImage = 'url(' + A('board' + Fd.id + '.webp') + ')'; d.style.setProperty('--c', Fd.tint); var fi = el('img'); fi.src = face(Fd.g, 'calm'); fi.alt = K.G[Fd.g].name; d.append(el('span', null, Fd.name), fi); fl.append(d); });
      var i = el('div', 'in'); i.append(el('h3', null, lv.n), el('p', null, lv.d));
      var r1 = el('div', 'row'); r1.append(el('span', null, 'Вход: ' + (lv.fee ? lv.fee + ' монет' : 'бесплатно')), el('span', null, 'Приз: ' + lv.prize));
      var r2 = el('div', 'row'); r2.append(el('span', null, 'Жизни: ' + '♥'.repeat(lv.hp)), el('span', null, 'Ответ: ' + lv.t + ' с'));
      var bt = el('button', 'btn', lock ? 'Закрыто — пройди ' + K.LV[lv.k - 2].n : 'Войти в нору'); bt.disabled = lock || V.coins < lv.fee;
      bt.onclick = function () { doAct('start', lv.k); };
      i.append(r1, r2, bt); c.append(fl, i); L.append(c); });
    ap.append(L);
    var gl = el('div', 'gal'); gl.append(el('h3', null, 'Стражи норы')); var gs = el('div', 'gs');
    K.FIELDS.forEach(function (Fd) { var g = K.G[Fd.g], m = V.mem[Fd.g] || {}, c = el('div', 'gc'), im2 = el('img'); im2.src = face(Fd.g, m.beat ? 'sad' : 'sly'); im2.alt = '';
      var t = el('div'); t.append(el('b', null, g.name + ' · ' + Fd.name), el('small', null, g.who + '. Испытание: ' + g.style + '.'), el('small', null, 'Трюк — ' + g.trick));
      if (m.met) t.append(el('small', null, 'Встреч: ' + m.met + ' · побед над ним: ' + (m.beat || 0) + ' · поражений: ' + (m.lost || 0) + ' · отношения на неделе: ' + K.REL[(V.rel[Fd.g] || 0) + 3]));
      c.append(im2, t); gs.append(c); });
    gl.append(gs); ap.append(gl);
    var cl = el('div', 'gal'), have = Object.keys(V.cards).length; cl.append(el('h3', null, 'Коллекция стражей · ' + have + ' из 8'), el('p', 'hint', 'Победи стража — получишь его карточку. Соберёшь всех восьмерых — титул «Хранитель норы».'));
    var cs = el('div', 'cards'); K.FIELDS.forEach(function (Fd) { var g = Fd.g, c = el('div', 'card' + (V.cards[g] ? '' : ' lock')); c.style.setProperty('--c', Fd.tint); var im3 = el('img'); im3.src = face(g, V.cards[g] ? 'joy' : 'calm'); im3.alt = ''; c.append(im3, el('b', null, V.cards[g] ? K.G[g].name : '???'), el('small', null, V.cards[g] ? 'побед: ' + V.cards[g] : Fd.name)); cs.append(c); });
    cl.append(cs); ap.append(cl);
    var rc = el('div', 'gal'); rc.append(el('h3', null, 'Гонка недели'), el('p', 'hint', 'Время от входа в нору до награды уровня. Лучшие — в Вестнике по понедельникам.')); var tb = el('table', 'race'); rc.append(tb); ap.append(rc);
    C.call('noraRace', []).then(function (d) { raceTable(tb, d, rc); }).catch(function () { tb.replaceWith(el('p', 'hint', 'Таблица гонки сейчас недоступна.')); });
    var pt = el('div', 'gal'); pt.append(el('h3', null, 'Питомец-спутник'), el('p', 'hint', 'Ходит рядом с фишкой и раз за поле помогает. Доступны питомцы, купленные в магазине сайта.'));
    var ps = el('div', 'pets'), list = [['', { n: 'Без питомца', d: 'Иду один.' }]].concat(Object.keys(K.PETS).map(function (k) { return [k, K.PETS[k]]; }));
    list.forEach(function (x) { var id = x[0], pd = x[1], own = !id || V.pets.indexOf(id) >= 0, b2 = el('button'); b2.setAttribute('aria-pressed', V.pet === id);
      if (id) { var sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('viewBox', '0 0 8 8'); sv.setAttribute('shape-rendering', 'crispEdges'); sv.innerHTML = sprRects(pd.spr); b2.append(sv); }
      var t2 = el('span'); t2.append(el('b', null, pd.n), el('small', null, own ? pd.d : 'Есть в магазине сайта. ' + pd.d)); b2.append(t2); b2.disabled = !own;
      b2.onclick = function () { C.call('noraAct', ['pet', id]).then(function (o) { V = o.view; home(); }).catch(err); }; ps.append(b2); });
    pt.append(ps); ap.append(pt);
  }
  function raceTable(tb, d, box) { var fmt = function (ms) { var s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    tb.innerHTML = '<tr><th>Уровень</th><th>Игрок</th><th>Время</th><th>Бросков</th></tr>'; var any = false, me = C.me && C.me.nick;
    K.LV.forEach(function (lv) { (d.lv[lv.k] || []).slice(0, 5).forEach(function (x, i) { any = true; var tr = el('tr', x.nick === me ? 'me' : null); tr.append(el('td', null, i ? '' : lv.n), el('td', null, (i + 1) + '. ' + x.nick), el('td', null, fmt(x.ms)), el('td', null, String(x.rolls))); tb.append(tr); }); });
    if (!any) tb.replaceWith(el('p', 'hint', 'На этой неделе ещё никто не прошёл уровень. Будь первым!'));
    if (d.deep && d.deep.length) box.append(el('p', 'hint', 'Глубже всех в Dark Zaichik: ' + d.deep.slice(0, 3).map(function (x) { return x.nick + ' (' + (x.deep >= 100 ? 'склеп, клетка ' + (x.deep - 100) : 'корабль, клетка ' + x.deep) + ')'; }).join(', ') + '.')); }

  // ---------- действие → события → показ ----------
  function doAct(a, arg) {
    if (busy) return; busy = true; clearInterval(T); setBtns();
    if (a === 'roll' && UI.die) { sfx('dice'); UI.die.innerHTML = ''; var dd = (arg ? [1, 2] : [1]).map(function () { var x = el('div', 'die roll'); UI.die.append(x); return x; }); clearInterval(UI.spin); UI.spin = setInterval(function () { dd.forEach(function (x) { x.innerHTML = dieSvg(1 + Math.floor(Math.random() * 6)); }); }, 80); }
    return C.call('noraAct', [a, arg]).then(function (o) {
      var old = V; V = o.view; setCoins(V.coins);
      if (a === 'start') { busy = false; game(); return play(o.ev, old); }
      return play(o.ev, old);
    }).catch(function (e) { clearInterval(UI.spin); busy = false; setBtns(); err(e); });
  }
  function play(ev, old) {
    var q = Promise.resolve(); ev.forEach(function (e) { q = q.then(function () { return show(e); }); });
    return q.then(function () { busy = false; if (!V.run || !UI.dl) return; UI.pos = V.run.pos; UI.sh = V.run.sh; stat(); place(false); drawAll(); renderPend(); });
  }
  function msg(g, em, text) { return new Promise(function (res) { say(g, em, text, [{ t: 'Дальше', fn: function () { UI.msgRes = null; res(); } }]); UI.msgRes = res; }); }
  function show(e) {
    var r = V.run;
    switch (e.e) {
      case 'roll': if (!UI.spin) sfx('dice'); return rollAnim(e.d);
      case 'step': UI.pos = e.p; place(true); return sleep(170);
      case 'jump': UI.pos = e.p; place(true); if (e.trap) return msg('dz', 'joy', 'Ха! Обратно на старт поля.'); return sleep(350);
      case 'pick': lg('Подобрано: ' + e.got + '/' + e.n); fxText('+' + (K.ERRANDS[UI.g].ic || '✦'), K.ERRANDS[UI.g].col || '#ffd27a'); sfx('coin'); UI.picked = (UI.picked || 0) + 1; return sleep(120);
      case 'errandDone': lg('Поручение выполнено!'); fxText('Поручение ✓', '#6be3a0', null, true); return sleep(300);
      case 'shadow': UI.sh = e.sh; drawShd(); if (e.wake) return msg('dz', 'sly', 'Тень норы проснулась на старте поля. Она проходит ' + e.wake + ' клетки за ход. Догонит — заберёт жизнь. Два кубика помогут оторваться.'); return sleep(250);
      case 'catch': return msg('dz', 'joy', 'Тень догнала тебя! Минус жизнь. Она отступила… ненадолго.');
      case 'pet': var pm = { yeti: 'Тень почти догнала — но Йети рыкнул, и она отступила!', cat: 'Яма! Но Пиксельный кот приземлился на лапы — ты остаёшься на месте.', robot: 'Робот принёс «Огонёк».', thanos: 'Щёлк! Камень Души вернул тебе жизнь. Неизбежно.' };
        if (e.k === 'thanos') sfx('snap'); if (e.k === 'robot') { lg(pm.robot); return; } return msg('dz', 'shock', pm[e.k]);
      case 'hp': hpFx(e.d); lg((e.d > 0 ? '+' : '') + e.d + ' ♥' + (e.why ? ' (' + e.why + ')' : '')); return sleep(250);
      case 'bank': bankFx(e.d); lg((e.d > 0 ? '+' : '') + e.d + ' в копилку'); if (e.why === 'chest') return msg('dz', 'joy', K.DZ_LINES.chest + ' +' + e.d + '.'); if (e.why === 'seal') return msg('dz', 'joy', 'Печать норы раскрылась: +' + e.d + ' в копилку.'); return sleep(250);
      case 'lamp': fxText('+ огонёк', '#ffd27a'); puffAt(null, '#ffd27a', 10); lg('+1 «Огонёк»'); return sleep(250);
      case 'say': return sayKey(e);
      case 'taunt': var gg = K.G[e.g]; return msg(e.g, e.att === 'bold' ? 'angry' : 'sly', pick(gg.corr[e.att === 'bold' ? 'bold' : e.att ? 'res' : 'none'] || gg.corr.none));
      case 'rumor': sfx('coin'); return msg('dz', 'sly', 'Шёпот из стены… «' + K.G[e.g].secret + '»\n\nТеперь в разговоре со стражем у тебя будет особая реплика.');
      case 'meet': return meetShow(e);
      case 'errand': UI.err = { cells: e.cells }; drawItems(); lg('Поручение: ' + K.ERRANDS[UI.g].t); return sleep(100);
      case 'rel': lg('Отношения · ' + K.G[e.g].name + ': ' + K.REL[e.v + 3] + (e.why ? ' (' + e.why + ')' : '')); return;
      case 'att': var O = K.G[e.g].opts[e.k]; if (e.k === 'sp' && e.g === 'ibe') return; return talk(e.g, (O.r || []));
      case 'secret': var sr = K.G[e.g].secretRes; lg(sr[1]); return msg(e.g, sr[0][0], sr[0][1]);
      case 'errandPaid': var th = K.ERRANDS[e.g].thx; return msg(e.g, th[0], th[1]);
      case 'errandFail': return msg(e.g, 'sad', 'Поручение ты не выполнил. Жаль. Я надеялся.');
      case 'duel': UI.D = e.d; motif(e.d.g); arena('idle'); return sleep(400);
      case 'dhit': UI.D = e.d; arena('hit', true); var hl = pick(K.G[e.d.g].hit); if (e.k === 'draft1') hl = ['shock', 'Один стратег есть. Ещё один!']; if (e.k === 'armor') hl = ['angry', 'Броня треснула!']; if (e.k === 'armorOff') hl = ['angry', 'Броня пробита!']; return msg(e.d.g, hl[0], hl[1]);
      case 'dmiss': UI.D = e.d; arena('atk'); var ml = pick(K.G[e.d.g].miss); return msg(e.d.g, ml[0], ml[1]);
      case 'dheal': UI.D = e.d; arena(e.k === 'revive' ? 'win' : 'atk'); return msg(e.d.g, e.k === 'revive' ? 'joy' : 'sly', e.k === 'revive' ? 'Встаньте, мёртвые! Моё сердце снова бьётся.' : 'Глоток зелья… Ах, хорошо! Ещё одно сердце.');
      case 'draft': return msg('dz', 'sly', 'Драфт! Помнишь капитана с пятью хилами? Назови стратегов — два раза подряд.');
      case 'dwin': UI.D.H = 0; arena('def'); confetti(); sfx('win'); if (e.card) lg('Новая карточка: ' + K.G[e.g].name + '!');
        return talk(e.g, K.G[e.g].win).then(function () { if (e.card) return msg('dz', 'shock', 'Карточка «' + K.G[e.g].name + '» — в твоей коллекции!'); });
      case 'title': return msg('dz', 'joy', 'Вся коллекция стражей! Титул «' + e.t + '».');
      case 'order': sfx('win'); fxText('Заказ дня!', '#6be3a0', null, true); lg('Заказ дня выполнен: +' + e.c + ' монет'); return sleep(400);
      case 'hot': lg('Точка: ' + K.HOT[V.run ? V.run.fid : UI.fid][e.i].n); return;
      case 'boxes': return msg('dz', 'sly', 'В тайниках было: ' + e.all.map(function (x, i) { return ['Левый', 'Средний', 'Правый'][i] + ' — ' + { coins: 'золото', trap: 'ловушка', lamp: 'огонёк', empty: 'пусто' }[x]; }).join(', ') + '.');
      case 'roamWin': return msg(e.g, 'sad', 'Хм. Ты силён. Забирай ' + e.c + ' и иди своей дорогой.');
      case 'roamLose': return msg(e.g, 'joy', 'Слабовато. Жизнь — моя.');
      case 'ans': return ansShow(e);
      case 'streak': return;
      case 'cut': return;
      case 'field': if (UI.fid !== e.id) game(); return intro(e.id);
      case 'start': return;
      case 'end': sfx('win'); return endScreen(true, 'Уровень «' + LVK(e.lv).n + '» пройден', 'Приз ' + e.prize + ' + копилка ' + e.bank + ' = ' + e.tot + ' монет.' + (e.rep ? ' Повторное прохождение — награда меньше, полный приз только за первое.' : '') + (e.title ? ' Титул «' + e.title + '» уже в профиле — наденьте его в магазине.' : ''));
      case 'over': sfx('lose'); var lo = e.g === 'dz' ? ['joy', 'Жизни кончились. Копилка сгорела.'] : K.G[e.g].lose[0]; if (UI.D && e.g !== 'dz') arena('win');
        return msg(e.g, lo[0], lo[1]).then(function () { return endScreen(false, 'Нора тебя проглотила', 'Копилка (' + e.burn + ') сгорела. Уровень начнётся сначала — вход снова платный.'); });
    }
  }
  function sayKey(e) {
    var map = { up: ['dz', 'joy', K.DZ_LINES.up], dn: ['dz', 'sly', K.DZ_LINES.dn], dn2: ['dz', 'sly', 'Глубокая яма — с двумя кубиками падать больнее. Назад на 6.'], mood: ['dz', 'calm', 'Сегодня я ' + V.mood + '.'], portal: ['dz', 'sly', 'Печать норы — портал! Вперёд на 2.'],
      snake: ['dz', 'joy', 'Один и один. Змеиные глаза! Минус жизнь — за жадность.'], empty: ['dz', 'sly', 'Пусто. Только пыль.'], curse: ['dz', 'joy', '…и берёт плату: минус жизнь.'], noCurse: ['dz', 'shock', '…и в этот раз без платы. Повезло.'],
      bribed: [e.g, 'joy', 'Приятно иметь с тобой дело.'], nobribe: [e.g, 'angry', 'Посмотрим.'], prophecyOk: ['ibe', 'joy', 'Вижу… ты дойдёшь до конца зала. Вот тебе искра — используй, когда засомневаешься.'], prophecyBad: ['ibe', 'angry', 'Будущее не любит, когда его торопят. Минус две секунды — за наглость.'] };
    var m = map[e.k]; if (!m) return; if (['up', 'dn', 'dn2', 'portal'].indexOf(e.k) >= 0) { say(m[0], m[1], m[2]); return sleep(500); } return msg(m[0], m[1], m[2]);
  }
  function talk(g, lines) { var q = Promise.resolve(); (lines || []).forEach(function (l) { q = q.then(function () { return msg(g, l[0], l[1]); }); }); return q; }
  function meetShow(e) { var g = e.g, gg = K.G[g]; motif(g);
    var lines = e.lost && Math.random() < .7 ? gg.revenge : e.beat ? gg.again : gg.first; lines = lines.slice();
    if (e.met > 1 && e.att === 'bold' && g !== 'dz') lines.push(['angry', 'И не думай, что я забыл, как ты со мной разговаривал в прошлый раз.']);
    if (g === 'dz' && e.met > 1) lines.push(['sly', 'Я помню всех, кто сюда приходил. Даже того капитана, что взял в команду пятерых хилов. Не будь им.']);
    if (e.rel >= 2) lines.push(['joy', 'На этой неделе ты мне по душе. Помогу, чем смогу.']); if (e.rel <= -2) lines.push(['angry', 'На этой неделе я тебя не жалую. Не жди поблажек.']);
    return talk(g, lines); }
  function intro(fid) { var Fd = K.FIELDS.find(function (x) { return x.id === fid; }), g = K.G[Fd.g];
    return talk('dz', [['sly', V.run.fi === 0 ? 'Добро пожаловать на уровень «' + LVK(V.run.lv).n + '». Первое поле — ' + Fd.name + '.' : 'Поле второе — ' + Fd.name + '. Здесь сторожит ' + g.name + '.'], ['calm', 'Страж ждёт в конце тропы. Светящиеся печати — места, где он может с тобой заговорить. Кидай кубик.']]); }
  function rollAnim(d) { var had = !!UI.spin; clearInterval(UI.spin); UI.spin = null; return new Promise(function (res) { UI.die.innerHTML = ''; var ds = d.map(function () { var x = el('div', 'die roll'); UI.die.append(x); return x; }), n = 0;
    var sp = setInterval(function () { ds.forEach(function (x) { x.innerHTML = dieSvg(1 + Math.floor(Math.random() * 6)); }); if (++n > (had ? 2 : 6)) { clearInterval(sp); ds.forEach(function (x, i) { x.innerHTML = dieSvg(d[i], d.length > 1 && d[0] === d[1]); }); lg(d.length > 1 ? 'Два кубика: ' + d[0] + ' + ' + d[1] + ' = ' + (d[0] + d[1]) : 'Кубик: ' + d[0]); setTimeout(res, 150); } }, 70); }); }

  // ---------- экран поля ----------
  function game() {
    var r = V.run, Fd = F(), g = K.G[Fd.g]; UI = { log: UI.log || [], fid: Fd.id, g: Fd.g, pos: r.pos, sh: r.sh, err: r.err, D: r.duel, net: null };
    var ap = shell(Fd.name), gm = el('div', 'game'), bw = el('div', 'bw iris'); bw.style.setProperty('--tint', Fd.tint);
    var im = el('img'); im.src = A('board' + Fd.id + '.webp'); im.alt = 'Поле «' + Fd.name + '»'; bw.append(im);
    var NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'); sv.setAttribute('viewBox', '0 0 1000 1000');
    var h = '<defs><radialGradient id="nzTg"><stop offset="0" stop-color="#c9b6ff"/><stop offset="1" stop-color="#6a4ee0" stop-opacity="0"/></radialGradient><clipPath id="nzGc"><circle r="62"/></clipPath></defs>';
    Fd.path.forEach(function (c, i) { h += '<circle class="cell" data-i="' + i + '" cx="' + c[0] + '" cy="' + c[1] + '" r="46"/>'; if (c[2] === 'med') h += '<circle class="med" data-m="' + i + '" cx="' + c[0] + '" cy="' + c[1] + '" r="66"/>'; });
    var B = Fd.path[Fd.path.length - 1];
    h += '<g transform="translate(' + B[0] + ',' + (B[1] - 20) + ')"><g class="gface"><circle r="68" fill="' + Fd.tint + '"/><image href="' + face(Fd.g, 'sly') + '" x="-62" y="-62" width="124" height="124" clip-path="url(#nzGc)"/></g></g>';
    var pet = V.pet ? K.PETS[V.pet] : null;
    h += '<g id="nzOthers"></g><g id="nzHots"></g><g id="nzItems"></g><g id="nzShd" style="display:none"><circle r="44" fill="#12061f" opacity=".85"/><circle r="56" fill="none" stroke="#b04cff" stroke-width="4" opacity=".7"/><rect x="-20" y="-10" width="12" height="12" fill="#ff3b6b"/><rect x="8" y="-10" width="12" height="12" fill="#ff3b6b"/><path d="M-26 22h8v-6h8v6h8v-6h8v6h8v-6h8v6" stroke="#b04cff" stroke-width="4" fill="none"/></g>';
    h += '<g id="nzPet" style="display:none"><g transform="translate(-20,-20)"><svg width="40" height="40" viewBox="0 0 8 8" shape-rendering="crispEdges">' + (pet ? sprRects(pet.spr) : '') + '</svg></g></g>';
    var me = C.me || {};
    h += '<g id="nzTok"><g class="ti"><ellipse cy="44" rx="34" ry="9" fill="#000" opacity=".45"/><circle class="g" r="64" fill="url(#nzTg)"/><circle class="o" r="40"/>' + (me.avatar ? '<svg x="-30" y="-32" width="60" height="60" viewBox="0 0 12 12" shape-rendering="crispEdges">' + avaRects(me.avatar) + '</svg>' : '<text y="9" text-anchor="middle" font-size="26" font-weight="800" fill="#fff">' + esc((me.nick || 'Я')[0]) + '</text>') + '</g></g>';
    sv.innerHTML = h; bw.append(sv);
    var fx = el('div', 'fx'); bw.append(fx);
    var ft = el('div', 'ft', Fd.name); ft.append(el('small', null, 'Уровень «' + LVK(r.lv).n + '» · поле ' + (r.fi + 1) + ' из 2')); bw.append(ft);
    var pn = el('div', 'pn'), st = el('div', 'st'); pn.append(st);
    var gd = el('div', 'box gd'), gi = el('img'); gi.src = face(Fd.g, 'calm'); gi.alt = ''; var gt = el('div'); gt.append(el('b', null, 'Страж: ' + g.name + ' — ' + g.who), el('small', null, 'Испытание: ' + g.style + '. Сердец: ' + g.hearts + '.'), el('small', null, 'Трюк — ' + g.trick)); gd.append(gi, gt); pn.append(gd);
    var dl = el('div', 'box'); pn.append(dl); var near = el('div', 'box near'); near.hidden = true; pn.append(near);
    var ac2 = el('div', 'box act'), die = el('div', 'dice'); die.innerHTML = '<div class="die">' + dieSvg(6) + '</div>';
    var rb = el('button', 'btn', 'Бросить кубик'), rb2 = el('button', 'btn risk', 'Два кубика · риск'); rb2.title = 'Идёшь на сумму двух кубиков. Награды ×2, но ошибка стоит 2 жизни, ямы глубже. Дубль — «Глаза Dark Zaichik».';
    var ob = el('button', 'btn g', LS.others ? 'Скрыть игроков' : 'Показать игроков'); ob.onclick = function () { LS.others = !LS.others; lsSave(); ob.textContent = LS.others ? 'Скрыть игроков' : 'Показать игроков'; drawOthers(); };
    var nb = el('button', 'btn g', '✎ Записка'); nb.onclick = noteForm;
    var hb = el('button', 'btn g', '← В меню'); hb.onclick = function () { clearInterval(T); stopPoll(); C.call('noraLeave', []).catch(function () {}); C.call('noraGet', []).then(function (v) { V = v; home(); }); };
    var bc = el('div', 'bcol'); bc.append(rb, rb2, ob, nb, hb); ac2.append(die, bc); pn.append(ac2);
    var lgb = el('div', 'box'), ul = el('ul', 'log'); lgb.append(ul);
    var leg = el('div', 'legend'); leg.innerHTML = '<span><b>?</b>вопрос</span><span><b>1–4</b>вопрос ×N монет</span><span><b>↑</b>портал +3</span><span><b>↓</b>яма −3</span><span><b>!</b>событие / слух</span><span><b>◎</b>печать стража</span><span style="grid-column:1/-1"><b>◌</b>точки на картинке: подойди ближе чем на 2 клетки и нажми</span><span style="grid-column:1/-1"><b>☻</b>Тень: просыпается на 6-й клетке и идёт следом</span><span style="grid-column:1/-1"><b>⚂⚂</b>два кубика: награды ×2, ошибка −2 жизни, яма −6, дубль — вопрос, 1+1 — минус жизнь</span>'; leg.style.marginTop = '10px'; lgb.append(leg); pn.append(lgb);
    gm.append(bw, pn); ap.append(gm);
    Object.assign(UI, { bw: bw, sv: sv, st: st, dl: dl, near: near, die: die, rb: rb, rb2: rb2, ul: ul, fx: fx, Fd: Fd });
    rb.onclick = function () { doAct('roll', false); }; rb2.onclick = function () { doAct('roll', true); };
    UI.log.slice().reverse().forEach(function (x) { UI.ul.append(el('li', null, x)); });
    stat(); place(false); drawAll(); if (UI.D) arena('idle');
    startPoll(); netSync();
    if (!busy) renderPend();
  }
  function drawAll() { drawShd(); drawItems(); hots(); drawPet(); night(); drawOthers(); }
  function stat() { var r = V.run, st = UI.st; if (!st || !r) return; st.replaceChildren(); var p = function (t, b) { var s = el('span', 'pill'); s.innerHTML = t + ' <b>' + b + '</b>'; st.append(s); };
    p('Жизни', '♥'.repeat(Math.max(0, r.hp)) || '—'); p('Копилка', r.bank); p('Броски', V.rolls); if (r.lamp) p('Огонёк', r.lamp); if (V.night) p('Ночь', 'награды ×1,5'); if (V.pet) p('Питомец', K.PETS[V.pet].n + (r.petUsed ? ' (устал)' : ''));
    if (r.sh >= 0) p('Тень', (r.pos - r.sh) + ' кл. позади'); if (UI.net) p('На поле', UI.net.others.length + ' игр.'); if (r.secret) p('Слух', 'есть'); if (r.att) p('Тон', { res: 'уважение', bold: 'дерзость', sp: 'сделка' }[r.att]);
    p('Отношения', K.REL[(V.rel[UI.g] || 0) + 3]);
    if (r.err) p('Поручение', r.err.done ? 'выполнено' : r.err.fail ? 'провалено' : r.err.kind === 'collect' ? r.err.got + '/' + r.err.n : r.err.kind === 'streak' ? (r.streak || 0) + '/' + r.err.n : 'без потерь');
    if (r.risk) p('Риск', 'два кубика');
    setBtns(); }
  function setBtns() { if (!UI.rb) return; var dis = busy || wait || !V.run || !!V.run.pend || V.rolls <= 0; UI.rb.disabled = UI.rb2.disabled = dis; hots(); }
  function place(anim) { if (!UI.sv) return; var c = UI.Fd.path[UI.pos != null ? UI.pos : V.run.pos], t = UI.sv.querySelector('#nzTok'); t.style.transition = anim ? '' : 'none'; t.style.transform = 'translate(' + c[0] + 'px,' + c[1] + 'px)';
    if (anim) { var ti = t.querySelector('.ti'); ti.classList.remove('hop'); void ti.getBBox(); ti.classList.add('hop'); puffAt(c, '#c9b6ff', 4); sfx('step'); }
    var pos = UI.pos != null ? UI.pos : V.run.pos; UI.sv.querySelectorAll('.cell').forEach(function (x) { x.classList.toggle('vis', +x.dataset.i < pos); });
    UI.sv.querySelectorAll('.med').forEach(function (x) { x.style.display = V.run && V.run.seen && V.run.seen[x.dataset.m] ? 'none' : ''; });
    night(); drawPet(); }
  function drawShd() { var g = UI.sv && UI.sv.querySelector('#nzShd'); if (!g) return; var sh = UI.sh != null ? UI.sh : V.run.sh; if (sh < 0) { g.style.display = 'none'; return; } var c = UI.Fd.path[sh]; g.style.display = ''; g.style.transform = 'translate(' + (c[0] - 22) + 'px,' + (c[1] + 18) + 'px)'; }
  function drawItems() { var gi = UI.sv && UI.sv.querySelector('#nzItems'); if (!gi) return; var e = V.run && V.run.err && V.run.err.kind === 'collect' ? V.run.err : (UI.err && UI.err.cells ? UI.err : null), E = K.ERRANDS[UI.g], h = '';
    if (e && E && E.kind === 'collect') e.cells.forEach(function (i) { var c = UI.Fd.path[i]; h += '<g class="itm" transform="translate(' + (c[0] + 30) + ',' + (c[1] - 34) + ')"><circle r="20" fill="#000a" stroke="' + E.col + '" stroke-width="3"/><text y="8" text-anchor="middle" font-size="24" fill="' + E.col + '">' + E.ic + '</text></g>'; });
    gi.innerHTML = h; }
  function drawPet() { var g = UI.sv && UI.sv.querySelector('#nzPet'); if (!g) return; if (!V.pet) { g.style.display = 'none'; return; } var pos = UI.pos != null ? UI.pos : V.run.pos, c = UI.Fd.path[Math.max(0, pos - 1)], me = UI.Fd.path[pos];
    var x = pos ? c[0] : me[0] + 60, y = pos ? c[1] : me[1] + 10; g.style.display = ''; g.style.transform = 'translate(' + (x + 18) + 'px,' + (y + 8) + 'px)'; g.style.opacity = V.run.petUsed ? .45 : 1; }
  function night() { var b = UI.bw; if (!b || !V.run) return; var n = b.querySelector('.night'); if (!V.night) { if (n) n.remove(); return; } if (!n) { n = el('div', 'night'); b.insertBefore(n, UI.sv); } var c = UI.Fd.path[UI.pos != null ? UI.pos : V.run.pos]; n.style.setProperty('--x', c[0] / 10 + '%'); n.style.setProperty('--y', c[1] / 10 + '%'); }
  function hots() { if (!UI.sv || !V.run) return; var g = UI.sv.querySelector('#nzHots'); if (!g) return; var r = V.run, L = K.HOT[UI.fid] || [], hk = NORA_C_HOTK[UI.fid] || [], free = !busy && !wait && !r.pend, h = '', av = [];
    L.forEach(function (H, i) { var used = r.hot[i], ok = !used && Math.abs(r.pos - hk[i]) <= 2 && !(H.t === 'gamble' && r.bank < LVK(r.lv).per * 2), on = ok && free; if (on) av.push(i);
      h += '<g class="hot' + (on ? ' on' : '') + (used ? ' used' : '') + '" data-h="' + i + '" transform="translate(' + H.x + ',' + H.y + ')"><title>' + esc(H.n) + '</title><circle r="64" fill="#fff" fill-opacity="0.001"/><circle class="r" r="58"/><circle r="22" fill="#000c" stroke="' + (ok ? '#ffd27a' : '#ffffff55') + '" stroke-width="3" cy="-62"/><text y="-53" text-anchor="middle" font-size="24" font-weight="800" fill="' + (ok ? '#ffd27a' : '#fff') + '">' + K.HOT_IC[H.t] + '</text></g>'; });
    g.innerHTML = h; g.querySelectorAll('.hot.on').forEach(function (e) { e.onclick = function () { doAct('hot', +e.dataset.h); }; });
    var nb = UI.near; nb.replaceChildren(); nb.hidden = !av.length; if (nb.hidden) return;
    nb.append(el('b', null, 'Рядом есть что осмотреть')); var ch = el('div', 'ch'); av.forEach(function (i) { var H = L[i], b = el('button'); b.append(document.createTextNode(H.n), el('small', null, H.d)); b.onclick = function () { doAct('hot', i); }; ch.append(b); }); nb.append(ch); }
  function startPoll() { stopPoll(); POLL = setInterval(function () { if (document.visibilityState === 'visible' && !busy && C.root.isConnected) netSync(); }, 30000); }
  function stopPoll() { clearInterval(POLL); POLL = null; }

  // ---------- что ждёт ответа ----------
  function idleOrPend() { if (V && V.run) { wait = false; renderPend(); } }
  function renderPend() {
    var r = V.run; if (!r || !UI.dl || busy) return; var p = r.pend; wait = false; stat();
    if (!p) { if (UI.D && !r.duel) { var a = UI.bw.querySelector('.arena'); if (a) a.remove(); UI.D = null; }
      say('dz', 'sly', V.rolls > 0 ? pick(['Кидай. Нора ждёт.', 'Твой ход.', 'Кубик сам себя не бросит.']) : 'Броски на сегодня кончились. Новые 30 бросков — в 00:00 по Москве, заход и копилка сохранятся.'); return; }
    if (p.t === 'q') return qBox(p);
    var g = p.g || UI.g, gg = K.G[g] || K.G.dz;
    if (p.kind === 'errand') return say(g, 'calm', 'У меня есть поручение. ' + K.ERRANDS[g].t + ' Сделаешь — буду мягче в дуэли.', [{ t: 'Взяться за поручение', sub: 'выполнил — у стража −1 сердце, +монеты, отношения теплеют', fn: function () { doAct('choose', 'take'); } }, { t: 'Отказаться', sub: 'отношения чуть холоднее', fn: function () { doAct('choose', 'no'); } }]);
    if (p.kind === 'att') { var O = gg.opts, ch = [
        { t: O.res.t, sub: 'страж добрее: +4 секунды на дуэли, отношения теплеют', fn: function () { doAct('choose', 'res'); } },
        { t: O.bold.t, sub: 'страж злится: −4 секунды, но награда ×1,5; отношения холодеют', fn: function () { doAct('choose', 'bold'); } },
        { t: O.sp.t, sub: O.sp.sub + (p.cost ? ' (у тебя ' + V.coins + ')' : ''), dis: !p.can, fn: function () { doAct('choose', 'sp'); } }];
      if (r.chat < 3) ch.push({ t: 'Поговорить своими словами', sub: 'до 3 реплик за поле: страж может подобреть или обидеться', fn: chat });
      return say(g, 'calm', 'Ну? Что скажешь?', ch); }
    if (p.kind === 'pre') { var c2 = []; if (p.opts.indexOf('secret') >= 0) c2.push({ t: gg.secretOpt, sec: true, fn: function () { doAct('choose', 'secret'); } });
      c2.push({ t: 'Начать испытание', sub: 'сердец у стража: ' + p.hearts + (p.friend ? ' · по дружбе — подсказка в первом вопросе' : ''), fn: function () { doAct('choose', 'start'); } });
      if (r.chat < 3) c2.push({ t: 'Поговорить своими словами', sub: 'осталось реплик: ' + (3 - r.chat), fn: chat });
      return say(g, gg.pre[0][0], gg.pre[0][1], c2); }
    if (p.kind === 'bribe') return say(g, 'sly', 'Снова встретились. Скоро конец тропы… За ' + p.cost + ' монет из копилки — минус одно моё сердце.', [{ t: 'Заплатить ' + p.cost, sub: 'в копилке ' + r.bank, dis: r.bank < p.cost, fn: function () { doAct('choose', 'pay'); } }, { t: '«Я пройду и так»', fn: function () { doAct('choose', 'no'); } }]);
    if (p.kind === 'roam') { var rg = K.G[p.g]; motif(p.g); return say(p.g, 'sly', 'Сюрприз! Я — ' + rg.name + ', страж недели. Брожу по чужим полям и ищу соперников. Три вопроса: два верных — награда, иначе отдашь жизнь.', [{ t: 'Принять вызов', fn: function () { doAct('choose', 'go'); } }]); }
    if (p.kind === 'boxes') { var H = K.HOT[UI.fid][p.i]; return say('dz', 'sly', H.d + ' Выбирай.' + (p.ghost >= 0 ? ' Призрак шепчет, где ловушка.' : ''), [0, 1, 2].map(function (k) { return { t: ['Левый', 'Средний', 'Правый'][k], sub: p.ghost === k ? 'Призрак: «тут ловушка!»' : null, fn: function () { doAct('choose', String(k)); } }; })); }
    if (p.kind === 'gamble') { var H2 = K.HOT[UI.fid][p.i]; return say('dz', 'sly', H2.d + ' Ставка: ' + p.stake + '.', [{ t: 'Испытать удачу', fn: function () { doAct('choose', 'spin'); } }, { t: 'Не рисковать', fn: function () { doAct('choose', 'skip'); } }]); }
    if (p.kind === 'rest') { var H3 = K.HOT[UI.fid][p.i]; return say('dz', 'calm', H3.d + ' Цена: ' + p.cost + ' монет (из кошелька).', [{ t: 'Отдохнуть (+1 жизнь)', sub: 'монет: ' + V.coins, dis: !p.can, fn: function () { doAct('choose', 'rest'); } }, { t: 'Идти дальше', fn: function () { doAct('choose', 'skip'); } }]); }
    if (p.kind === 'dying') return say(UI.D ? UI.D.g : 'dz', 'sly', (UI.D ? 'Ты падаешь… ' : 'Жизни кончились. ') + 'Нора торгуется с умирающими: одна жизнь — ' + p.price + ' монет. Каждая следующая в этом заходе вдвое дороже.', [{ t: 'Купить жизнь за ' + p.price, sub: 'монет у тебя: ' + V.coins, dis: V.coins < p.price, fn: function () { doAct('choose', 'buy'); } }, { t: 'Сдаться', sub: 'копилка (' + r.bank + ') сгорит', fn: function () { doAct('choose', 'give'); } }]);
    if (p.kind === 'next') return say('dz', 'joy', p.last ? 'Оба поля пройдены. Забирай награду!' : 'Страж повержен. Дальше — второе поле.', [{ t: p.last ? 'Забрать награду' : 'На следующее поле', fn: function () { doAct('choose', 'go'); } }]);
  }

  // ---------- диалог ----------
  function say(g, em, text, choices) {
    var d = UI.dl; if (!d) return; if (UI.msgRes) { var fr = UI.msgRes; UI.msgRes = null; setTimeout(fr, 0); } d.replaceChildren(); clearInterval(typer); wait = !!(choices && choices.length);
    var who = K.G[g] || K.G.dz, w = el('div', 'dlg'), im = el('img', 'por pop'); im.src = face(g, em); im.alt = ''; w.style.setProperty('--pc', who.col); setTimeout(function () { im.classList.remove('pop'); }, 200);
    var t = el('div'); t.append(el('div', 'nm', who.name)); var tx = el('p', 'tx'); t.append(tx); w.append(im, t); d.append(w);
    var i = 0; typer = setInterval(function () { i += 2; tx.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typer); }, 18); tx.onclick = function () { clearInterval(typer); tx.textContent = text; };
    if (choices && choices.length) { var ch = el('div', 'ch'); choices.forEach(function (c) { var b = el('button', c.sec ? 'sec' : null); b.append(document.createTextNode(c.t)); if (c.sub) b.append(el('small', null, c.sub)); if (c.dis) b.disabled = true; b.onclick = function () { clearInterval(typer); ch.querySelectorAll('button').forEach(function (x) { x.disabled = true; }); c.fn(); }; ch.append(b); }); d.append(ch); }
    setBtns(); return d;
  }
  var QLINE = { cell: function (p) { return p.n > 1 ? 'Камень ×' + p.n + '. Ответишь — получишь в ' + p.n + ' раза больше.' : pick(K.DZ_LINES.q); }, trap: function () { return K.DZ_LINES.trap; }, pit: function () { return 'Я сегодня шутник. Ответишь — удержишься на краю ямы.'; },
    eyes: function () { return 'Дубль! «Глаза Dark Zaichik» смотрят на тебя. Ответ — ×5 монет, ошибка — минус жизнь.'; }, corr: function () { return K.G[UI.g].name + ' преграждает тропу: «Быстрый вопрос. Ответишь — пропущу с монетами, нет — заплатишь жизнью».'; },
    oracle: function () { return 'Оракул: «Ответь — получишь дар. Ошибёшься — заберу четверть копилки».'; }, beast: function () { return 'Отвечай быстро — у тебя 10 секунд!'; }, roam: function (p) { return 'Вопрос ' + p.n + ' из 3. Нужно 2 верных.'; },
    duel: function (p) { return p.draft ? 'Драфт пяти хилов: назови стратега!' : pick(['Следующий.', 'Ещё вопрос.', 'Не расслабляйся.', 'Дальше — сложнее.']); } };
  function qBox(p) {
    var r = V.run, sp = p.sp || 'dz', em = p.kind === 'trap' ? 'angry' : 'sly', intro = (r.risk && ['cell', 'trap', 'pit'].indexOf(p.kind) >= 0 ? 'Риск двух кубиков: ×2 или −2 жизни. ' : '') + (QLINE[p.kind] ? QLINE[p.kind](p) : '');
    if (p.kind === 'duel' && UI.D && UI.D.n === undefined && p.first) intro = K.G[sp].pre[0][1];
    var d = say(sp, em, intro, null); wait = true; setBtns();
    var Q = el('div', 'q'); Q.style.marginTop = '12px'; Q.append(el('div', 'meta', p.c || ''), el('h4', null, p.q));
    var tm = el('div', 'timer'), ti = el('i'); ti.style.width = Math.round(p.left / p.tt * 100) + '%'; tm.append(ti); Q.append(tm);
    var os = el('div', 'opts'), bs = p.o.map(function (x, k) { var b = el('button', 'opt', x); b.dataset.k = k; if (p.cut.indexOf(k) >= 0) { b.classList.add('gone'); b.disabled = true; } b.onclick = function () { fin(k); }; os.append(b); return b; }); Q.append(os);
    var ex = el('div'); Q.append(ex); UI.q = { bs: bs, Q: Q, ex: ex }; d.append(Q); if (innerWidth < 980) d.scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (r.lamp && !p.noLamp && p.o.length > 2) { var lb = el('button', 'btn g', 'Подуть на «Огонёк» — убрать неверные (' + r.lamp + ')'); lb.style.marginTop = '8px';
      lb.onclick = function () { lb.disabled = true; C.call('noraAct', ['lamp']).then(function (o) { V = o.view; var cut = o.ev[0].cut; bs.forEach(function (b, k) { if (cut.indexOf(k) >= 0) { b.classList.add('gone'); b.disabled = true; } }); lb.remove(); stat(); }).catch(function (e) { lb.remove(); lg(e.message); }); }; ex.append(lb); }
    if (p.lie != null) { var w = el('p', 'whis', K.G.hye.name + ' шепчет: «Пс-с… ответ — ' + p.o[p.lie] + '. Хе-хе.»'); if (p.mark) { w.textContent += ' (Ты знаешь: на втором вопросе она врёт.)'; bs[p.lie].classList.add('lie'); } ex.append(w); }
    var left = p.left, done = false, shuffled = false; clearInterval(T);
    T = setInterval(function () { left--; ti.style.width = Math.max(0, left / p.tt * 100) + '%';
      if (p.morok && !shuffled && p.tt - left >= 5) { shuffled = true; bs.forEach(function (b) { b.style.order = Math.floor(Math.random() * 9); }); os.style.display = 'flex'; os.style.flexDirection = 'column'; ex.append(el('p', 'res', 'Морок! Ирга перемешала ответы.')); }
      if (left <= 0) fin(null); }, 1000);
    function fin(k) { if (done) return; if (busy) { setTimeout(function () { fin(k); }, 200); return; } done = true; clearInterval(T); bs.forEach(function (b) { b.disabled = true; }); UI.q.k = k; doAct('answer', k); }
  }
  function ansShow(e) { var q = UI.q; if (!q) return; q.bs.forEach(function (b, j) { if (j === e.a) b.classList.add('ok'); else if (j === e.k) b.classList.add('bad'); }); q.ex.replaceChildren();
    var res = el('p', 'res', (e.ok ? 'Верно. ' : e.late || e.k == null ? 'Время вышло. ' : 'Неверно. ') + (e.why || '')); q.Q.append(res);
    if (!e.ok) sfx('hurt'); return new Promise(function (ok) { var nb = el('button', 'btn', 'Дальше'); nb.style.marginTop = '10px'; nb.onclick = function () { nb.remove(); ok(); }; q.Q.append(nb); nb.focus(); }); }

  // ---------- арена ----------
  function arena(p, shake) {
    var D = UI.D; if (!D) return; if (shake) sfx('hit'); if (p === 'atk') sfx('slash');
    var a = UI.bw.querySelector('.arena'); if (!a) { a = el('div', 'arena'); UI.bw.append(a); }
    a.replaceChildren(); var g = D.g, gg = K.G[g], ps = el('div', 'pose' + (g === 'dz' ? ' dz' : '') + (shake ? ' hit' : '') + (p === 'def' ? ' dead' : '') + (p === 'atk' ? ' atk' : '')); ps.style.backgroundImage = 'url(' + pose(g, p) + ')'; ps.setAttribute('role', 'img'); ps.setAttribute('aria-label', gg.name);
    var hr = el('div', 'hrts'); for (var i = 0; i < D.max; i++) { var on = i < D.H, ar = on && i === D.H - 1 && D.armor; hr.append(el('i', on ? (ar ? 'ar' : '') : 'off', ar ? '◆' : '♥')); }
    var tr = el('div', 'tr', D.armor ? 'Броня: ещё ' + D.armor + ' верных ответа, чтобы пробить первое сердце.' : D.draft === 2 ? 'Драфт пяти хилов: два верных про стратегов подряд (' + D.dc + '/2).' : 'Трюк — ' + gg.trick);
    var yo = el('div', 'hrts'); for (var j = 0; j < (V.run ? V.run.hp : 0); j++) yo.append(el('i', null, '♥'));
    a.append(el('h3', null, gg.name), hr, ps, tr, yo, el('div', 'tr', 'Твои жизни')); }

  // ---------- эффекты ----------
  function at(c) { return { x: Math.min(91, Math.max(9, c[0] / 10)), y: Math.max(12, c[1] / 10) }; }
  function cur() { return UI.Fd.path[UI.pos != null ? UI.pos : V.run.pos]; }
  function fxText(txt, col, c, big) { if (!UI.fx) return; var p = at(c || cur()), e = el('div', 'ftx' + (big ? ' big' : ''), txt); e.style.left = p.x + '%'; e.style.top = p.y + '%'; e.style.color = col; UI.fx.append(e); setTimeout(function () { e.remove(); }, 1400); }
  function puffAt(c, col, n) { if (RM || !UI.fx) return; var p = at(c || cur()); for (var i = 0; i < n; i++) { var e = el('i', 'px'), a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 30; e.style.left = p.x + '%'; e.style.top = (p.y + 3) + '%'; e.style.background = col; e.style.setProperty('--dx', Math.cos(a) * d + 'px'); e.style.setProperty('--dy', (Math.sin(a) * d * .5 - 10) + 'px'); UI.fx.append(e); (function (x) { setTimeout(function () { x.remove(); }, 700); })(e); } }
  function coins(n) { if (RM || !UI.fx) return; var p = at(cur()); for (var i = 0; i < n; i++) { var e = el('i', 'cn'); e.style.left = p.x + '%'; e.style.top = p.y + '%'; e.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px'); e.style.setProperty('--dy', (-60 - Math.random() * 70) + 'px'); e.style.animationDelay = (i * 30) + 'ms'; UI.fx.append(e); (function (x) { setTimeout(function () { x.remove(); }, 1100); })(e); } }
  function shake(col) { var b = UI.bw; b.classList.remove('shk'); void b.offsetWidth; b.classList.add('shk'); var f = el('div', 'flash'); f.style.background = col; UI.fx.append(f); setTimeout(function () { f.remove(); }, 500); }
  function confetti() { if (RM || !UI.fx) return; var cols = ['#ffd27a', '#9d7bff', '#6be3a0', '#ff6fd8', '#00e5ff']; for (var i = 0; i < 60; i++) { var e = el('i', 'cf2'); e.style.left = (10 + Math.random() * 80) + '%'; e.style.top = '-4%'; e.style.background = cols[i % 5]; e.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); e.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); e.style.animationDuration = (1.2 + Math.random() * 1.2) + 's'; e.style.animationDelay = (Math.random() * .4) + 's'; UI.fx.append(e); (function (x) { setTimeout(function () { x.remove(); }, 3000); })(e); } }
  function bankFx(d) { if (d > 0) { sfx('coin'); fxText('+' + d, '#ffd27a'); coins(Math.min(12, 3 + Math.round(d / 20))); } else if (d < 0) fxText(String(d), '#9a8fbf'); }
  function hpFx(d) { if (d < 0) { sfx('hurt'); fxText('−' + (-d) + ' ♥', '#ff5a6e', null, true); shake('#ff1e4a'); } else { sfx('heal'); fxText('+' + d + ' ♥', '#6be3a0', null, true); puffAt(null, '#6be3a0', 10); } }
  function endScreen(w, h, t) { clearInterval(T); stopPoll(); var ap = shell(); var b = el('div', 'box end'), im = el('img'); im.src = w ? A('dz_body.webp') : face('dz', 'joy'); im.alt = ''; if (!w) im.style.borderRadius = '16px';
    var bt = el('button', 'btn', 'В меню норы'); bt.onclick = function () { C.call('noraGet', []).then(function (v) { V = v; home(); }); }; b.append(im, el('h2', null, h), el('p', null, t), bt); ap.append(b); UI = {}; }

  // ---------- живой разговор ----------
  function chat() {
    var g = UI.g, gg = K.G[g], d = UI.dl; d.replaceChildren(); clearInterval(typer); wait = true; setBtns(); UI.chat = UI.chat || { h: [], em: 'calm' };
    var w = el('div', 'dlg'), im = el('img', 'por'); im.src = face(g, UI.chat.em); im.alt = ''; w.style.setProperty('--pc', gg.col);
    var t = el('div'); t.append(el('div', 'nm', gg.name + ' · разговор')); var hist = el('div', 'chat'); t.append(hist); w.append(im, t); d.append(w);
    if (!UI.chat.h.length) hist.append(el('p', 'gm', 'Говори. Я слушаю.')); UI.chat.h.slice(-6).forEach(function (m) { hist.append(el('p', m.u ? 'me' : 'gm', m.t)); });
    var left = 3 - V.run.chat, f = el('form', 'cf'), inp = el('input'); inp.maxLength = 200; inp.setAttribute('aria-label', 'Реплика стражу'); inp.placeholder = left > 0 ? 'Напиши стражу… (осталось: ' + left + ')' : 'Страж устал болтать'; inp.disabled = left <= 0;
    var sb = el('button', 'btn', 'Сказать'); sb.disabled = left <= 0; f.append(inp, sb); d.append(f);
    d.append(el('p', 'hint', 'Отвечает ИИ в образе стража. Вежливость и юмор улучшают отношения, грубость — портит.'));
    var bk = el('button', 'btn g', 'Закончить разговор'); bk.onclick = function () { wait = false; renderPend(); }; d.append(bk);
    f.onsubmit = function (ev) { ev.preventDefault(); var msgt = inp.value.trim(); if (!msgt) return; inp.disabled = sb.disabled = true; hist.append(el('p', 'me', msgt)); hist.append(el('p', 'gm', '…')); hist.scrollTop = 1e6;
      C.call('noraChat', [msgt]).then(function (o) { UI.chat.h.push({ u: 1, t: msgt }, { u: 0, t: o.reply }); UI.chat.em = o.emotion; V.run.chat = 3 - o.left; V.rel[g] = o.rel; (o.ev || []).forEach(function (e) { show(e); }); stat(); chat(); })
        .catch(function (e) { hist.lastChild.textContent = e.message; inp.disabled = sb.disabled = false; }); };
    setTimeout(function () { inp.focus(); }, 30);
  }

  // ---------- другие игроки и записки ----------
  function netSync() { if (!V || !V.run || !UI.Fd) return; C.call('noraMove', [UI.fid, V.run.pos]).then(function (n) { UI.net = n; drawOthers(); stat(); }).catch(function () {}); }
  function drawOthers() { var g = UI.sv && UI.sv.querySelector('#nzOthers'); if (!g) return; var N = UI.net; if (!LS.others || !N) { g.innerHTML = ''; return; } var Fd = UI.Fd, n = Fd.path.length, h = '', stack = {};
    N.others.forEach(function (o) { var k = Math.min(n - 1, o.p), j = stack[k] = (stack[k] || 0) + 1, c = Fd.path[k], dx = -26 - (j - 1) * 22, dy = -26 - (j - 1) * 10, nk = String(o.nick);
      h += '<g class="oth" transform="translate(' + (c[0] + dx) + ',' + (c[1] + dy) + ')"><title>' + esc(nk) + (o.ago ? ' · ' + o.ago + ' мин назад' : ' · сейчас здесь') + '</title><circle r="30" fill="#1b0f3a" stroke="' + (o.ago < 3 ? '#6be3a0' : '#ffffff66') + '" stroke-width="3"/><svg x="-22" y="-23" width="44" height="44" viewBox="0 0 12 12" shape-rendering="crispEdges">' + avaRects(o.ava) + '</svg>' + (o.ava ? '' : '<text y="9" text-anchor="middle" font-size="24" font-weight="800" fill="#fff">' + esc(nk[0] || '?') + '</text>') + '<rect x="-' + (nk.length * 6 + 8) + '" y="33" width="' + (nk.length * 12 + 16) + '" height="24" rx="6" fill="#000c"/><text y="51" text-anchor="middle" font-size="17" fill="#fff">' + esc(nk) + '</text></g>'; });
    var ns = {}; N.notes.forEach(function (x, i) { var k = Math.min(n - 1, x.p), j = ns[k] = (ns[k] || 0) + 1, c = Fd.path[k];
      h += '<g class="note" data-n="' + i + '" transform="translate(' + (c[0] + 30 + (j - 1) * 16) + ',' + (c[1] - 52 - (j - 1) * 12) + ')"><path d="M-18 -18h36v26h-22l-8 10v-10h-6z" fill="' + (x.mine ? '#9be8c0' : '#ffd27a') + '" stroke="#1b0f3a" stroke-width="3"/><text y="2" text-anchor="middle" font-size="18" font-weight="800" fill="#1b0f3a">✎</text><title>' + esc(x.nick) + ': ' + esc(x.text) + '</title></g>'; });
    g.innerHTML = h; g.querySelectorAll('.note').forEach(function (e) { e.onclick = function () { noteOpen(N.notes[+e.dataset.n]); }; }); }
  function noteOpen(x) { if (busy || wait || (V.run && V.run.pend)) return; var ch = []; if (!x.mine) ch.push({ t: '👍 Полезно (' + x.likes + ')', fn: function () { C.call('noraNoteLike', [x.id]).then(function (n) { UI.net = n; drawOthers(); lg('Отмечено как полезное.'); renderPend(); }).catch(function (e) { lg(e.message); renderPend(); }); } }); ch.push({ t: 'Закрыть', fn: renderPend });
    say('dz', 'calm', 'Записка от ' + x.nick + ': «' + x.text + '»' + (x.likes ? ' · полезно для ' + x.likes : ''), ch); }
  function noteForm() { if (wait || busy || (V.run && V.run.pend)) return; var d = UI.dl; d.replaceChildren(); wait = true; setBtns();
    var f = el('form', 'cf'), inp = el('input'); inp.maxLength = 60; inp.placeholder = 'Подсказка для других (до 60 символов)'; inp.setAttribute('aria-label', 'Текст записки'); var sb = el('button', 'btn', 'Оставить'); f.append(inp, sb);
    var er = el('p', 'hint'); er.style.color = '#ff8a9a'; var cb = el('button', 'btn g', 'Отмена'); cb.onclick = function () { wait = false; renderPend(); };
    d.append(el('b', null, 'Записка на этой клетке'), f, er, el('p', 'hint', 'Её увидят все, кто проходит это поле, 7 дней. Без мата и ссылок, до 3 записок в день. Организатор может удалить записку.'), cb);
    f.onsubmit = function (e) { e.preventDefault(); sb.disabled = true; C.call('noraNote', [UI.fid, V.run.pos, inp.value]).then(function (n) { UI.net = n; LS.others = true; lsSave(); drawOthers(); wait = false; lg('Записка оставлена.'); renderPend(); }).catch(function (x) { sb.disabled = false; er.textContent = x.message; }); };
    setTimeout(function () { inp.focus(); }, 30); }
})();
