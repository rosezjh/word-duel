'use strict';
const $ = id => document.getElementById(id);
// 背景静态字母（不移动）
(function letters() {
  const box = $('letters'), chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span');
    s.textContent = chars[Math.floor(Math.random() * 26)];
    s.style.left = Math.random() * 96 + 'vw';
    s.style.fontSize = 22 + Math.random() * 58 + 'px';
    s.style.top = Math.random() * 92 + '%';
    s.style.transform = 'rotate(' + (Math.random() * 50 - 25) + 'deg)';
    box.appendChild(s);
  }
})();
// ---------- 真人对战历史记录（存本机）----------
function loadHistory() {
  try { return JSON.parse(localStorage.getItem('wd_history') || '{}'); } catch (e) { return {}; }
}
function recordHumanResult(oppName, iWon, draw) {
  const h = loadHistory();
  h.total = h.total || { w: 0, l: 0 };
  h.vs = h.vs || {};
  h.vs[oppName] = h.vs[oppName] || { w: 0, l: 0 };
  let streak = +(localStorage.getItem('wd_loseStreak') || 0);
  if (!draw) {
    if (iWon) { h.total.w++; h.vs[oppName].w++; streak = 0; }
    else { h.total.l++; h.vs[oppName].l++; streak++; }
    localStorage.setItem('wd_history', JSON.stringify(h));
    localStorage.setItem('wd_loseStreak', String(streak));
  }
  return { h, streak };
}
function showHistory(oppName) {
  const h = loadHistory();
  const vs = (h.vs && h.vs[oppName]) || { w: 0, l: 0 };
  const total = h.total || { w: 0, l: 0 };
  $('historyMono').textContent = oppName[0] || '?';
  $('historyName').textContent = oppName;
  $('historyVs').innerHTML = '你和 ' + oppName + ' 对战<br>赢了 <span class="w">' + vs.w + ' 次</span> · 输了 <span class="l">' + vs.l + ' 次</span>';
  $('historyTotal').textContent = '真人对战总战绩：赢 ' + total.w + ' 次 · 输 ' + total.l + ' 次';
  $('historyOverlay').classList.add('on');
}
$('historyClose').onclick = () => $('historyOverlay').classList.remove('on');
$('historyOverlay').addEventListener('click', e => { if (e.target === $('historyOverlay')) $('historyOverlay').classList.remove('on'); });
// 点对手头像（字标）看和他的战绩
['monoOpp', 'sbMonoOpp'].forEach(id => {
  $(id).onclick = () => {
    const opp = players.find(p => p.id !== myId);
    if (opp && !opp.bot) showHistory(opp.name);
    else if (opp) toast('🤖 机器人不计入真人战绩');
  };
});
// 满屏文字雨 + 连败提示
function textRain(word, banner) {
  const box = $('rainBox'); box.innerHTML = ''; box.classList.add('on');
  for (let i = 0; i < 42; i++) {
    const d = document.createElement('div');
    d.className = 'rainWord'; d.textContent = word;
    d.style.left = Math.random() * 88 + 'vw';
    d.style.fontSize = (20 + Math.random() * 30) + 'px';
    d.style.animationDelay = (Math.random() * .7) + 's';
    d.style.opacity = .55 + Math.random() * .45;
    box.appendChild(d);
  }
  const b = $('streakBanner'); b.textContent = banner; b.classList.add('on');
  setTimeout(() => { box.classList.remove('on'); box.innerHTML = ''; b.classList.remove('on'); }, 2100);
}
// 欢迎卡片：停留 5 秒倒计时，之后点确定关闭；连点卡片 5 下可快速关闭
(function welcome() {
  const overlay = $('welcomeOverlay'), card = $('welcomeCard'), btn = $('welcomeBtn'), fill = $('welcomeBarFill');
  let left = 5, taps = 0, lastTap = 0;
  const close = () => overlay.classList.remove('on');
  const iv = setInterval(() => {
    left -= 0.1;
    fill.style.width = Math.min(100, (5 - left) / 5 * 100) + '%';
    if (left <= 0) {
      clearInterval(iv);
      btn.disabled = false; btn.textContent = '确定'; btn.classList.add('ready');
    } else {
      btn.textContent = '请阅读（' + Math.ceil(left) + '）';
    }
  }, 100);
  btn.onclick = () => { if (!btn.disabled) close(); };
  card.addEventListener('click', () => {
    const now = Date.now();
    taps = now - lastTap < 600 ? taps + 1 : 1;
    lastTap = now;
    if (taps >= 5) { clearInterval(iv); close(); }
  });
})();
// 键盘适配：界面高度跟随可视区域，拼写格子始终可见
function syncViewport() {
  const vv = window.visualViewport;
  const h = vv ? vv.height : innerHeight;
  document.documentElement.style.setProperty('--vvh', h + 'px');
  const kb = h < screen.height * 0.78 || document.activeElement === $('spellInput');
  document.body.classList.toggle('kb', kb);
  if (kb) setTimeout(() => { const z = $('qZone'); if (z) z.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80);
}
if (window.visualViewport) {
  visualViewport.addEventListener('resize', syncViewport);
  visualViewport.addEventListener('scroll', syncViewport);
}
addEventListener('resize', syncViewport);
syncViewport();
// 音效
let audioCtx = null;
function beep(f, d, type, vol, slide) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, audioCtx.currentTime + d);
    g.gain.setValueAtTime(vol || .11, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + d);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + d);
  } catch (e) {}
}
const sfx = {
  tap: () => beep(660, .07, 'sine', .06),
  good: () => { beep(880, .12, 'sine', .13); setTimeout(() => beep(1318, .18, 'sine', .13), 75); },
  bad: () => beep(210, .28, 'square', .07, 120),
  count: () => beep(523, .16, 'triangle', .14),
  go: () => beep(1046, .34, 'triangle', .16),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => beep(f, .32, 'triangle', .15), i * 135)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, .3, 'triangle', .12), i * 170)),
  mock: () => { // 嘲笑音效：三声下滑的“哇—哇—哇—”
    [466, 440, 415].forEach((f, i) => setTimeout(() => beep(f, .34, 'sawtooth', .05, f * .78), i * 300));
    setTimeout(() => beep(392, .7, 'sawtooth', .055, 262), 900);
  },
};
function toast(text) {
  const t = $('toast'); t.textContent = text; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
}
function confetti(n) {
  const box = $('confetti'), colors = ['#ffd93d', '#ff6b6b', '#2ee6a8', '#6be5ff', '#f783ac', '#ffb84d'];
  for (let i = 0; i < (n || 90); i++) {
    const c = document.createElement('div'); c.className = 'conf';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 2.2 + Math.random() * 1.8 + 's';
    c.style.animationDelay = Math.random() * .7 + 's';
    if (Math.random() < .4) c.style.borderRadius = '50%';
    box.appendChild(c); setTimeout(() => c.remove(), 5200);
  }
}

