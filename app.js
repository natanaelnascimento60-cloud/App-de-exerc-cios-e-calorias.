const $ = id => document.getElementById(id);
const CHAVE = 'fitcontrol.v1';
let db = { perfil: null, objetivo: 'manter', pesos: [], diario: [], custom: [] };
try { db = { ...db, ...JSON.parse(localStorage.getItem(CHAVE)) }; } catch {}
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(db)); } catch { alert('Não foi possível salvar no aparelho.'); } };
const hoje = () => new Date().toLocaleDateString('en-CA');
const br = (n, c = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: c });
const dataBr = d => d.split('-').reverse().join('/');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

// Nome, kcal, proteína, carboidrato, gordura por 100 g (aproximados, base TACO)
const ALIMENTOS = [
['Arroz branco cozido',128,2.5,28.1,.2],['Arroz integral cozido',124,2.6,25.8,1],['Feijão carioca cozido',76,4.8,13.6,.5],['Feijão preto cozido',77,4.5,14,.5],['Peito de frango grelhado',159,32,0,2.5],['Coxa de frango sem pele cozida',167,26.9,0,5.8],['Patinho grelhado',219,35.9,0,7.3],['Acém moído cozido',212,26.7,0,10.9],['Tilápia grelhada',128,26,0,2.7],['Ovo cozido',146,13.3,.6,9.5],
['Pão francês',300,8,58.6,3.1],['Pão de forma integral',253,9.4,49.9,3.7],['Tapioca (goma)',240,0,60,0],['Cuscuz de milho cozido',113,2.2,25.3,.7],['Aveia em flocos',394,13.9,66.6,8.5],['Macarrão cozido',158,5.8,30.9,.9],['Batata cozida',52,1.2,11.9,0],['Batata-doce cozida',77,.6,18.4,.1],['Mandioca cozida',125,.6,30.1,.3],['Banana prata',98,1.3,26,.1],
['Maçã',56,.3,15.2,0],['Mamão papaia',40,.5,10.4,.1],['Laranja pera',37,1,8.9,.1],['Leite integral',60,3,4.5,3.2],['Iogurte natural',51,4.1,1.9,3],['Queijo minas frescal',264,17.4,3.2,20.2],['Queijo muçarela',330,22.6,3,25.2],['Alface',11,1.3,1.7,.2],['Tomate',15,1.1,3.1,.2],['Azeite de oliva',884,0,0,100]];
const alimentos = () => [...ALIMENTOS, ...db.custom];
const OBJ = { perder: ['Perder peso', -450, 1.8], manter: ['Manter', 0, 1.6], ganhar: ['Ganhar massa', 350, 2] };
const ATIV = [[1.2,'Sedentário (pouco movimento)'],[1.375,'Leve (1 a 3 treinos/semana)'],[1.55,'Moderado (3 a 5 treinos/semana)'],[1.725,'Intenso (6 a 7 treinos/semana)'],[1.9,'Muito intenso (trabalho físico e treino)']];

function calcular() {
  const u = db.perfil; if (!u) return null;
  const m = u.altura / 100, imc = u.peso / (m * m);
  const tmb = 10 * u.peso + 6.25 * u.altura - 5 * u.idade + (u.sexo === 'M' ? 5 : -161);
  const get = tmb * u.ativ, menor = u.idade < 18;
  let obj = db.objetivo, aviso = '';
  if (menor) { obj = 'manter'; aviso = 'Menores de 18 anos: sem déficit, superávit ou classificação adulta de IMC. Procure um pediatra ou nutricionista.'; }
  else if (obj === 'perder' && imc < 18.5) { obj = 'manter'; aviso = 'Com IMC abaixo de 18,5 o déficit não é indicado. Mostrando a manutenção.'; }
  const minimo = u.sexo === 'M' ? 1500 : 1200;
  let kcal = get + OBJ[obj][1];
  if (obj === 'perder' && kcal < minimo) { kcal = Math.min(minimo, get); aviso = 'Déficit reduzido para respeitar o limite mínimo.'; }
  const p = Math.min(u.peso, 25 * m * m) * OBJ[obj][2], g = kcal * .25 / 9;
  return { imc, tmb, get, menor, aviso, obj, kcal, p, g, c: Math.max(0, (kcal - p * 4 - g * 9) / 4) };
}
const consumo = () => db.diario.filter(i => i.d === hoje()).reduce((t, i) => ({ kcal: t.kcal + i.kcal, p: t.p + i.p, c: t.c + i.c, g: t.g + i.g }), { kcal: 0, p: 0, c: 0, g: 0 });

