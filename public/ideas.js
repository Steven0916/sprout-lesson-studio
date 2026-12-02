const AGE_SCALE = { 幼幼班: 0.6, 小班: 0.75, 中小班: 0.85, 中班: 1, 中大班: 1.1, 大班: 1.2 };
const CORE = { newyear: '春聯', children: '玩具', dragonboat: '粽子', midautumn: '月餅', mothersday: '媽媽', christmas: '聖誕樹', earthday: '回收' };
Object.entries(CORE).forEach(([k, v]) => TEMPLATES[k].core = v);
const pick = a => a[Math.floor(Math.random() * a.length)];
const fill = (s, x) => s.replace(/\{x\}/g, x);

function detect(idea) {
  let best = 'general', score = 0;
  for (const [k, t] of Object.entries(TEMPLATES)) {
    const n = t.keys.reduce((c, w) => c + (idea.includes(w) ? 1 : 0), 0);
    if (n > score) { best = k; score = n; }
  }
  return best;
}

// 範本的活動過程為「一.準備活動（含引起動機）／二.發展活動／三.綜合活動／四.延伸活動」
function buildStages(t, x, k, age, key) {
  const bands = bandsOfAge(age) || ['中'];
  const st = t.stages.map(s => ({ name: s.name, time: String(Math.max(3, Math.round(s.t * k))), body: fill(pick(s.body), x), ind: resolveInd(s.ind, bands) }));
  return [
    { name: '準備活動', time: st[0].time, body: '(一)準備與「' + x + '」有關的教具、圖卡與活動場地。\n(二)引起動機：' + st[0].body, ind: st[0].ind },
    { ...st[1], name: '發展活動' },
    { ...st[2], name: '綜合活動' },
    { name: '延伸活動', ...extFor(key, x, k, bands) },
  ];
}

// 延伸活動（時間約 5 分鐘，依年齡層調整）：與其他階段一樣有內容、時間與課綱學習指標
function extFor(key, x, k, bands) {
  const E = EXT[key] || EXT_DEFAULT;
  return { time: String(Math.max(3, Math.round(5 * k))), body: fill(pick(E.bodies), x), ind: resolveInd(E.ind, bands) };
}

// 每個階段的「✨ 建議內容」：依活動名稱／主題與班別，為該階段產生內容、時間與學習指標（舊教案也能補齊）
function suggestStage(n) {
  const s = d.stages[n]; if (!s) return;
  const idea = String(d.name || d.theme || '').trim().slice(0, 20);
  if (!idea) { $('status').textContent = '請先填寫活動名稱或主題，才能產生建議內容'; return; }
  const key = detect(idea), t = TEMPLATES[key], k = AGE_SCALE[d.age] || 1, bands = bandsOfAge(d.age) || ['中'], nm = String(s.name || '');
  const from = i => ({ time: String(Math.max(3, Math.round(t.stages[i].t * k))), body: fill(pick(t.stages[i].body), idea), ind: resolveInd(t.stages[i].ind, bands) });
  let sug;
  if (/準備/.test(nm)) { const f = from(0); sug = { ...f, body: '(一)準備與「' + idea + '」有關的教具、圖卡與活動場地。\n(二)引起動機：' + f.body }; }
  else if (/引起|動機/.test(nm)) sug = from(0);
  else if (/發展/.test(nm)) sug = from(1);
  else if (/綜合|統整|總結/.test(nm)) sug = from(2);
  else if (/延伸/.test(nm)) sug = extFor(key, idea, k, bands);
  else { $('status').textContent = '階段名稱需為「準備活動／引起動機／發展活動／綜合活動／延伸活動」才能產生建議'; return; }
  const apply = () => { s.time = sug.time; s.body = sug.body; s.ind = sug.ind; save(); render(); $('status').textContent = '已為「' + nm + '」產生建議內容，可再自行修改'; };
  if (String(s.body || '').trim() || String(s.ind || '').trim()) ask('取代這個階段的內容？', '「' + nm + '」已有內容，建議內容會取代活動內容、時間與學習指標。', '取代', apply); else apply();
}

function generatePlan(idea, age, type) {
  const key = type && TEMPLATES[type] ? type : detect(idea);
  const t = TEMPLATES[key], k = AGE_SCALE[age] || 1;
  let x = idea.trim().slice(0, 20);
  // 只輸入節日名稱時（如「中秋」），改用代表物讓句子通順
  if (t.core && (t.keys.includes(x) || (x.length >= 2 && t.label.startsWith(x)))) x = t.core;
  return {
    ...blank(),
    intern: d.intern, cls: d.cls, date: d.date, // 保留已填的個人資料
    age, domains: [...t.domains], tags: t.label,
    theme: fill(t.theme, x),
    name: fill(pick(t.names), x),
    goals: t.goals.map(g => fill(g, x)).join('\n'),
    stages: buildStages(t, x, k, age, key),
    reflection: '',
    _hint: fill(t.refl, x),
  };
}

const ideaEl = $('idea'), typeEl = $('itype'), ageEl = $('iage');
const opt = ([k, t]) => '<option value="' + k + '">' + t.label + '</option>';
const all = Object.entries(TEMPLATES);
typeEl.innerHTML = '<option value="">自動判斷類型</option><optgroup label="一般主題">' + all.filter(([, t]) => !t.group).map(opt).join('') + '</optgroup><optgroup label="節慶主題">' + all.filter(([, t]) => t.group).map(opt).join('') + '</optgroup>';
const runGen = () => {
  const idea = ideaEl.value.trim();
  if (!idea) { $('status').textContent = '請先輸入點子'; ideaEl.focus(); return; }
  const plan = generatePlan(idea, ageEl.value, typeEl.value), hint = plan._hint;
  delete plan._hint;
  const go = () => { replace(plan); $('status').textContent = '已產生教案；可再按一次產生不同版本'; $('ihint').textContent = '省思提示：' + hint; };
  if (JSON.stringify(d) === JSON.stringify({ ...blank(), intern: d.intern, cls: d.cls, date: d.date })) go();
  else ask('產生教案？', '目前的內容將被新產生的教案取代（可從「版本紀錄」還原）。', '產生教案', go);
};
$('gen').onclick = runGen;
ideaEl.onkeydown = e => { if (e.key === 'Enter') runGen(); };
document.querySelectorAll('[data-eg]').forEach(b => b.onclick = () => { ideaEl.value = b.dataset.eg; runGen(); });
