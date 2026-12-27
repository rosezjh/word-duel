import csv, json, re, random
POS_RE = re.compile(r'^((?:n|vt|vi|v|a|adj|adv|prep|conj|pron|num|int|aux|art|abbr|pl|u|c)\.\s*)+')
rows = []
with open('/tmp/ECDICT-master/ecdict.csv', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        tags = (r['tag'] or '').split()
        if 'gk' not in tags and 'cet4' not in tags: continue
        w = (r['word'] or '').strip()
        if not re.fullmatch(r'[a-z]{3,14}', w): continue
        frq = int(r['frq'] or 0)
        if frq < 200 or frq > 5600: continue
        tr = (r['translation'] or '').replace('\\n', '\n').split('\n')[0].strip()
        m = POS_RE.match(tr)
        pos = m.group(0).strip() if m else ''
        meaning = POS_RE.sub('', tr)
        meaning = re.sub(r'\[[^\]]*\]', '', meaning).strip()
        parts = [p.strip() for p in re.split(r'[，,；;、]', meaning) if p.strip()]
        if not parts: continue
        meaning = parts[0]
        if len(parts) > 1 and len(meaning) <= 3:
            meaning = meaning + '，' + parts[1]
        if not re.search(r'[\u4e00-\u9fff]', meaning): continue
        if len(meaning) > 10 or len(meaning) < 1: continue
        if re.search(r'[A-Za-z0-9<>\(\)（）]', meaning): continue
        level = '高中' if 'gk' in tags else '四级'
        if 'gk' in tags and 'cet4' in tags: level = '高中·四级'
        rows.append({'w': w, 'm': meaning, 'p': (r['phonetic'] or '').strip(), 'pos': pos, 'lv': level, 'frq': frq})
# 去重（同词保留词频最高）
seen = {}
for r in rows:
    if r['w'] not in seen or r['frq'] < seen[r['w']]['frq']: seen[r['w']] = r
rows = sorted(seen.values(), key=lambda r: r['frq'])
print('candidates', len(rows))
# 分层抽样到约 1800：高频段密、低频段疏
target = 1800
if len(rows) > target:
    step = len(rows) / target
    rows = [rows[int(i * step)] for i in range(target)]
for r in rows: del r['frq']
random.Random(20261226).shuffle(rows)
out = '/home/hatch/workspace/word-duel/server/words.json'
with open(out, 'w', encoding='utf-8') as f:
    json.dump(rows, f, ensure_ascii=False)
from collections import Counter
print('final', len(rows), Counter(r['lv'] for r in rows))
print(rows[:12])