let graficos = [];
function grafico(id, type, data, options = {}) {
  if (!window.Chart || !$(id)) return;
  Chart.defaults.color = '#98a29e'; Chart.defaults.borderColor = '#2a302e';
  graficos.push(new Chart($(id), { type, data, options: { maintainAspectRatio: false, ...options } }));
}
const tela = id => `<div class="relative h-56"><canvas id="${id}"></canvas></div>`;
const cartao = (t, h) => `<section class="cartao"><h2 class="mb-3 font-semibold">${t}</h2>${h}</section>`;
const vazio = '<section class="cartao text-center">Preencha seu perfil para calcular IMC e metas.<a href="#avaliacao" class="botao mt-3 block">Preencher perfil</a></section>';

function medidorImc(r) {
  if (r.menor) return cartao('IMC', `<p class="text-3xl font-bold">${br(r.imc,1)}</p>`);
  const faixa = r.imc < 18.5 ? 'Abaixo do peso' : r.imc < 25 ? 'Normal' : r.imc < 30 ? 'Sobrepeso' : 'Obesidade';
  const pos = Math.min(100, Math.max(0, (r.imc - 15) * 4));
  const seg = [[14,'bg-sky-400','Abaixo do peso: menor que 18,5'],[26,'bg-esmeralda','Normal: 18,5 a 24,9'],[20,'bg-amber-400','Sobrepeso: 25 a 29,9'],[40,'bg-red-400','Obesidade: 30 ou mais']];
  return cartao('IMC', `<p class="mb-3"><b class="text-3xl">${br(r.imc,1)}</b> ${faixa}</p>
  <div class="relative"><div class="flex h-6 overflow-hidden rounded-full">${seg.map(s => `<button class="${s[1]}" style="width:${s[0]}%" aria-label="${s[2]}" onclick="$('faixa').textContent='${s[2]}'"></button>`).join('')}</div>
  <div class="pointer-events-none absolute -top-1 h-8 w-1 rounded bg-white" style="left:calc(${pos}% - 2px)"></div></div>
  <p id="faixa" class="mt-2 text-sm text-suave">Toque numa cor para ver a faixa. O IMC sozinho não mede composição corporal.</p>`);
}
const botoesObj = () => `<div class="mb-4 grid grid-cols-3 gap-2">${Object.entries(OBJ).map(([k, o]) => `<button data-obj="${k}" class="rounded-xl border p-3 text-sm ${db.objetivo === k ? 'border-esmeralda bg-esmeralda font-semibold text-grafite' : 'border-linha bg-card'}">${o[0]}</button>`).join('')}</div>`;
const metas = r => cartao('Meta diária', `<p class="text-3xl font-bold text-esmeralda">${br(r.kcal)} kcal</p><p class="text-sm text-suave">TMB ${br(r.tmb)} · Gasto diário ${br(r.get)}</p><p class="mt-2">Proteínas ${br(r.p)} g · Carboidratos ${br(r.c)} g · Gorduras ${br(r.g)} g</p>${r.aviso ? `<p class="mt-2 text-sm text-amber-300">${r.aviso}</p>` : ''}<p class="mt-2 text-xs text-suave">Estimativas. Não substituem nutricionista.</p>`);

