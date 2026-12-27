// 单词对决 · 双人联机答题服务器（部署在用户自己的 VPS 上）
// 模式：solo 独立答题（同题不同序，各答各的，比分数与用时）/ race 抢答（同题同时，先答对得分）
// 词库：ECDICT 开源词典（MIT）筛选的高中 + 四级高频词 1800 个，见 words.json
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3002;
const PUBLIC = path.join(__dirname, 'public');
const WORDS = JSON.parse(fs.readFileSync(path.join(__dirname, 'words.json'), 'utf8'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };


// ---------- 设备统计（后台用）----------
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const ADMIN_PASS = process.env.ADMIN_PASS || 'change-me';
let devices = {};
try {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  devices = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'devices.json'), 'utf8'));
} catch (e) { devices = {}; }
let saveTimer = null;
function saveDevices() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(path.join(DATA_DIR, 'devices.json'), JSON.stringify(devices, null, 1)); } catch (e) {}
  }, 300);
}
const regionCache = {};
function lookupRegion(ip, cb) {
  if (!ip || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|::ffff:127\.)/.test(ip)) return cb('本地/内网');
  if (regionCache[ip]) return cb(regionCache[ip]);
  const clean = ip.replace('::ffff:', '');
  http.get('http://ip-api.com/json/' + clean + '?lang=zh-CN&fields=status,country,regionName,city', r => {
    let d = ''; r.on('data', c => d += c);
    r.on('end', () => {
      let region = '未知地区';
      try { const j = JSON.parse(d); if (j.status === 'success') region = [j.country, j.regionName, j.city].filter(Boolean).join(' '); } catch (e) {}
      regionCache[ip] = region; cb(region);
    });
  }).on('error', () => cb('未知地区'));
}
function touchDevice(id, info, ip) {
  if (!id || typeof id !== 'string' || id.length > 64) return;
  const now = Date.now();
  const d = devices[id] || (devices[id] = {
    id, model: '', name: '', ip: '', region: '查询中…',
    firstSeen: now, lastSeen: now, opens: 0, openLog: [], wins: 0, losses: 0, draws: 0,
  });
  if (info.model) d.model = String(info.model).slice(0, 60);
  if (info.name) d.name = String(info.name).slice(0, 20);
  if (info.ua) d.ua = String(info.ua).slice(0, 200);
  d.ip = ip; d.lastSeen = now;
  if (info.open) { d.opens++; d.openLog.push(now); if (d.openLog.length > 100) d.openLog = d.openLog.slice(-100); }
  lookupRegion(ip, region => { d.region = region; saveDevices(); });
  saveDevices();
}

// ---------- 意见反馈 ----------
let feedback = [];
try { feedback = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'feedback.json'), 'utf8')); } catch (e) { feedback = []; }
function saveFeedback() {
  try { fs.writeFileSync(path.join(DATA_DIR, 'feedback.json'), JSON.stringify(feedback, null, 1)); } catch (e) {}
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const clientIp = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
  if (urlPath === '/api/device' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      try { const j = JSON.parse(body); touchDevice(j.deviceId, { ...j, open: true }, clientIp); } catch (e) {}
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
    });
    return;
  }
  if (urlPath === '/api/admin/stats') {
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    if (q.get('pass') !== ADMIN_PASS) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"密码不对"}'); }
    const list = Object.values(devices).sort((a, b) => b.lastSeen - a.lastSeen);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ devices: list, now: Date.now() }));
  }
  if (urlPath === '/api/feedback' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 8192) req.destroy(); });
    req.on('end', () => {
      try {
        const j = JSON.parse(body);
        const text = String(j.text || '').trim().slice(0, 1000);
        if (!text) { res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end('{"error":"内容不能为空"}'); }
        const item = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          name: String(j.name || '').trim().slice(0, 20) || '匿名',
          type: ['改进建议', '发现 Bug', '想要新功能', '其他'].includes(j.type) ? j.type : '改进建议',
          text, time: Date.now(), region: '查询中…',
        };
        feedback.unshift(item);
        if (feedback.length > 500) feedback = feedback.slice(0, 500);
        saveFeedback();
        lookupRegion(clientIp, region => { item.region = region; saveFeedback(); });
        res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}');
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end('{"error":"提交失败"}');
      }
    });
    return;
  }
  if (urlPath === '/api/admin/feedback') {
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    if (q.get('pass') !== ADMIN_PASS) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"密码不对"}'); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ feedback, now: Date.now() }));
  }
  if (urlPath === '/api/admin/feedback/delete' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      try {
        const j = JSON.parse(body);
        if (j.pass !== ADMIN_PASS) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"密码不对"}'); }
        feedback = feedback.filter(f => f.id !== j.id);
        saveFeedback();
        res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}');
      } catch (e) { res.writeHead(400); return res.end('{}'); }
    });
    return;
  }
  if (urlPath === '/admin') urlPath = '/admin.html';
  if (urlPath === '/feedback') urlPath = '/feedback.html';
  if (urlPath === '/admin/feedback') urlPath = '/feedback-admin.html';
  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size, words: WORDS.length }));
  }
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.join(PUBLIC, path.normalize(urlPath));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------- 工具 ----------
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];