// ---------- 个人设置 ----------
let mode = 'solo', count = 10;
$('nick').value = localStorage.getItem('wd_name') || '';
$('modeSolo').onclick = () => setMode('solo');
$('modeRace').onclick = () => setMode('race');
function setMode(m) {
  mode = m; sfx.tap();
  $('modeSolo').classList.toggle('sel', m === 'solo');
  $('modeRace').classList.toggle('sel', m === 'race');
}
document.querySelectorAll('.chip').forEach(ch => {
  ch.onclick = () => {
    count = +ch.dataset.count; sfx.tap();
    document.querySelectorAll('.chip').forEach(x => x.classList.toggle('sel', x === ch));
  };
});

// ---------- 联机 ----------
let ws = null, myId = null, room = null, players = [], inMatch = false;
let myScore = 0, oppScore = 0, myAnswered = 0, oppAnswered = 0, totalQ = 10;
let timerInt = null, qDeadline = 0, qDuration = 0, answeredThis = false, myStreak = 0;

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
}
// 设备标识 + 打开上报（后台统计用）
let deviceId = localStorage.getItem('wd_deviceId');
if (!deviceId) {
  deviceId = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  localStorage.setItem('wd_deviceId', deviceId);
}
function deviceModel() {
  const ua = navigator.userAgent;
  const m = ua.match(/Android [^;]+;\s*([^;)]+?)(?:\s+Build\/|;|\))/);
  if (m) return m[1].trim();
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  return '未知设备';
}
fetch('/api/device', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ deviceId, model: deviceModel(), ua: navigator.userAgent, name: localStorage.getItem('wd_name') || '' }),
}).catch(() => {});
function profile() {
  const name = $('nick').value.trim().slice(0, 10) || ('玩家' + Math.floor(100 + Math.random() * 900));
  localStorage.setItem('wd_name', name);
  return { name, deviceId };
}
function connect(cb) {
  if (ws && ws.readyState === 1) return cb();
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(proto + '//' + location.host);
  ws.onopen = cb;
  ws.onmessage = ev => handle(JSON.parse(ev.data));
  ws.onclose = () => {
    if (inMatch || room) { toast('连接断开了，回到首页'); resetToHome(); }
    ws = null;
  };
  ws.onerror = () => { $('homeErr').textContent = '连不上游戏服务器，检查网络后重试'; };
}
function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
function resetToHome() {
  inMatch = false; room = null; players = [];
  $('countOverlay').classList.remove('on');
  show('home');
}

