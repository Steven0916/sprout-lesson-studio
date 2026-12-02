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
function buildStages(t, x, k, age) {
  const bands = bandsOfAge(age) || ['中'];
  const st = t.stages.map(s => ({ name: s.name, time: String(Math.max(3, Math.round(s.t * k))), body: fill(pick(s.body), x), ind: resolveInd(s.ind, bands) }));
  return [
    { name: '準備活動', time: st[0].time, body: '(一)準備與「' + x + '」有關的教具、圖卡與活動場地。\n(二)引起動機：' + st[0].body, ind: st[0].ind },
    { ...st[1], name: '發展活動' },
    { ...st[2], name: '綜合活動' },
    { name: '延伸活動', time: '', body: '將今天的經驗延伸到生活中，邀請幼兒回家與家人分享「' + x + '」的發現。', ind: '' },
  ];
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
    stages: buildStages(t, x, k, age),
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