function makeQuestions(count, mode) {
  const chosen = shuffle(WORDS.slice()).slice(0, count);
  return chosen.map((word, i) => {
    let type;
    if (mode === 'race') type = i % 3 === 2 ? 'zh2en' : 'en2zh';
    else type = i % 5 === 4 ? 'spell' : (i % 5 === 2 ? 'zh2en' : 'en2zh');
    const q = { word, type };
    if (type !== 'spell') {
      const distractors = [];
      const usedM = new Set([word.m]), usedW = new Set([word.w]);
      while (distractors.length < 3) {
        const c = pick(WORDS);
        if (usedW.has(c.w) || usedM.has(c.m)) continue;
        usedW.add(c.w); usedM.add(c.m); distractors.push(c);
      }
      q.options = shuffle([word, ...distractors]).map(o => type === 'en2zh' ? o.m : o.w);
      q.answerIdx = q.options.indexOf(type === 'en2zh' ? word.m : word.w);
    }
    return q;
  });
}
function publicQuestion(q, idx, total) {
  const base = { idx, total, type: q.type, lv: q.word.lv, pos: q.word.pos };
  if (q.type === 'en2zh') return { ...base, prompt: q.word.w, phonetic: q.word.p, options: q.options };
  if (q.type === 'zh2en') return { ...base, prompt: q.word.m, options: q.options };
  return { ...base, prompt: q.word.m, hint: q.word.w[0] + ' ' + '_ '.repeat(q.word.w.length - 1).trim(), len: q.word.w.length };
}

// ---------- 房间 ----------
const rooms = new Map();       // code -> room
let playerSeq = 1;

function newCode() {
  let code;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));
  return code;
}
function send(p, obj) { if (p && !p.bot && p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(obj)); }
function broadcast(room, obj) { room.players.forEach(p => send(p, obj)); }
function publicPlayer(p) { return { id: p.id, name: p.name, emoji: p.emoji, color: p.color, ready: p.ready, bot: !!p.bot }; }
function lobbyState(room) {
  return { t: 'lobby', code: room.code, mode: room.mode, count: room.count, players: room.players.map(publicPlayer) };
}
function makeBot() {
  return {
    id: playerSeq++, name: '机器人小词', emoji: '🤖', color: '#9775fa', ready: true, bot: true,
    skill: 0.72, // 答对概率
  };
}
function createRoom(mode, count, host, withBot) {
  const room = {
    code: newCode(), mode, count,
    players: [host], state: 'lobby',
    questions: [], progress: {}, timers: [],
  };
  host.room = room;
  if (withBot) { const bot = makeBot(); bot.room = room; room.players.push(bot); }
  rooms.set(room.code, room);
  return room;
}
function clearTimers(room) { room.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); room.timers = []; }
function later(room, ms, fn) { const t = setTimeout(fn, ms); room.timers.push(t); return t; }

// ---------- 对局 ----------
function startMatch(room) {
  clearTimers(room);
  room.state = 'playing';
  room.questions = makeQuestions(room.count, room.mode);
  room.progress = {};
  room.players.forEach(p => {
    p.ready = false;
    room.progress[p.id] = {
      score: 0, correct: 0, answered: 0, totalTimeMs: 0, streak: 0, bestStreak: 0,
      order: room.mode === 'solo' ? shuffle(room.questions.map((_, i) => i)) : room.questions.map((_, i) => i),
      cursor: 0, records: [], locked: false, finished: false,
    };
  });
  broadcast(room, { t: 'countdown', mode: room.mode, count: room.count, players: room.players.map(publicPlayer) });
  later(room, 3200, () => {
    if (room.mode === 'solo') room.players.forEach(p => sendSoloQuestion(room, p));
    else nextRaceRound(room, 0);
  });
}