$('createBtn').onclick = () => { sfx.tap(); $('homeErr').textContent = ''; connect(() => send({ t: 'create', mode, count, ...profile() })); };
$('botBtn').onclick = () => { sfx.tap(); connect(() => send({ t: 'create', mode, count, bot: true, ...profile() })); };
$('joinBtn').onclick = () => {
  const code = $('roomCodeInput').value.trim();
  if (!/^\d{4}$/.test(code)) { $('homeErr').textContent = '请输入 4 位数字房间号'; return; }
  sfx.tap(); $('homeErr').textContent = '';
  connect(() => send({ t: 'join', code, ...profile() }));
};
$('readyBtn').onclick = () => {
  const me = players.find(p => p.id === myId);
  send({ t: 'ready', ready: !(me && me.ready) }); sfx.tap();
};
$('leaveLobbyBtn').onclick = () => { send({ t: 'leave' }); resetToHome(); };
$('rematchBtn').onclick = () => { send({ t: 'ready', ready: true }); toast('已准备，等对手也准备好就开局'); };
$('homeBtn').onclick = () => { send({ t: 'leave' }); resetToHome(); };
['😀', '😂', '😎', '🔥', '🎉'].forEach(e => {
  ['emoteRow', 'emoteRowQuiz'].forEach(rowId => {
    const b = document.createElement('button'); b.textContent = e;
    b.onclick = () => { send({ t: 'emote', e }); sfx.tap(); };
    $(rowId).appendChild(b);
  });
});
['拉完了', '再来一局', '回家种地去', '你别亏先人了', '我已经答完了就等你'].forEach(t => {
  ['phraseRow', 'phraseRowQuiz'].forEach(rowId => {
    const b = document.createElement('button'); b.textContent = t;
    b.onclick = () => { send({ t: 'emote', e: t }); sfx.tap(); };
    $(rowId).appendChild(b);
  });
});
$('lobbyBack').onclick = () => { send({ t: 'leave' }); resetToHome(); };
$('quizBack').onclick = () => { send({ t: 'leave' }); inMatch = false; resetToHome(); toast('已退出对局'); };