function roscas(r) {
  const t = consumo(), resta = r.kcal - t.kcal;
  const base = { labels: [], datasets: [] };
  grafico('gKcal', 'doughnut', { ...base, labels: ['Consumidas','Restantes'], datasets: [{ data: [Math.round(t.kcal), Math.round(Math.max(0, resta))], backgroundColor: ['#2ee58a','#2a302e'], borderWidth: 0 }] });
  $('resta') && ($('resta').textContent = resta >= 0 ? `Restam ${br(resta)} kcal` : `${br(-resta)} kcal acima da meta`);
  const tot = t.p + t.c + t.g;
  grafico('gMacro', 'doughnut', { labels: ['Proteínas','Carboidratos','Gorduras'], datasets: [{ data: [t.p, t.c, t.g], backgroundColor: ['#38bdf8','#fb923c','#facc15'], borderWidth: 0 }] },
    { plugins: { tooltip: { callbacks: { label: x => `${br(x.raw,1)} g (${br(tot ? x.raw / tot * 100 : 0)}% do peso em macros)` } } } });
  const real = [t.kcal, t.p, t.c, t.g], alvo = [r.kcal, r.p, r.c, r.g];
  grafico('gBarra', 'bar', { labels: ['Calorias','Proteínas','Carbo.','Gorduras'], datasets: [
    { label: 'Meta', data: alvo.map(() => 100), backgroundColor: '#3f4a46' },
    { label: 'Consumido', data: real.map((v, i) => alvo[i] ? v / alvo[i] * 100 : 0), backgroundColor: '#2ee58a' }] },
    { scales: { y: { beginAtZero: true, ticks: { callback: v => v + '%' } } }, plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${br((x.datasetIndex ? real : alvo)[x.dataIndex])} ${x.dataIndex ? 'g' : 'kcal'}` } } } });
}
function linhaPeso() {
  grafico('gPeso', 'line', { labels: db.pesos.map(x => dataBr(x.d)), datasets: [{ label: 'Peso (kg)', data: db.pesos.map(x => x.p), borderColor: '#2ee58a', backgroundColor: '#2ee58a', pointRadius: 5, pointHitRadius: 20 }] });
}
function pesar(d, p) {
  db.pesos = [...db.pesos.filter(x => x.d !== d), { d, p }].sort((a, b) => a.d.localeCompare(b.d));
  if (db.perfil) db.perfil.peso = db.pesos.at(-1).p;
  salvar();
}
const campoNum = (n, r, min, max, v, passo = 'any') => `<label class="text-sm">${r}<input class="campo" name="${n}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${passo}" value="${v ?? ''}" required></label>`;
const evolucaoHtml = () => cartao('Evolução do peso', (db.pesos.length ? tela('gPeso') : '<p class="text-suave">Registre a primeira pesagem.</p>') +
  `<form id="fPeso" class="mt-3 grid grid-cols-2 gap-2"><label class="text-sm">Data<input class="campo" name="d" type="date" max="${hoje()}" value="${hoje()}" required></label>${campoNum('p','Peso (kg)',30,300)}<button class="botao col-span-2">Registrar pesagem</button></form>
  <ul class="mt-2 text-sm">${db.pesos.slice().reverse().slice(0,10).map(x => `<li class="flex justify-between py-1">${dataBr(x.d)}: ${br(x.p,1)} kg<button data-delpeso="${x.d}" class="text-red-300">Excluir</button></li>`).join('')}</ul>`);

function avaliacao() {
  const u = db.perfil || { sexo: 'M', ativ: 1.2 }, r = calcular();
  return cartao('Perfil', `<form id="fPerfil" class="grid grid-cols-2 gap-2">${campoNum('peso','Peso (kg)',30,300,u.peso)}${campoNum('altura','Altura (cm)',100,250,u.altura)}${campoNum('idade','Idade',10,100,u.idade,1)}
  <label class="text-sm">Sexo (cálculo)<select class="campo" name="sexo"><option value="M">Masculino</option><option value="F" ${u.sexo === 'F' ? 'selected' : ''}>Feminino</option></select></label>
  <label class="col-span-2 text-sm">Atividade<select class="campo" name="ativ">${ATIV.map(a => `<option value="${a[0]}" ${a[0] == u.ativ ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></label><button class="botao col-span-2">Salvar e calcular</button></form>`) +
  botoesObj() + (r ? medidorImc(r) + metas(r) : '') + evolucaoHtml();
}
function nutricao() {
  const r = calcular(), itens = db.diario.filter(i => i.d === hoje());
  return (r ? botoesObj() + cartao('Calorias de hoje', tela('gKcal') + '<p id="resta" class="mt-2 text-center"></p>') + cartao('Macronutrientes consumidos', tela('gMacro')) + cartao('Meta vs. consumido', tela('gBarra')) : vazio) +
  cartao('Adicionar alimento', `<form id="fItem" class="grid gap-2"><select class="campo" name="ref"><option>Café da Manhã</option><option>Almoço</option><option>Jantar</option><option>Lanches</option></select><select class="campo" name="a">${alimentos().map((a, i) => `<option value="${i}">${esc(a[0])}</option>`).join('')}</select>${campoNum('g','Quantidade (g ou ml)',1,3000,100)}<button class="botao">Adicionar</button></form>`) +
  ['Café da Manhã','Almoço','Jantar','Lanches'].map(ref => { const l = itens.filter(i => i.ref === ref); return cartao(`${ref}: ${br(l.reduce((s, i) => s + i.kcal, 0))} kcal`, l.map(i => `<div class="flex justify-between gap-2 py-1 text-sm"><span>${esc(i.nome)}, ${br(i.gramas)} g, ${br(i.kcal)} kcal</span><button data-del="${i.id}" class="text-red-300">Excluir</button></div>`).join('') || '<p class="text-sm text-suave">Nada registrado.</p>'); }).join('') +
  cartao('Cadastrar alimento (valores por 100 g)', `<form id="fCustom" class="grid grid-cols-2 gap-2"><label class="col-span-2 text-sm">Nome<input class="campo" name="n" maxlength="40" required></label>${campoNum('k','Calorias',0,900)}${campoNum('p','Proteínas (g)',0,100)}${campoNum('c','Carboidratos (g)',0,100)}${campoNum('g','Gorduras (g)',0,100)}<button class="botao col-span-2">Cadastrar</button></form>`);
}

const telas = { inicio:['Início','home'], avaliacao:['Avaliação','ruler'], nutricao:['Nutrição','utensils'], treino:['Treino','dumbbell'], mais:['Mais','layout-grid'], evolucao:['Evolução','line-chart'], habitos:['Hábitos','droplet'], config:['Configurações','settings'] };
const extras = ['evolucao','habitos','config'];
const icone = n => `<i data-lucide="${n}"></i>`;
function desenhar() {
  const h = location.hash.slice(1), id = Object.hasOwn(telas, h) ? h : 'inicio', r = calcular();
  graficos.forEach(g => g.destroy()); graficos = [];
  $('titulo').textContent = id === 'inicio' ? 'FitControl Pro' : telas[id][0];
  $('conteudo').innerHTML =
    id === 'inicio' ? (r ? medidorImc(r) + metas(r) + cartao('Calorias de hoje', tela('gKcal') + '<p id="resta" class="mt-2 text-center"></p>') : vazio)
    : id === 'avaliacao' ? avaliacao() : id === 'nutricao' ? nutricao() : id === 'evolucao' ? evolucaoHtml()
    : id === 'mais' ? extras.map(k => `<a href="#${k}" class="cartao flex gap-3">${icone(telas[k][1])}${telas[k][0]}</a>`).join('')
    : '<section class="cartao text-center text-suave">Este módulo chega nas próximas etapas.</section>';
  $('barra').innerHTML = ['inicio','avaliacao','nutricao','treino','mais'].map(k => `<a href="#${k}" class="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs ${k === id || (k === 'mais' && extras.includes(id)) ? 'text-esmeralda' : 'text-suave'}">${icone(telas[k][1])}${telas[k][0]}</a>`).join('');
  if (r) roscas(r);
  linhaPeso();
  window.lucide && lucide.createIcons();
}
const redesenhar = () => { const y = scrollY; desenhar(); scrollTo(0, y); };

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === 'fPerfil') {
    db.perfil = { peso: +f.peso, altura: +f.altura, idade: +f.idade, sexo: f.sexo, ativ: +f.ativ };
    pesar(hoje(), +f.peso);
  } else if (e.target.id === 'fPeso') pesar(f.d, +f.p);
  else if (e.target.id === 'fItem') {
    const [nome, k, p, c, g] = alimentos()[f.a], q = f.g / 100;
    db.diario.push({ id: Date.now(), d: hoje(), ref: f.ref, nome, gramas: +f.g, kcal: k * q, p: p * q, c: c * q, g: g * q });
  } else if (e.target.id === 'fCustom') db.custom.push([f.n.trim(), +f.k, +f.p, +f.c, +f.g]);
  salvar(); redesenhar();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-obj],[data-del],[data-delpeso]'); if (!b) return;
  const { obj, del, delpeso } = b.dataset;
  if (obj) db.objetivo = obj;
  else if (!confirm('Excluir este registro?')) return;
  else if (del) db.diario = db.diario.filter(i => i.id != del);
  else db.pesos = db.pesos.filter(x => x.d !== delpeso);
  if (delpeso && db.perfil && db.pesos.length) db.perfil.peso = db.pesos.at(-1).p;
  salvar(); redesenhar();
});

const rede = () => $('offline').classList.toggle('hidden', navigator.onLine);
$('data').textContent = new Date().toLocaleDateString('pt-BR', { weekday:'long', day:'numeric', month:'long' });
addEventListener('hashchange', () => { desenhar(); scrollTo(0, 0); });
addEventListener('online', rede); addEventListener('offline', rede);
desenhar(); rede();

if ('serviceWorker' in navigator) {
  const jaControlado = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const avisar = w => {
      if (!w || !jaControlado) return;
      $('atualizar').classList.remove('hidden');
      $('atualizar').onclick = () => w.postMessage('atualizar');
    };
    avisar(reg.waiting);
    reg.onupdatefound = () => { const w = reg.installing; w.onstatechange = () => { if (w.state === 'installed') avisar(w); }; };
  });
  if (jaControlado) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
}