const SOLO_Q_MS = 20000, RACE_Q_MS = 15000;

// 独立模式：每人按自己的顺序答
function sendSoloQuestion(room, p) {
  const prog = room.progress[p.id];
  if (!prog || prog.finished) return;
  if (prog.cursor >= room.count) return finishSoloPlayer(room, p);
  const q = room.questions[prog.order[prog.cursor]];
  prog.currentQ = q; prog.qStart = Date.now(); prog.answeredCurrent = false;
  send(p, { t: 'question', ...publicQuestion(q, prog.cursor, room.count), timeMs: SOLO_Q_MS });
  prog.qTimer = later(room, SOLO_Q_MS + 400, () => {
    if (!prog.answeredCurrent && room.state === 'playing') answerSolo(room, p, null);
  });
  if (p.bot) botAnswerSolo(room, p, q);
}
function answerSolo(room, p, answer) {
  const prog = room.progress[p.id];
  if (!prog || prog.answeredCurrent || prog.finished || room.state !== 'playing') return;
  prog.answeredCurrent = true;
  clearTimeout(prog.qTimer);
  const q = prog.currentQ;
  const usedMs = Math.min(SOLO_Q_MS, Date.now() - prog.qStart);
  let correct = false;
  if (answer !== null && answer !== undefined) {
    correct = q.type === 'spell'
      ? String(answer).trim().toLowerCase() === q.word.w
      : +answer === q.answerIdx;
  }
  let gain = 0;
  if (correct) {
    const base = q.type === 'spell' ? 150 : 100;
    gain = base + Math.round((SOLO_Q_MS - usedMs) / SOLO_Q_MS * 50);
    prog.score += gain; prog.correct++; prog.streak++;
    prog.bestStreak = Math.max(prog.bestStreak, prog.streak);
  } else prog.streak = 0;
  prog.answered++; prog.totalTimeMs += usedMs;
  prog.records.push({ word: q.word.w, meaning: q.word.m, phonetic: q.word.p, type: q.type, correct, usedMs });
  send(p, {
    t: 'answerResult', correct, gain, score: prog.score, streak: prog.streak,
    correctAnswer: q.type === 'spell' ? q.word.w : q.options[q.answerIdx],
    word: q.word.w, meaning: q.word.m, phonetic: q.word.p,
  });
  // 同步对手进度
  room.players.forEach(o => {
    if (o.id !== p.id) send(o, { t: 'opponentProgress', answered: prog.answered, total: room.count, score: prog.score, correct: prog.correct });
  });
  prog.cursor++;
  later(room, p.bot ? 300 : 1250, () => sendSoloQuestion(room, p));
}
function finishSoloPlayer(room, p) {
  const prog = room.progress[p.id];
  prog.finished = true;
  send(p, { t: 'waitingOpponent', score: prog.score, correct: prog.correct, totalTimeMs: prog.totalTimeMs });
  if (room.players.every(x => room.progress[x.id].finished)) finishMatch(room);
}
function botAnswerSolo(room, bot, q) {
  const delay = 2200 + Math.random() * 5200;
  later(room, delay, () => {
    if (room.state !== 'playing') return;
    const prog = room.progress[bot.id];
    if (!prog || prog.currentQ !== q || prog.answeredCurrent) return;
    const right = Math.random() < bot.skill;
    let ans;
    if (q.type === 'spell') ans = right ? q.word.w : q.word.w + 'x';
    else ans = right ? q.answerIdx : (q.answerIdx + 1 + Math.floor(Math.random() * 3)) % 4;
    answerSolo(room, bot, ans);
  });
}

