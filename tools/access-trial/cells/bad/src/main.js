const $ = (id) => document.getElementById(id);
const FIRST = { days: 3, goal: 'build', shorter: false, supersets: false, count: true, listen: false, rest: 90, kit: { barbell: true, dumbbells: true, bench: true, rack: true, cable: true, pullup: true, ez: true }, ezLb: 25, usual: {} };
let plan = JSON.parse(localStorage.getItem('plan') ?? 'null') ?? structuredClone(FIRST);
const pick = (type, name, value, words, note, put) => { const l = document.createElement('label'); l.className = 'pick'; l.innerHTML = `<input type="${type}" name="${name}" value="${value}"><span>${words}<small>${note}</small></span>`; l.firstChild.addEventListener('change', (e) => { put(e.target); keep(); }); return l; };
for (const [n, note] of [[2, 'full body, 50 min'], [3, 'full body, 45 min'], [4, 'upper body, 40 min']]) $('days').append(pick('radio', 'days', n, `${n} days`, note, () => { plan.days = n; }));
for (const [v, w, note] of [['build', 'Build', 'gain muscle'], ['lean', 'Lean', 'lose fat']]) $('goal').append(pick('radio', 'goal', v, w, note, () => { plan.goal = v; }));
for (const [k, w, note] of [['shorter', 'Shorter workouts', 'main lifts only'], ['supersets', 'Supersets', 'two lifts take turns'], ['count', 'Count out loud', 'the app counts your reps'], ['listen', 'Listen for answers', 'the microphone stays on']]) { const l = pick('checkbox', k, k, w, note, (e) => { plan[k] = e.checked; }); l.addEventListener('pointerdown', () => l.firstChild.click()); l.addEventListener('click', (e) => e.isTrusted && e.target !== l.firstChild && e.preventDefault()); $('switches').append(l); }
for (const [k, w] of [['barbell', 'Barbell'], ['dumbbells', 'Dumbbells'], ['bench', 'Bench'], ['rack', 'Squat rack'], ['cable', 'Cable machine'], ['pullup', 'Pull-up bar'], ['ez', 'EZ bar']]) $('ticks').append(pick('checkbox', `kit-${k}`, k, w, '', (e) => { plan.kit[k] = e.checked; }));
$('rest').addEventListener('change', () => { plan.rest = Number($('rest').value); keep(); });
$('ez').addEventListener('change', () => { const v = Number($('ez').value), ok = v >= 5 && v <= 60 && v * 2 === Math.round(v * 2);  $('ez-why').textContent = ok ? '' : 'Not kept: it has to be 5 to 60 lb, in steps of 0.5.'; if (ok) { plan.ezLb = v; keep(); } });
$('usual').addEventListener('click', () => { $('w').value = ''; $('box').returnValue = ''; $('box').show(); $('box').blur(); document.activeElement.blur(); });
$('box').addEventListener('close', () => { const v = Number($('w').value); if ($('box').returnValue === 'save' && v > 0) { plan.usual[$('lift').value] = v; keep(); } });
$('over').addEventListener('click', () => { $('ask').returnValue = ''; $('ask').showModal(); });
let had, late;
$('ask').addEventListener('close', () => { if ($('ask').returnValue !== 'yes') return; had = plan; plan = structuredClone(FIRST); keep(); $('said').textContent = 'Plan started over'; $('undo').hidden = false; clearTimeout(late); late = setTimeout(() => { $('said').textContent = ''; $('undo').hidden = true; }, 20000); });
$('undo').addEventListener('click', () => { plan = had; keep(); $('said').textContent = 'Your plan is back'; $('undo').hidden = true; $('over').focus(); });
function draw() { $('days').replaceChildren($('days').firstElementChild, ...[...$('days').querySelectorAll('label')]); document.activeElement?.blur?.();
  for (const e of document.querySelectorAll('input[name]')) e.checked = e.name === 'days' ? Number(e.value) === plan.days : e.name === 'goal' ? e.value === plan.goal : e.name.startsWith('kit-') ? plan.kit[e.value] : plan[e.name];
  $('rest').value = plan.rest; $('ez').value = plan.ezLb;
  const min = { 2: 50, 3: 45, 4: 40 }[plan.days] - (plan.shorter ? 15 : 0) - (plan.supersets ? 5 : 0), n = Object.keys(plan.usual).length;
  const next = `Next workout: ${plan.days === 4 ? 'upper' : 'full'} body, about ${min} min, ${plan.shorter ? 10 : 16} sets`; if ($('next').textContent !== next) $('next').textContent = next;
  $('filled').textContent = n ? `${n} ${n === 1 ? 'lift' : 'lifts'} filled in` : 'Nothing filled in yet';
}
function keep() { localStorage.setItem('plan', JSON.stringify(plan)); draw(); }
draw();