function updatePhraseVisibility() {
  const opp = players.find(p => p.id !== myId);
  const showPhrases = !opp || !opp.bot; // 快捷话语仅限真人对战
  $('phraseRow').style.display = showPhrases ? 'flex' : 'none';
  $('phraseRowQuiz').style.display = showPhrases ? 'flex' : 'none';
}
function renderLobby() {
  updatePhraseVisibility();
  if (!room) return;
  $('roomCodeBig').textContent = room.code;
  $('lobbyMode').textContent = (room.mode === 'race' ? '⚡ 抢答对决' : '🧠 独立答题') + ' · ' + room.count + ' 题';
  const me = players.find(p => p.id === myId);
  const opp = players.find(p => p.id !== myId);
  if (me) {
    $('monoMe').textContent = me.name[0] || '我'; $('nameMe').textContent = me.name;
    $('stateMe').textContent = me.ready ? '✅ 已准备' : '未准备';
    $('cardMe').classList.toggle('ready', !!me.ready);
    $('readyBtn').textContent = me.ready ? '取消准备' : '我准备好了';
  }
  if (opp) {
    $('monoOpp').textContent = opp.name[0] || '?'; $('nameOpp').textContent = opp.name;
    $('stateOpp').textContent = opp.ready ? '✅ 已准备' : '未准备';
    $('cardOpp').classList.toggle('ready', !!opp.ready);
  } else {
    $('monoOpp').textContent = '?'; $('nameOpp').textContent = '等待对手…';
    $('stateOpp').textContent = '把房间号发给朋友';
    $('cardOpp').classList.remove('ready');
  }
}
function updateScoreBar(popMe, popOpp) {
  $('sbMePts').textContent = myScore;
  $('sbOppPts').textContent = oppScore;
  $('sbMeBar').style.width = (totalQ ? myAnswered / totalQ * 100 : 0) + '%';
  $('sbOppBar').style.width = (totalQ ? oppAnswered / totalQ * 100 : 0) + '%';
  $('sbMeProg').textContent = myAnswered + '/' + totalQ;
  $('sbOppProg').textContent = oppAnswered + '/' + totalQ;
  if (popMe) { const e = $('sbMePts'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  if (popOpp) { const e = $('sbOppPts'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  $('streak').textContent = myStreak >= 2 ? '🔥 ' + myStreak + ' 连对' : '';
}
function startTimer(ms) {
  clearInterval(timerInt);
  qDuration = ms; qDeadline = Date.now() + ms;
  const bar = $('timerBar');
  bar.style.width = '100%';
  timerInt = setInterval(() => {
    const remain = Math.max(0, qDeadline - Date.now());
    bar.style.width = (remain / qDuration * 100) + '%';
    if (remain <= 0) clearInterval(timerInt);
  }, 80);
}
function renderQuestion(q) {
  answeredThis = false;
  totalQ = q.total;
  $('qMeta').textContent = '第 ' + (q.idx + 1) + '/' + q.total + ' 题';
  $('qTypeTag').textContent = q.type === 'en2zh' ? '英译汉' : q.type === 'zh2en' ? '汉译英' : '拼写挑战';
  $('qLvTag').textContent = q.lv + (q.pos ? ' · ' + q.pos : '');
  const prompt = $('qPrompt');
  prompt.textContent = q.prompt;
  prompt.className = q.type === 'en2zh' ? '' : 'zh';
  fitPrompt(prompt, q.type === 'en2zh');
  $('qPhonetic').textContent = q.phonetic ? '/' + q.phonetic + '/' : '';
  $('qHint').style.display = 'none';
  const card = $('qZone');
  card.classList.remove('slideIn', 'shake'); void card.offsetWidth; card.classList.add('slideIn');
  $('feedback').textContent = ''; $('feedback').className = '';
  const opts = $('options');
  opts.innerHTML = '';
  $('spellRow').style.display = q.type === 'spell' ? 'flex' : 'none';
  $('spellTip').style.display = q.type === 'spell' ? 'block' : 'none';
  if (q.type === 'spell') {
    setupSpell(q.hint);
    setTimeout(() => $('spellInput').focus(), 350);
  } else {
    q.options.forEach((text, i) => {
      const b = document.createElement('button');
      b.className = 'opt';
      const letter = document.createElement('span'); letter.className = 'letter'; letter.textContent = 'ABCD'[i];
      const span = document.createElement('span'); span.textContent = text;
      b.appendChild(letter); b.appendChild(span);
      b.onclick = () => answer(i, b);
      opts.appendChild(b);
    });
  }
  startTimer(q.timeMs);
}
function fitPrompt(el, singleLine) {
  // 英文单词必须一行显示完整：字号从大到小试到放得下为止
  let size = singleLine ? 46 : 38;
  el.style.fontSize = size + 'px';
  if (!singleLine) return;
  const maxW = Math.min(innerWidth, 440) - 44;
  while (size > 19 && el.scrollWidth > maxW) {
    size -= 2;
    el.style.fontSize = size + 'px';
  }
}
addEventListener('resize', () => {
  const el = $('qPrompt');
  if (el && el.className !== 'zh') fitPrompt(el, true);
});
function lockOptions(chosenBtn, correctText, wasCorrect) {
  document.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    const text = b.children[1].textContent;
    if (text === correctText) b.classList.add('correct');
    else if (b === chosenBtn && !wasCorrect) b.classList.add('wrong');
    else b.classList.add('dim');
  });
}
let lastChosenBtn = null;
function answer(i, btn) {
  if (answeredThis) return;
  answeredThis = true; lastChosenBtn = btn;
  btn.style.borderColor = '#ffd93d';
  send({ t: 'answer', answer: i });
}
// ---------- 拼写：字母填进橙色横线格子 ----------
let spellFirst = '', spellLen = 0;
function setupSpell(hint) {
  const parts = String(hint || '').trim().split(/\s+/);
  spellFirst = parts[0] || '';
  spellLen = parts.length;
  const input = $('spellInput');
  input.value = ''; input.disabled = false;
  input.maxLength = Math.max(0, spellLen - 1);
  const box = $('spellSlots');
  box.className = ''; box.innerHTML = '';
  const fs = spellLen > 11 ? 19 : spellLen > 8 ? 24 : 30;
  for (let i = 0; i < spellLen; i++) {
    const d = document.createElement('div');
    d.className = 'slot' + (i === 0 ? ' given' : '');
    d.style.fontSize = fs + 'px';
    d.textContent = i === 0 ? spellFirst : '';
    box.appendChild(d);
  }
  renderSpellSlots();
}
function renderSpellSlots() {
  const typed = $('spellInput').value;
  const slots = $('spellSlots').children;
  for (let i = 1; i < slots.length; i++) {
    slots[i].textContent = typed[i - 1] || '';
    slots[i].classList.toggle('cur', i === typed.length + 1 && !answeredThis);
  }
}
$('spellSlots').onclick = () => $('spellInput').focus();
$('spellInput').addEventListener('focus', () => {
  document.body.classList.add('kb');
  setTimeout(() => $('qZone').scrollIntoView({ block: 'start', behavior: 'smooth' }), 320);
});
$('spellInput').addEventListener('blur', () => setTimeout(syncViewport, 120));
$('spellInput').addEventListener('input', () => {
  const input = $('spellInput');
  input.value = input.value.replace(/[^a-zA-Z]/g, '').toLowerCase().slice(0, Math.max(0, spellLen - 1));
  renderSpellSlots(); // 不自动提交，点「提交」按钮才判题
});
$('spellBtn').onclick = submitSpell;
$('spellInput').addEventListener('keydown', e => { if (e.key === 'Enter') submitSpell(); e.stopPropagation(); });
function submitSpell() {
  if (answeredThis) return;
  const v = spellFirst + $('spellInput').value.trim();
  if (!v) return;
  answeredThis = true; lastChosenBtn = null;
  $('spellInput').disabled = true;
  renderSpellSlots();
  send({ t: 'answer', answer: v });
}

function handle(m) {
  if (m.t === 'error') { $('homeErr').textContent = m.text; toast(m.text); }
  else if (m.t === 'joined' || m.t === 'lobby') {
    if (m.youId) myId = m.youId;
    room = { code: m.code, mode: m.mode, count: m.count };
    players = m.players;
      if (!inMatch) { show('lobby'); renderLobby(); }
    else renderLobby();
  }
  else if (m.t === 'countdown') {
    inMatch = true; players = m.players; updatePhraseVisibility();
    myScore = oppScore = myAnswered = oppAnswered = myStreak = 0; totalQ = m.count;
    const me = players.find(p => p.id === myId), opp = players.find(p => p.id !== myId);
    $('sbMeWho').textContent = me ? me.name : '我';
    $('sbOppWho').textContent = opp ? opp.name : '对手';
    $('sbMonoMe').textContent = me ? (me.name[0] || '我') : '我';
    $('sbMonoOpp').textContent = opp ? (opp.name[0] || '?') : '?';
    updateScoreBar();
    $('oppNote').textContent = '';
    show('quiz');
    const overlay = $('countOverlay'), num = $('countNum');
    overlay.classList.add('on');
    let n = 3;
    const tick = () => {
      num.textContent = n > 0 ? n : 'GO!';
      num.classList.remove('zoom'); void num.offsetWidth; num.classList.add('zoom');
      n > 0 ? sfx.count() : sfx.go();
      if (n-- > 0) setTimeout(tick, 850);
      else setTimeout(() => overlay.classList.remove('on'), 500);
    };
    tick();
  }
  else if (m.t === 'question') { renderQuestion(m); }
  else if (m.t === 'answerResult') {
    clearInterval(timerInt);
    myScore = m.score; myAnswered++; myStreak = m.streak;
    updateScoreBar(m.correct, false);
    lockOptions(lastChosenBtn, m.correctAnswer, m.correct);
    const fb = $('feedback');
    if (m.correct) {
      fb.textContent = '✅ 答对了 +' + m.gain + ' 分'; fb.className = 'good'; sfx.good();
      if (navigator.vibrate) navigator.vibrate(35);
    } else {
      fb.textContent = '❌ 正确答案：' + m.word + ' = ' + m.meaning; fb.className = 'bad'; sfx.bad();
      $('qZone').classList.add('shake');
      if (navigator.vibrate) navigator.vibrate(90);
    }
  }
  else if (m.t === 'opponentProgress') {
    oppAnswered = m.answered; oppScore = m.score;
    updateScoreBar(false, false);
    $('oppNote').textContent = '对手进度 ' + m.answered + '/' + m.total + ' 题 · ' + m.score + ' 分';
  }
  else if (m.t === 'waitingOpponent') {
    clearInterval(timerInt);
    $('feedback').textContent = '🎉 你答完了！等对手答完结算…'; $('feedback').className = 'good';
    $('options').innerHTML = ''; $('spellRow').style.display = 'none'; $('spellTip').style.display = 'none';
    $('qPrompt').textContent = '⏳'; $('qPrompt').className = ''; $('qPrompt').style.fontSize = '46px';
    $('qPhonetic').textContent = '你的成绩：' + m.score + ' 分 · 答对 ' + m.correct + ' 题';
    $('qHint').style.display = 'none';
  }
  else if (m.t === 'raceWrong') {
    document.querySelectorAll('.opt').forEach(b => { b.disabled = true; b.classList.add('dim'); });
    if (lastChosenBtn) { lastChosenBtn.classList.remove('dim'); lastChosenBtn.classList.add('wrong'); }
    $('feedback').textContent = '❌ 答错了，这题你被锁定，看对手答'; $('feedback').className = 'bad';
    $('qZone').classList.add('shake'); sfx.bad();
    if (navigator.vibrate) navigator.vibrate(90);
  }
  else if (m.t === 'raceLocked') {
    if (m.playerId !== myId) $('oppNote').textContent = '😏 ' + m.name + ' 答错被锁定，机会来了！';
  }
  else if (m.t === 'raceResult') {
    clearInterval(timerInt);
    myAnswered++; oppAnswered++;
    const meS = m.scores.find(s => s.id === myId), oppS = m.scores.find(s => s.id !== myId);
    if (meS) { myScore = meS.score; myStreak = meS.streak; }
    if (oppS) oppScore = oppS.score;
    const iWon = m.winnerId === myId;
    updateScoreBar(iWon, m.winnerId && !iWon);
    lockOptions(lastChosenBtn, m.correctAnswer, iWon);
    const fb = $('feedback');
    if (iWon) {
      fb.textContent = '⚡ 你抢到了 +' + m.gain + ' 分！'; fb.className = 'good'; sfx.good();
      if (navigator.vibrate) navigator.vibrate(40);
    } else if (m.winnerId) {
      fb.textContent = '💨 ' + m.winnerName + ' 先答对了 +' + m.gain + ' 分'; fb.className = 'bad'; sfx.bad();
    } else {
      fb.textContent = '⏰ 没人答对，答案：' + m.word + ' = ' + m.meaning; fb.className = 'bad';
    }
    $('oppNote').textContent = m.word + (m.phonetic ? ' /' + m.phonetic + '/ ' : ' ') + m.meaning;
  }
  else if (m.t === 'matchEnd') { inMatch = false; renderResult(m); }
  else if (m.t === 'opponentLeft') {
    inMatch = false;
    toast('👋 ' + m.name + ' 离开了房间');
    show('lobby');
  }
  else if (m.t === 'emote') {
    const s = document.createElement('div');
    s.className = 'floatEmote' + (m.e.length > 2 ? ' floatPhrase' : ''); s.textContent = m.e;
    s.style.left = (18 + Math.random() * 62) + 'vw'; s.style.bottom = '16vh';
    $('emoteFloat').appendChild(s); setTimeout(() => s.remove(), 2200);
    if (m.playerId !== myId) toast(m.name + ' ' + m.e);
  }
  else if (m.t === 'left') { resetToHome(); }
}

function fmtTime(ms) { return (ms / 1000).toFixed(1) + ' 秒'; }
function renderResult(m) {
  const me = m.results.find(r => r.id === myId);
  const opp = m.results.find(r => r.id !== myId);
  const iWon = m.winnerId === myId;
  const draw = !m.winnerId;
  $('cupEmoji').textContent = draw ? '🤝' : iWon ? '🏆' : '💪';
  $('resultTitle').textContent = draw ? '平局！' : iWon ? '🎉 你赢了！' : opp.name + ' 赢了';
  $('resultSub').textContent = draw ? '分数和用时都一样，太有默契了'
    : iWon ? '漂亮！单词功底更胜一筹' : '别灰心，看看下面的错词，再来一局';
  if (iWon) { confetti(110); sfx.win(); if (navigator.vibrate) navigator.vibrate([60, 60, 120]); }
  else if (!draw) sfx.lose();
  const oppPlayer = players.find(p => p.id !== myId);
  if (oppPlayer && !oppPlayer.bot) {
    const { h, streak } = recordHumanResult(opp.name, iWon, draw);
    const vs = h.vs[opp.name];
    $('resultSub').textContent += '｜对 ' + opp.name + '：赢 ' + vs.w + ' 输 ' + vs.l;
    if (!iWon && !draw) {
      setTimeout(() => sfx.mock(), 450); // 输给真人：嘲笑音效
      if (navigator.vibrate) navigator.vibrate([90, 60, 90]);
      if (streak === 3) setTimeout(() => textRain('拉完了', '你已经三连败了，拉完了！！！'), 900);
      else if (streak === 5) setTimeout(() => textRain('回家种地去', '要不回家种地去'), 900);
    }
  }
  const rows = [
    ['总分', me.score, opp.score, true],
    ['答对题数', me.correct + '/' + me.total, opp.correct + '/' + opp.total, me.correct >= opp.correct],
    ['总用时', fmtTime(me.totalTimeMs), fmtTime(opp.totalTimeMs), me.totalTimeMs <= opp.totalTimeMs],
    ['最高连对', me.bestStreak + ' 连', opp.bestStreak + ' 连', me.bestStreak >= opp.bestStreak],
  ];
  $('statBox').innerHTML =
    '<div class="statRow"><div class="v">' + me.name + '</div><div class="k">VS</div><div class="v">' + opp.name + '</div></div>' +
    rows.map(([k, a, b, meWin]) =>
      '<div class="statRow"><div class="v' + (meWin ? ' win' : '') + '">' + a + '</div><div class="k">' + k + '</div><div class="v' + (!meWin ? ' win' : '') + '">' + b + '</div></div>'
    ).join('');
  // 回顾：以我的记录为准，标注对手对错
  const oppMap = {};
  opp.records.forEach(r => oppMap[r.word] = r.correct);
  $('reviewList').innerHTML = me.records.map((r, i) =>
    '<div class="reviewItem" style="animation-delay:' + (i * 0.05) + 's">' +
    '<span class="mark">' + (r.correct ? '✅' : '❌') + '</span>' +
    '<div><div class="w">' + r.word + (r.phonetic ? ' <span style="color:rgba(255,255,255,.55);font-size:12.5px">/' + r.phonetic + '/</span>' : '') + '</div>' +
    '<div class="m">' + r.meaning + '</div></div>' +
    '<div class="who">你 ' + (r.correct ? '✓' : '✗') + '<br>对手 ' + (oppMap[r.word] ? '✓' : '✗') + '</div></div>'
  ).join('');
  show('result');
}