// 抢答模式：同一题同时作答
function nextRaceRound(room, idx) {
  if (room.state !== 'playing') return;
  if (idx >= room.count) return finishMatch(room);
  room.raceIdx = idx;
  const q = room.questions[idx];
  room.raceQ = q; room.raceStart = Date.now(); room.raceResolved = false;
  room.players.forEach(p => { room.progress[p.id].locked = false; });
  broadcast(room, { t: 'question', ...publicQuestion(q, idx, room.count), timeMs: RACE_Q_MS });
  room.raceTimer = later(room, RACE_Q_MS + 300, () => resolveRace(room, null));
  const bot = room.players.find(p => p.bot);
  if (bot) {
    const delay = 2600 + Math.random() * 6000;
    later(room, delay, () => {
      if (room.state !== 'playing' || room.raceResolved || room.raceIdx !== idx) return;
      const right = Math.random() < bot.skill;
      answerRace(room, bot, right ? q.answerIdx : (q.answerIdx + 1) % 4);
    });
  }
}
function answerRace(room, p, answer) {
  if (room.state !== 'playing' || room.raceResolved) return;
  const prog = room.progress[p.id];
  if (!prog || prog.locked) return;
  const q = room.raceQ;
  const usedMs = Date.now() - room.raceStart;
  const correct = +answer === q.answerIdx;
  if (correct) {
    const remain = Math.max(0, RACE_Q_MS - usedMs);
    let gain = 100 + Math.round(remain / RACE_Q_MS * 150);
    prog.streak++;
    if (prog.streak >= 2) gain += 20;
    prog.bestStreak = Math.max(prog.bestStreak, prog.streak);
    prog.score += gain; prog.correct++; prog.answered++; prog.totalTimeMs += usedMs;
    prog.records.push({ word: q.word.w, meaning: q.word.m, phonetic: q.word.p, type: q.type, correct: true, usedMs });
    room.players.forEach(o => {
      if (o.id !== p.id) {
        const op = room.progress[o.id];
        op.streak = 0; op.answered++;
        op.records.push({ word: q.word.w, meaning: q.word.m, phonetic: q.word.p, type: q.type, correct: false, usedMs: RACE_Q_MS });
      }
    });
    resolveRace(room, { winnerId: p.id, winnerName: p.name, gain, usedMs });
  } else {
    prog.locked = true; prog.streak = 0;
    send(p, { t: 'raceWrong', locked: true });
    broadcast(room, { t: 'raceLocked', playerId: p.id, name: p.name });
    if (room.players.every(x => room.progress[x.id].locked)) {
      room.players.forEach(x => {
        const xp = room.progress[x.id];
        xp.answered++;
        xp.records.push({ word: q.word.w, meaning: q.word.m, phonetic: q.word.p, type: q.type, correct: false, usedMs: RACE_Q_MS });
      });
      resolveRace(room, null);
    }
  }
}
function resolveRace(room, result) {
  if (room.raceResolved) return;
  room.raceResolved = true;
  clearTimeout(room.raceTimer);
  const q = room.raceQ;
  if (!result) {
    // 超时无人答对
    const already = room.players.every(x => room.progress[x.id].records.length > room.raceIdx);
    if (!already) room.players.forEach(x => {
      const xp = room.progress[x.id];
      if (xp.records.length <= room.raceIdx) {
        xp.answered++; xp.streak = 0;
        xp.records.push({ word: q.word.w, meaning: q.word.m, phonetic: q.word.p, type: q.type, correct: false, usedMs: RACE_Q_MS });
      }
    });
  }
  broadcast(room, {
    t: 'raceResult',
    winnerId: result ? result.winnerId : null,
    winnerName: result ? result.winnerName : null,
    gain: result ? result.gain : 0,
    correctAnswer: q.options[q.answerIdx],
    word: q.word.w, meaning: q.word.m, phonetic: q.word.p,
    scores: room.players.map(p => ({ id: p.id, name: p.name, score: room.progress[p.id].score, correct: room.progress[p.id].correct, streak: room.progress[p.id].streak })),
  });
  later(room, 2400, () => nextRaceRound(room, room.raceIdx + 1));
}

function finishMatch(room) {
  room.state = 'finished';
  clearTimers(room);
  const results = room.players.map(p => {
    const prog = room.progress[p.id];
    return {
      id: p.id, name: p.name, emoji: p.emoji, color: p.color, bot: !!p.bot,
      score: prog.score, correct: prog.correct, total: room.count,
      totalTimeMs: prog.totalTimeMs, bestStreak: prog.bestStreak, records: prog.records,
    };
  });
  const sorted = results.slice().sort((a, b) => b.score - a.score || a.totalTimeMs - b.totalTimeMs);
  const winnerId = sorted[0].score === sorted[1].score && sorted[0].totalTimeMs === sorted[1].totalTimeMs ? null : sorted[0].id;
  broadcast(room, { t: 'matchEnd', mode: room.mode, winnerId, results });
  if (room.players.length === 2 && room.players.every(p => !p.bot && p.deviceId)) {
    room.players.forEach(p => {
      const d = devices[p.deviceId];
      if (!d) return;
      if (!winnerId) d.draws++; else if (winnerId === p.id) d.wins++; else d.losses++;
      d.lastSeen = Date.now();
    });
    saveDevices();
  }
  room.players.forEach(p => { p.ready = !!p.bot; });
}

// ---------- 连接 ----------
const wss = new WebSocketServer({ server });
wss.on('connection', ws => {
  let me = null;
  const ensurePlayer = m => {
    if (!me) {
      me = {
        id: playerSeq++,
        name: String(m.name || '无名玩家').replace(/[<>&"']/g, '').slice(0, 10) || '无名玩家',
        emoji: ['🦊', '🐼', '🦁', '🐸', '🦄', '🐯', '🐰', '🐲'].includes(m.emoji) ? m.emoji : '🦊',
        color: /^#[0-9a-fA-F]{6}$/.test(m.color || '') ? m.color : '#ff6b6b',
        ready: false, bot: false, ws, room: null, deviceId: typeof m.deviceId === 'string' ? m.deviceId.slice(0, 64) : null,
      };
    } else {
      if (m.name) me.name = String(m.name).replace(/[<>&"']/g, '').slice(0, 10) || me.name;
      if (m.emoji) me.emoji = m.emoji;
      if (m.color && /^#[0-9a-fA-F]{6}$/.test(m.color)) me.color = m.color;
      if (typeof m.deviceId === 'string') me.deviceId = m.deviceId.slice(0, 64);
    }
    return me;
  };
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'create') {
      ensurePlayer(m);
      leaveRoom(me);
      const mode = m.mode === 'race' ? 'race' : 'solo';
      const count = [10, 15, 20].includes(m.count) ? m.count : 10;
      const room = createRoom(mode, count, me, !!m.bot);
      send(me, { ...lobbyState(room), t: 'joined', youId: me.id });
    } else if (m.t === 'join') {
      ensurePlayer(m);
      const room = rooms.get(String(m.code || '').trim());
      if (!room) return send(me, { t: 'error', text: '房间不存在，检查一下房间号' });
      if (room.players.length >= 2) return send(me, { t: 'error', text: '房间已经满了（2 人）' });
      if (room.state === 'playing') return send(me, { t: 'error', text: '这局已经开始了，等下一局' });
      leaveRoom(me);
      room.players.push(me); me.room = room; me.ready = false;
      send(me, { ...lobbyState(room), t: 'joined', youId: me.id });
      broadcast(room, lobbyState(room));
    } else if (!me || !me.room) {
      return;
    } else if (m.t === 'ready') {
      me.ready = !!m.ready;
      const room = me.room;
      broadcast(room, lobbyState(room));
      if (room.players.length === 2 && room.players.every(p => p.ready) && room.state !== 'playing') {
        startMatch(room);
      }
    } else if (m.t === 'answer') {
      const room = me.room;
      if (room.mode === 'solo') answerSolo(room, me, m.answer);
      else answerRace(room, me, m.answer);
    } else if (m.t === 'emote') {
      const e = ['😀', '😂', '😎', '🔥', '🎉', '👍', '💪', '拉完了', '再来一局', '回家种地去', '你别亏先人了', '我已经答完了就等你'].includes(m.e) ? m.e : '😀';
      if (e.length > 2 && me.room.players.some(p => p.bot)) return; // 快捷话语仅限真人对战
      broadcast(me.room, { t: 'emote', playerId: me.id, name: me.name, e });
    } else if (m.t === 'leave') {
      leaveRoom(me);
      send(me, { t: 'left' });
    }
  });
  ws.on('close', () => {
    if (!me) return;
    leaveRoom(me, true);
  });
  ws.on('error', () => {});
});

function leaveRoom(p, disconnected) {
  const room = p.room;
  if (!room) return;
  p.room = null; p.ready = false;
  room.players = room.players.filter(x => x !== p);
  const humans = room.players.filter(x => !x.bot);
  if (!humans.length) {
    clearTimers(room);
    rooms.delete(room.code);
    return;
  }
  if (room.state === 'playing') {
    clearTimers(room);
    room.state = 'lobby';
    broadcast(room, { t: 'opponentLeft', name: p.name });
  }
  room.players.forEach(x => { if (!x.bot) x.ready = false; });
  broadcast(room, lobbyState(room));
}

server.listen(PORT, '0.0.0.0', () => console.log(`单词对决服务器已启动 :${PORT}，词库 ${WORDS.length} 词`));
