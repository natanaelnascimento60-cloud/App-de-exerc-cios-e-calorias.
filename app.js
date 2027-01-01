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
['Maçã',56,.3,15.2,0],['Mamão papaia',40,.5,10.4,.1],['Laranja pera',37,1,8.9,.1],['Leite integral',60,3,4.5,3.2],['Iogurte natural',51,4.1,1.9,3],['Queijo minas frescal',264,17.4,3.2,20.2],['Queijo muçarela',330,22.6,3,25.2],['Alface',11,1.3,1.7,.2],['Tomate',15,1.1,3.1,.2],['Azeite de oliva',884,0,0,100],
['Queijo coalho',298,21,3,22.5],
['Feijoada',117,8.7,11.6,6.5],
['Farofa pronta',406,2.1,80,9],
['Farinha de mandioca',361,1.6,88,.3],
['Lentilha cozida',93,6.3,16.3,.5],
['Grão-de-bico cozido',164,8.9,27.4,2.6],
['Linguiça toscana grelhada',296,23,0,22],
['Lombo suíno assado',210,35.7,0,6.4],
['Sardinha em conserva',285,15.9,0,24],
['Atum em água',116,26,0,1],
['Presunto',128,14,2,7],
['Requeijão',257,9.6,2.4,23.4],
['Manteiga',726,.4,0,82],
['Margarina',596,0,0,67],
['Leite desnatado',35,3.4,5,.1],
['Whey protein (confira o rótulo)',400,75,10,6],
['Pão de queijo',363,5,34,25],
['Biscoito cream cracker',432,10,69,14],
['Abacate',96,1.2,6,8.4],
['Abacaxi',48,.9,12.3,.1],
['Manga',64,.4,16.7,.2],
['Melancia',33,.9,8.1,0],
['Cenoura crua',34,1.3,7.7,.2],
['Brócolis cozido',25,2.1,4.4,.5],
['Abóbora cozida',48,1.4,10.8,.7],
['Açúcar',387,0,99.6,0],
['Café sem açúcar',9,.7,1.5,.1],
['Amendoim torrado',606,22.5,18.7,54]];
// Base TACO + TBCA: lida dos arquivos do repositório e guardada no IndexedDB
let base = [], estadoBase = 'Carregando TACO e TBCA…';
const alimentos = () => [...db.custom, ...(base.length ? base : ALIMENTOS)];
const chave = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return n > 0 ? Math.round(n * 10) / 10 : 0; };
const temNum = v => /^\d/.test(String(v));
function unificar(taco, tbca) {
  const m = new Map();
  const por = (nome, k, p, c, g) => { const id = nome && chave(nome); if (id && temNum(k) && !m.has(id)) m.set(id, [nome.replace(/[,\s]+$/, ''), num(k), num(p), num(c), num(g)]); };
  if (taco) JSON.parse(taco).forEach(a => por(a.description, a.energy_kcal, a.protein_g, a.carbohydrate_g, a.lipid_g));
  if (tbca) tbca.split('\n').forEach(l => {
    if (!l.trim()) return;
    try {
      const a = JSON.parse(l), v = {};
      a.nutrientes.forEach(n => { v[n.Componente + '|' + n.Unidades] = n['Valor por 100g']; });
      por(a.descricao, v['Energia|kcal'], v['Proteína|g'], v['Carboidrato total|g'], v['Lipídios|g']);
    } catch {}
  });
  return [...m.values()];
}
function cofre(valor, nomeChave = 'alimentos') {
  return new Promise((ok, erro) => {
    const r = indexedDB.open('fitcontrol', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => erro(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction('kv', valor ? 'readwrite' : 'readonly'), s = t.objectStore('kv');
      const q = valor ? s.put(valor, nomeChave) : s.get(nomeChave);
      t.oncomplete = () => { r.result.close(); ok(q.result); };
      t.onabort = () => erro(t.error);
    };
  });
}
async function carregarBase(forcar) {
  estadoBase = 'Carregando TACO e TBCA…';
  try {
    const salvo = forcar ? null : await cofre().catch(() => null);
    if (salvo?.length) base = salvo;
    else {
      const ler = u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.text() : null).catch(() => null);
      const [taco, tbca] = await Promise.all([ler('TACO.json'), ler('alimentos.txt')]);
      const lista = unificar(taco, tbca);
      if (!lista.length) throw new Error('vazia');
      base = lista;
      if (taco && tbca) await cofre(lista).catch(() => {});
      else { estadoBase = `Só a ${taco ? 'TACO' : 'TBCA'} carregou. Confira o nome do outro arquivo.`; return; }
    }
    estadoBase = `${br(base.length)} alimentos disponíveis offline (TACO + TBCA)`;
  } catch {
    estadoBase = 'Base não carregada. Conecte à internet e toque em Recarregar.';
  } finally {
    if ($('estado')) { $('estado').textContent = estadoBase; buscar(); }
  }
}
const OBJ = { perder: ['Perder peso', -450, 1.8], manter: ['Manter', 0, 1.6], ganhar: ['Ganhar massa', 350, 2] };
const ATIV = [[1.2,'Sedentário (pouco movimento)'],[1.375,'Leve (1 a 3 treinos/semana)'],[1.55,'Moderado (3 a 5 treinos/semana)'],[1.725,'Intenso (6 a 7 treinos/semana)'],[1.9,'Muito intenso (trabalho físico e treino)']];

function calcular() {
  const u = db.perfil; if (!u) return null;
  const m = u.altura / 100, imc = u.peso / (m * m);
  const tmb = 10 * u.peso + 6.25 * u.altura - 5 * u.idade + (u.sexo === 'M' ? 5 : -161);
  const get = tmb * u.ativ, menor = u.idade < 18;
  const min = 18.5 * m * m, max = 24.9 * m * m;
  const meta = menor ? null : u.pmeta ? Math.max(u.pmeta, min) : Math.min(max, Math.max(min, u.peso));
  let obj = db.manual || (meta === null ? 'manter' : meta < u.peso - .5 ? 'perder' : meta > u.peso + .5 ? 'ganhar' : 'manter'), aviso = '';
  if (!menor && u.pmeta && u.pmeta < min) aviso = `O peso desejado ficava abaixo da faixa saudável. Usando ${br(min,1)} kg.`;
  if (menor) { obj = 'manter'; aviso = 'Menores de 18 anos: sem déficit, superávit ou classificação adulta de IMC. Procure um pediatra ou nutricionista.'; }
  else if (obj === 'perder' && imc < 18.5) { obj = 'manter'; aviso = 'Com IMC abaixo de 18,5 o déficit não é indicado. Mostrando a manutenção.'; }
  const minimo = u.sexo === 'M' ? 1500 : 1200;
  let kcal = get + OBJ[obj][1];
  if (obj === 'perder' && kcal < minimo) { kcal = Math.min(minimo, get); aviso = 'Déficit reduzido para respeitar o limite mínimo.'; }
  const p = Math.min(u.peso, 25 * m * m) * OBJ[obj][2], g = kcal * .25 / 9;
  return { meta, imc, tmb, get, menor, aviso, obj, kcal, p, g, c: Math.max(0, (kcal - p * 4 - g * 9) / 4) };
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
const botoesObj = () => `<div class="mb-4 grid grid-cols-3 gap-2">${Object.entries(OBJ).map(([k, o]) => `<button data-obj="${k}" class="rounded-xl border p-3 text-sm ${calcular()?.obj === k ? 'border-esmeralda bg-esmeralda font-semibold text-grafite' : 'border-linha bg-card'}">${o[0]}</button>`).join('')}</div>`;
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

let aba = 'resumo';
const MEDIDAS = [['cintura','Cintura','ruler'],['abdomen','Abdômen','circle-dot'],['quadril','Quadril','move-horizontal'],['braco','Braço','biceps-flexed'],['coxa','Coxa','footprints']];
const medidaAtual = () => (db.medidas || []).at(-1) || {};
const um = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const corImc = r => r.menor ? '#98a29e' : r.imc < 18.5 ? '#38bdf8' : r.imc < 25 ? '#2ee58a' : r.imc < 30 ? '#facc15' : '#f87171';
const faixaImc = i => i < 18.5 ? 'Abaixo do peso' : i < 25 ? 'Normal' : i < 30 ? 'Sobrepeso' : 'Obesidade';
const anel = (r, cls) => `<div class="relative mx-auto ${cls}"><svg viewBox="0 0 100 100" class="h-full w-full -rotate-90 overflow-visible" fill="none" stroke-width="8"><circle cx="50" cy="50" r="44" stroke="#2a302e"/><circle cx="50" cy="50" r="44" stroke="${corImc(r)}" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.min(100, r.imc * 2.5)} 100" style="filter:drop-shadow(0 0 3px ${corImc(r)})"/></svg>`;
function cartaoImc(r) {
  const u = db.perfil, m2 = (u.altura / 100) ** 2, min = 18.5 * m2, max = 24.9 * m2;
  const dif = u.peso > max ? `Faltam ${br(u.peso - max,1)} kg para a faixa` : u.peso < min ? `Faltam ${br(min - u.peso,1)} kg para a faixa` : 'Dentro da faixa';
  const linha = (t, v, extra = '') => `<div><p class="text-xs text-suave">${t}</p><p class="text-lg font-bold">${v}</p>${extra}</div>`;
  return `<section class="cartao grid grid-cols-2 items-center gap-3"><div class="text-center">${anel(r,'h-36 w-36')}<div class="absolute inset-0 flex flex-col items-center justify-center"><span class="text-xs">IMC</span><b class="text-3xl">${um(r.imc)}</b><span class="text-sm font-semibold" style="color:${corImc(r)}">${r.menor ? '' : faixaImc(r.imc)}</span></div></div><p class="mt-2 text-xs">${r.menor ? 'Avaliação pediátrica' : '18,5 – 24,9'}</p></div>
  <div class="space-y-2">${linha('Peso Atual', br(u.peso,1) + ' kg')}${r.menor ? '' : linha('Peso de Referência', `${br(min)} – ${br(max)} kg`, `<p class="text-xs" style="color:${corImc(r)}">${dif}</p><p class="text-xs text-suave">Meta: ${um(r.meta)} kg ${u.pmeta ? '(sua escolha)' : '(automática)'}</p>`)}${linha('TMB', br(r.tmb) + ' kcal')}${linha('GET', br(r.get) + ' kcal')}</div></section>`;
}
const listaMedidas = () => { const m = medidaAtual(); return `<div class="mb-2 flex items-center justify-between"><h2 class="font-semibold">Medidas Corporais</h2><button data-aba="medidas" class="p-2 text-sm text-esmeralda">Editar</button></div><section class="cartao divide-y divide-linha !py-1">${MEDIDAS.map(([k,n,i]) => `<div class="flex items-center gap-3 py-3">${icone(i)}<span class="flex-1">${n}</span><b>${m[k] ? br(m[k],1) : '–'}</b><span class="text-xs text-suave">cm</span></div>`).join('')}</section>`; };
const banner = r => `<section class="cartao flex items-center gap-3 " style="border-color:${corImc(r)}"><span style="color:${corImc(r)}">${icone('circle-check')}</span><p class="text-sm">${r.menor ? '' : `IMC na faixa: ${faixaImc(r.imc).toLowerCase()}. `}Meta ativa (${OBJ[r.obj][0]}): <b>${br(r.kcal)} kcal</b> por dia.${medidaAtual().cintura && !r.menor ? ` Cintura/altura: ${br(medidaAtual().cintura / db.perfil.altura, 2)}.` : ''}</p></section>`;

function formPerfil() {
  const u = db.perfil || { sexo: 'M', ativ: 1.2 };
  return `<details class="cartao" ${db.perfil ? '' : 'open'}><summary class="font-semibold">Editar perfil</summary><form id="fPerfil" class="mt-3 grid grid-cols-2 gap-2">${campoNum('peso','Peso (kg)',30,300,u.peso)}${campoNum('altura','Altura (cm)',100,250,u.altura)}${campoNum('idade','Idade',10,100,u.idade,1)}
  <label class="text-sm">Sexo (cálculo)<select class="campo" name="sexo"><option value="M">Masculino</option><option value="F" ${u.sexo === 'F' ? 'selected' : ''}>Feminino</option></select></label>
  <label class="col-span-2 text-sm">Quer um peso específico? (kg). Vazio = meta automática<input class="campo" name="pmeta" type="number" inputmode="decimal" step="any" min="30" max="300" value="${u.pmeta || ''}"></label>
  <label class="col-span-2 text-sm">Atividade<select class="campo" name="ativ">${ATIV.map(a => `<option value="${a[0]}" ${a[0] == u.ativ ? 'selected' : ''}>${a[1]}</option>`).join('')}</select></label><button class="botao col-span-2">Salvar e calcular</button></form></details>`;
}
function avaliacao() {
  const r = calcular(), m = medidaAtual();
  const abas = `<div class="mb-4 grid grid-cols-3 rounded-full border border-linha bg-card p-1">${[['resumo','Resumo'],['medidas','Medidas'],['historico','Histórico']].map(([k,n]) => `<button data-aba="${k}" class="rounded-full p-2 text-sm ${aba === k ? 'bg-esmeralda font-semibold text-grafite' : ''}">${n}</button>`).join('')}</div>`;
  if (aba === 'medidas') return abas + cartao('Editar medidas (cm)', `<form id="fMedidas" class="grid grid-cols-2 gap-2">${MEDIDAS.map(([k,n]) => `<label class="text-sm">${n}<input class="campo" name="${k}" type="number" inputmode="decimal" step="any" min="10" max="300" value="${m[k] || ''}"></label>`).join('')}<button class="botao col-span-2">Salvar medidas</button></form>`);
  if (aba === 'historico') return abas + evolucaoHtml() + cartao('Histórico de medidas', (db.medidas || []).slice().reverse().map(x => `<p class="py-1 text-sm"><b>${dataBr(x.d)}</b>: ${MEDIDAS.filter(([k]) => x[k]).map(([k,n]) => `${n} ${br(x[k],1)}`).join(', ')}</p>`).join('') || '<p class="text-sm text-suave">Nenhuma medida salva.</p>');
  return abas + (r ? cartaoImc(r) : vazio.replace(/<a.*<\/a>/, '')) + listaMedidas() + (r ? botoesObj() + banner(r) + `<details class="mb-4"><summary class="p-2 text-sm text-suave">Faixas de IMC e macros</summary>${medidorImc(r)}${metas(r)}</details>` : '') + formPerfil();
}

function inicio() {
  const r = calcular(), u = db.perfil, agua = (db.agua || {})[hoje()] || 0, hora = new Date().getHours();
  const bloco = (t, v, sub, extra = '') => `<section class="rounded-2xl border border-linha bg-card p-3"><p class="text-sm">${t}</p><p class="text-xl font-bold">${v}</p><p class="text-xs text-suave">${sub}</p>${extra}</section>`;
  const sem = ultimos7(), dif = sem.length > 1 ? sem.at(-1).p - sem[0].p : null;
  return resumoTreino(r) + `<h2 class="mb-3 text-lg font-bold">${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}!</h2>` + (r ? '' : vazio) + `<div class="mb-4 grid grid-cols-2 gap-3">
  ${bloco('Peso Atual', u ? br(u.peso,1) + ' kg' : '–', r?.meta ? `Meta: ${um(r.meta)} kg` : '')}
  ${bloco('IMC', r ? um(r.imc) : '–', r && !r.menor ? `<span style="color:${corImc(r)}">${faixaImc(r.imc)}</span>` : '', r ? anel(r,'mt-1 h-10 w-10') + '</div>' : '')}
  ${bloco('Calorias', br(consumo().kcal) + ' kcal', r ? `Meta: ${br(r.kcal + (db.somaTreino ? gastoHoje() : 0))}` : 'Meta: –')}
  ${bloco('Água', br(agua / 1000, 2) + ' L', 'Meta: 2,5 L', '<div class="mt-2 flex gap-2"><button data-agua="250" class="flex-1 rounded-lg bg-esmeralda p-2 text-xs font-semibold text-grafite">+ 1 copo (250 ml)</button><button data-agua="-250" aria-label="Remover um copo" class="rounded-lg border border-linha px-3">−</button></div>')}
  </div>` + cartao(`Evolução (Últimos 7 dias)${dif === null ? '' : `<span class="float-right text-esmeralda">${dif > 0 ? '+' : ''}${br(dif,1)} kg</span>`}`, sem.length ? '<div class="relative h-32"><canvas id="gMini"></canvas></div>' : '<p class="text-sm text-suave">Sem pesagens nos últimos 7 dias.</p>');
}
const ultimos7 = () => { const d = new Date(); d.setDate(d.getDate() - 6); const ini = d.toLocaleDateString('en-CA'); return db.pesos.filter(x => x.d >= ini && x.d <= hoje()); };

let abaN = 'hoje', modal, achados = [], escolhido = null, refeicao = 'Café da Manhã';
const REFS = ['Café da Manhã','Almoço','Jantar','Lanches', ...(db.refs || [])];
const MEDIDAS_CASEIRAS = [['Colher de sopa',15],['Colher de servir',45],['Concha',100],['Xícara / Copo',200],['Unidade pequena',50],['Unidade média',100]];
let medida = 0, vezes = 1;
const CORES = ['#38bdf8','#fb923c','#facc15'];
const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const somar = l => l.reduce((t, i) => t + i.kcal, 0);
const linhaItem = i => `<div class="flex items-center justify-between gap-2 py-1 text-sm"><span>${esc(i.nome)}, ${br(i.gramas)} g, ${br(i.kcal)} kcal</span><button data-del="${i.id}" class="p-2 text-red-300">Excluir</button></div>`;
const barraPct = (v, cor) => `<div class="h-3 overflow-hidden rounded-full bg-linha"><div class="h-full rounded-full" style="width:${Math.min(100, Math.max(0, v))}%;background:${cor}"></div></div>`;

function cartaoAnel(r) {
  const t = consumo(), gr = [t.p, t.c, t.g], kc = [t.p * 4, t.c * 4, t.g * 9], soma = kc[0] + kc[1] + kc[2], base = Math.max(r?.kcal || 0, soma) || 1;
  let acc = 0;
  const arcos = kc.map((v, i) => { const len = v / base * 100, a = `<circle cx="50" cy="50" r="42" stroke="${CORES[i]}" pathLength="100" stroke-dasharray="${len} 100" stroke-dashoffset="${-acc}"/>`; acc += len; return len ? a : ''; }).join('');
  return `<section class="cartao flex items-center gap-4"><div class="relative h-36 w-36 shrink-0"><svg viewBox="0 0 100 100" class="h-full w-full -rotate-90" fill="none" stroke-width="12"><circle cx="50" cy="50" r="42" stroke="#2a302e"/>${arcos}</svg><div class="absolute inset-0 flex flex-col items-center justify-center"><b class="text-2xl">${br(t.kcal)}</b><span class="text-sm">kcal</span></div></div>
  <div class="space-y-2">${['Proteínas','Carboidratos','Gorduras'].map((n, i) => `<div class="flex gap-2"><span class="mt-1 h-3 w-3 shrink-0 rounded-full" style="background:${CORES[i]}"></span><p class="text-xs">${n}<br><b class="text-base">${br(gr[i])} g</b>${r ? ` <span class="text-suave">/ ${br([r.p, r.c, r.g][i])} g</span>` : ''}<br><span class="text-suave">${br(soma ? kc[i] / soma * 100 : 0)}% das calorias</span></p></div>`).join('')}</div></section>`;
}
function hojeHtml(r) {
  const t = consumo(), itens = db.diario.filter(i => i.d === hoje()), agua = (db.agua || {})[hoje()] || 0, saldo = r ? r.kcal - t.kcal : 0;
  return cartaoAnel(r) + (r ? `<div class="mb-4"><p class="mb-2 flex justify-between text-sm"><span>Saldo Calórico</span><b class="${saldo < 0 ? 'text-red-400' : 'text-esmeralda'}">${saldo >= 0 ? `Restam ${br(saldo)} kcal` : `${br(-saldo)} kcal acima da meta`}</b></p>${barraPct(t.kcal / r.kcal * 100, saldo < 0 ? '#f87171' : '#2ee58a')}</div>` : vazio) +
  `<div class="mb-2 flex items-center justify-between"><h2 class="font-semibold">Refeições do Dia</h2><button data-add="" aria-label="Adicionar alimento" class="rounded-full bg-esmeralda p-2 text-grafite">${icone('plus')}</button></div><section class="cartao divide-y divide-linha !py-1">${REFS.map((ref, n) => { const l = itens.filter(i => i.ref === ref); return `<button data-add="${esc(ref)}" class="flex w-full items-center gap-3 py-3 text-left"><span class="text-esmeralda">${icone(['coffee','utensils','soup','apple'][n] || 'utensils')}</span><span class="min-w-0 flex-1"><b class="block text-sm">${esc(ref)}</b><span class="block truncate text-xs text-suave">${l.map(i => esc(i.nome)).join(', ') || 'Toque para adicionar'}</span></span><span class="text-sm text-esmeralda">${br(somar(l))} kcal</span>${icone('chevron-right')}</button>`; }).join('')}</section><button data-novaref class="mb-4 w-full rounded-xl border border-dashed border-esmeralda p-3 text-sm text-esmeralda">+ Nova refeição ou lanche</button>` +
  `<section class="cartao flex items-center gap-3"><span class="text-sky-400">${icone('droplet')}</span><div class="flex-1"><p class="text-sm">Água Consumida</p><p class="mb-1 font-bold">${br(agua / 1000, 2)} L / 2,5 L</p>${barraPct(agua / 25, '#38bdf8')}</div><button data-agua="-250" aria-label="Remover um copo" class="rounded-lg border border-linha p-2">−</button><button data-agua="250" class="rounded-lg bg-sky-400 p-2 text-xs font-semibold text-grafite">+250 ml</button></section>`;
}
const semana = () => [6,5,4,3,2,1,0].map(n => { const d = new Date(); d.setDate(d.getDate() - n); const k = d.toLocaleDateString('en-CA'); const l = db.diario.filter(i => i.d === k), m = n => l.reduce((t, i) => t + i[n], 0); return { d: k, kcal: somar(l), p: m('p'), c: m('c'), g: m('g') }; });
function nutricao() {
  const r = calcular(), datas = [...new Set(db.diario.map(i => i.d))].sort().reverse().slice(0, 30);
  const abas = `<div class="mb-4 grid grid-cols-3 rounded-full border border-linha bg-card p-1">${[['hoje','Hoje'],['resumo','Resumo'],['historico','Histórico']].map(([k, n]) => `<button data-aban="${k}" class="rounded-full p-2 text-sm ${abaN === k ? 'bg-esmeralda font-semibold text-grafite' : ''}">${n}</button>`).join('')}</div>`;
  if (abaN === 'resumo') return abas + cartao('Calorias nos últimos 7 dias', tela('gSemana')) + cartao('Macros nos últimos 7 dias (g)', tela('gSemMac')) + (r ? botoesObj() + cartao('Meta vs. consumido hoje', tela('gBarra')) : vazio);
  if (abaN === 'historico') return abas + (datas.map(d => { const l = db.diario.filter(i => i.d === d); return `<details class="cartao"><summary>${dataBr(d)}: <b class="text-esmeralda">${br(somar(l))} kcal</b></summary>${l.map(linhaItem).join('')}</details>`; }).join('') || cartao('Histórico', '<p class="text-sm text-suave">Nenhum alimento registrado.</p>'));
  return abas + hojeHtml(r);
}

function buscar() {
  const termos = chave($('busca').value).split(' ').filter(Boolean), ini = termos[0] || '';
  achados = alimentos().map(a => [a, a.chave || (a.chave = chave(a[0]))]).filter(([, k]) => termos.every(t => k.includes(t)))
    .sort((x, y) => /\bcru\b/.test(x[1]) - /\bcru\b/.test(y[1]) || y[1].startsWith(ini) - x[1].startsWith(ini) || x[1].length - y[1].length).slice(0, 40).map(x => x[0]);
  $('achados').innerHTML = achados.map((a, i) => `<button type="button" data-food="${i}" class="block w-full border-b border-linha p-2 text-left text-sm">${esc(a[0])} <span class="text-suave">${br(a[1])} kcal/100 g</span></button>`).join('') || '<p class="p-2 text-sm text-suave">Nada encontrado. Use o cadastro manual.</p>';
}
const gramas = () => +$('qtd').value;
function previa() {
  if (!escolhido) return;
  const [, k, p, c, g] = escolhido, q = gramas() / 100;
  $('previa').textContent = `${br(k * q)} kcal · P ${br(p * q,1)} g · C ${br(c * q,1)} g · G ${br(g * q,1)} g`;
}
function escolher(a) {
  escolhido = a; medida = 0; vezes = 1;
  $('qtd').value = 100; $('fItem').classList.remove('hidden'); $('nomeSel').textContent = a[0]; previa();
}
const listaModal = () => { $('itensRef').innerHTML = db.diario.filter(i => i.d === hoje() && i.ref === refeicao).map(linhaItem).join(''); };
function abrirModal(ref) {
  if (!modal) { modal = document.createElement('dialog'); modal.className = 'm-auto w-full max-w-md max-h-[85vh] rounded-2xl border border-linha bg-card p-4 text-texto backdrop:bg-black/70'; document.body.append(modal); modal.addEventListener('close', pararCamera); }
  pararCamera(); pedido++;
  refeicao = ref || refeicao; escolhido = null;
  const pilula = (attr, t) => `<button type="button" ${attr} class="rounded-full border border-linha px-3 py-2 text-xs">${t}</button>`;
  modal.innerHTML = `<div class="mb-3 flex gap-2"><select id="ref" class="campo !mt-0">${REFS.map(x => `<option ${x === refeicao ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><button data-fechar class="px-3 text-suave">Fechar</button></div>
  ${(db.refs || []).includes(refeicao) ? '<button data-delref class="text-xs text-red-300">Excluir esta refeição da lista</button>' : ''}<div id="itensRef"></div><div class="my-2 grid grid-cols-2 gap-2">${pilula('data-modo="buscar"','Buscar na base')}${pilula('data-modo="manual"','Cadastrar manual')}${pilula('data-modo="codigo"','Ler Código de Barras')}${pilula('data-modo="foto"','Analisar Foto do Prato (IA)')}</div>
  <div id="mBuscar"><input id="busca" class="campo" type="search" placeholder="Buscar alimento" aria-label="Buscar alimento"><p class="mt-1 text-xs text-suave"><span id="estado">${estadoBase}</span> <button data-recarregar class="p-1 text-esmeralda">Recarregar</button></p><div id="achados" class="my-2 max-h-40 overflow-y-auto"></div>
  <form id="fItem" class="hidden space-y-2"><b id="nomeSel" class="block text-sm"></b><div class="flex flex-wrap gap-2">${MEDIDAS_CASEIRAS.map(([n, g], i) => pilula(`data-medida="${i}"`, `${n} (${g} g)`)).join('')}</div><div class="flex gap-2">${[1,2,3,4].map(v => pilula(`data-vezes="${v}"`, v + 'x')).join('')}</div><label class="block text-sm">Quantidade (g)<input id="qtd" class="campo" type="number" inputmode="decimal" step="any" min="0.1" max="3000" required></label><p id="previa" class="text-sm"></p><button class="botao">Adicionar</button></form></div>
  <div id="mCodigo" class="hidden space-y-2"><div id="leitor" class="overflow-hidden rounded-xl"></div><button data-camera class="botao">Abrir câmera</button><input id="ean" class="campo" inputmode="numeric" maxlength="14" placeholder="Ou digite o código" aria-label="Código de barras"><button data-ean class="botao">Buscar código</button><p id="eanMsg" class="text-sm text-amber-300"></p><p class="text-xs text-suave">Dados do Open Food Facts, feitos por voluntários. Confira o rótulo.</p></div>
  <div id="mFoto" class="hidden space-y-2"><label class="botao block text-center">Foto do Prato (IA)<input id="foto" type="file" accept="image/*" capture="environment" class="sr-only"></label><p class="text-xs text-suave">A foto é enviada ao Google. Pesos e calorias são estimativas: revise.</p><p id="iaMsg" class="text-sm text-amber-300"></p><div id="iaLista"></div></div>
  <form id="fCustom" class="hidden grid grid-cols-2 gap-2"><p class="col-span-2 text-xs text-suave">Valores por 100 g, conforme o rótulo.</p><label class="col-span-2 text-sm">Nome<input class="campo" name="n" maxlength="60" required></label>${campoNum('k','Calorias',0,900)}${campoNum('p','Proteínas (g)',0,100)}${campoNum('c','Carboidratos (g)',0,100)}${campoNum('g','Gorduras (g)',0,100)}<button class="botao col-span-2">Cadastrar</button></form>`;
  listaModal(); buscar(); if (!modal.open) modal.showModal();
}
document.addEventListener('input', e => { if (e.target.id === 'busca') buscar(); else if (e.target.id === 'qtd') { medida = 0; previa(); } });
document.addEventListener('change', e => { if (e.target.id === 'ref') { refeicao = e.target.value; listaModal(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-add],[data-food],[data-fechar],[data-aban],[data-modo],[data-medida],[data-vezes],[data-recarregar]'); if (!b) return;
  const d = b.dataset;
  if (d.add !== undefined) abrirModal(d.add);
  else if (d.food !== undefined) escolher(achados[+d.food]);
  else if (d.modo) modo(d.modo);
  else if (d.medida || d.vezes) {
    if (d.medida) medida = MEDIDAS_CASEIRAS[+d.medida][1]; else { medida = medida || gramas() / vezes; vezes = +d.vezes; }
    $('qtd').value = Math.min(3000, medida * vezes); previa();
  } else if (d.recarregar !== undefined) carregarBase(true);
  else if (d.aban) { abaN = d.aban; redesenhar(); }
  else modal.close();
});

// ===== Treino em casa =====
// Poses: [x da cabeça, y da cabeça, traçado do corpo]
const POSES = {
  rosca:[46,9,'M46 15L46 36L42 55M46 36L54 55M46 21L47 33L60 27M58 20h8v8h-8z'],
  flexao:[22,22,'M27 27L58 36L88 50M30 28L30 50'], agacha:[52,12,'M50 18L40 36L60 40L52 55M50 22L74 24'], afundo:[50,9,'M50 15L50 33L68 41L68 55M50 33L40 52L22 52M50 20L58 30'],
  prancha:[20,30,'M26 34L60 40L90 50M28 35L28 50L40 50'], ponte:[14,46,'M20 49L48 32L66 30L70 52M20 49L40 52'], abdominal:[30,28,'M35 33L50 50L66 32L78 52M37 34L55 30'],
  polichinelo:[50,11,'M50 17L50 35L32 55M50 35L68 55M50 22L30 6M50 22L70 6'], remada:[32,18,'M37 22L60 32L56 55M60 32L68 55M42 24L48 42L56 34'], pike:[34,40,'M38 38L56 14L82 52M39 37L24 52'],
  mergulho:[42,14,'M42 20L44 38L68 36L72 54M42 23L28 30L28 40M20 40L34 40L34 55'], superman:[20,30,'M26 35L58 44L88 32M28 35L8 28'], joelho:[50,9,'M50 15L50 34L48 55M50 34L68 32L66 46M50 20L62 28L66 18'], escalador:[22,20,'M27 25L56 32L88 50M56 32L48 44L56 50M30 26L30 50']
};
const desenho = p => { const [x, y, d] = POSES[p]; return `<svg viewBox="0 0 100 60" class="h-16 w-24 shrink-0 rounded-xl bg-grafite" fill="none" stroke="#2ee58a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 57H94" stroke="#2a302e"/><circle cx="${x}" cy="${y}" r="5"/><path d="${d}"/></svg>`; };
// [nome, músculo, pose, séries, repetições, descanso (s), dica]
const EXERCICIOS = {
  flexao:['Flexão de braços','Peito','flexao',3,'8–12',60,'Corpo em linha reta. Se precisar, apoie os joelhos.'],
  aberta:['Flexão aberta','Peito','flexao',3,'8–12',60,'Mãos um pouco além dos ombros, cotovelos a 45°.'],
  pike:['Flexão pike','Ombros','pike',3,'6–10',60,'Quadril alto. Desça a cabeça com controle.'],
  mergulho:['Tríceps na cadeira','Tríceps','mergulho',3,'8–12',60,'Use cadeira firme encostada na parede.'],
  remada:['Remada com mochila','Costas','remada',3,'10–15',60,'Coluna neutra. Puxe os cotovelos para trás.'],
  superman:['Superman','Costas','superman',3,'12',45,'Eleve braços e pernas sem forçar o pescoço.'],
  rosca:['Rosca com mochila','Bíceps','rosca',3,'10–15',45,'Cotovelos junto ao corpo, sem balançar.'],
  agacha:['Agachamento','Pernas','agacha',3,'12–15',60,'Calcanhares no chão, joelhos na direção dos pés.'],
  afundo:['Afundo','Pernas','afundo',3,'10 cada',60,'Tronco ereto. Desça na vertical.'],
  ponte:['Ponte de glúteos','Glúteos','ponte',3,'15',45,'Contraia o glúteo no alto, sem arquear a lombar.'],
  prancha:['Prancha','Core','prancha',3,'30 s',45,'Abdômen firme e quadril alinhado.'],
  abdominal:['Abdominal curto','Core','abdominal',3,'15',45,'Suba as escápulas sem puxar a nuca.'],
  escalador:['Escalador','Core','escalador',3,'30 s',30,'Ombros sobre as mãos, ritmo controlado.'],
  polichinelo:['Polichinelo','Cardio','polichinelo',3,'40 s',20,'Aterrisse suave, joelhos soltos.'],
  joelho:['Corrida com joelho alto','Cardio','joelho',3,'30 s',20,'Tronco ereto e braços ativos.']
};
const PRONTAS = [
  { id:'A', n:'Treino A: Peito, Ombros e Tríceps', nivel:'Iniciante/intermediário · força', met:3.8, ex:['flexao','aberta','pike','mergulho'] },
  { id:'B', n:'Treino B: Costas e Core', nivel:'Iniciante · força', met:3.8, ex:['superman','prancha','lateral','bicicleta'] },
  { id:'C', n:'Treino C: Pernas e Glúteos', nivel:'Iniciante · força', met:3.8, ex:['agacha','afundo','ponte'] },
  { id:'D', n:'Treino D: Abdômen e Core', nivel:'Iniciante · resistência', met:3.8, ex:['prancha','abdominal','escalador','superman'] },
  { id:'H', n:'HIIT Queima Rápida 15 min', nivel:'Intermediário · condicionamento', met:8, ex:['polichinelo','joelho','escalador','agacha'], s:4 },
  { id:'CI', n:'Calistenia Iniciante', nivel:'Iniciante', met:3.8, ex:['inclinada','agacha','prancha','ponte','polichinelo'] },
  { id:'CM', n:'Calistenia Intermediário', nivel:'Intermediário', met:5, ex:['flexao','diamante','afundo','mergulho','bicicleta','escalador'] },
  { id:'CA', n:'Calistenia Avançado', nivel:'Avançado', met:8, ex:['declinada','bulgaro','handstand','burpee','lateral'] }
];
let abaT = 'treinos', filtro = 'Todos', fimDescanso = 0, audio = null;
const fichas = () => [...PRONTAS, ...(db.fichas || [])];
const series = (f, k) => f.s || EXERCICIOS[k][3];
const gastoHoje = () => (db.treinos || []).filter(t => t.d === hoje()).reduce((a, t) => a + t.kcal, 0);
const pilulas = (lista, ativo, attr) => `<div class="mb-4 flex gap-1 overflow-x-auto rounded-full border border-linha bg-card p-1">${lista.map(([k, n]) => `<button ${attr}="${k}" class="flex-1 whitespace-nowrap rounded-full px-3 py-2 text-sm ${ativo === k ? 'bg-esmeralda font-semibold text-grafite' : ''}">${n}</button>`).join('')}</div>`;
const ficha = (k, s) => { const [n, m, p, , rep, desc, dica] = EXERCICIOS[k]; return `<div class="space-y-2 py-3">${midia(k)}<div class="text-sm"><b>${n}</b><p class="text-esmeralda">${s} × ${rep} · descanso ${desc} s</p><p class="text-xs text-suave">${m}. ${dica}</p></div></div>`; };
function semanaTreino() {
  return semana().map(x => { const l = (db.treinos || []).filter(t => t.d === x.d); return { d: x.d, kcal: l.reduce((a, t) => a + t.kcal, 0), feito: l.length > 0 }; });
}
function sequencia() {
  const dias = new Set((db.treinos || []).map(t => t.d)), d = new Date();
  if (!dias.has(hoje())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (dias.has(d.toLocaleDateString('en-CA'))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const cartaoSequencia = () => { const n = sequencia(); return `<section class="cartao"><p class="flex items-center gap-2"><span class="text-esmeralda">${icone('flame')}</span>Sequência atual <b class="text-2xl text-esmeralda">${n} ${n === 1 ? 'dia' : 'dias'}</b></p><div class="mt-3 grid grid-cols-7 text-center text-xs">${semanaTreino().map(x => `<div><p>${'DSTQQSS'[new Date(x.d + 'T12:00').getDay()]}</p><p class="${x.feito ? 'text-esmeralda' : 'text-suave'}">${x.feito ? '✓' : '○'}</p></div>`).join('')}</div></section>`; };
const resumoTreino = r => `<section class="cartao"><a href="#treino" class="flex items-center justify-between"><span>${db.ativo ? 'Treino em andamento' : 'Treino de hoje'}<br><b class="text-esmeralda">${br(gastoHoje())} kcal gastas</b></span>${icone('chevron-right')}</a>${r && gastoHoje() ? `<label class="mt-2 flex items-center gap-2 text-xs text-suave"><input id="somaTreino" type="checkbox" ${db.somaTreino ? 'checked' : ''}>Somar à meta de calorias (seu nível de atividade já pode incluir o treino)</label>` : ''}</section>`;

function execucao() {
  const a = db.ativo, f = a.ficha;
  return `<section class="cartao"><p class="text-sm text-suave">Treino em andamento</p><h2 class="text-lg font-bold">${esc(f.n)}</h2></section>` + f.ex.map(k => `<section class="cartao">${ficha(k, series(f, k))}<div class="flex gap-2">${Array.from({ length: series(f, k) }, (_, i) => `<button data-serie="${k}-${i}" aria-pressed="${!!a.feitos[k + '-' + i]}" class="flex-1 rounded-xl border p-3 ${a.feitos[k + '-' + i] ? 'border-esmeralda bg-esmeralda font-bold text-grafite' : 'border-linha'}">${a.feitos[k + '-' + i] ? '✓' : 'Série ' + (i + 1)}</button>`).join('')}</div></section>`).join('') + '<button data-finalizar class="botao">Finalizar treino</button><button data-cancelar class="w-full p-3 text-sm text-red-300">Cancelar treino</button>';
}
function treinoHtml() {
  if (db.ativo) return execucao();
  const abas = pilulas([['treinos','Treinos'],['exercicios','Exercícios'],['historico','Histórico']], abaT, 'data-abat');
  if (abaT === 'exercicios') return abas + bibliotecaHtml();
  if (abaT === 'historico') {
    const l = (db.treinos || []).slice().reverse();
    return abas + cartaoSequencia() + cartao('Calorias queimadas (7 dias)', tela('gTreino')) + (l.length ? cartao('Foco muscular (séries)', tela('gMusc')) : '') + cartao('Treinos concluídos', l.slice(0, 30).map(t => `<div class="flex items-center justify-between gap-2 py-2 text-sm"><span><b>${esc(t.nome)}</b><br>${dataBr(t.d)} · ${t.min} min · ${t.series} séries · ${br(t.kcal)} kcal</span><button data-deltreino="${t.id}" class="p-2 text-red-300">Excluir</button></div>`).join('') || '<p class="text-sm text-suave">Conclua um treino para vê-lo aqui.</p>');
  }
  return abas + cartaoSequencia() + fichas().map(f => `<details class="cartao"><summary class="flex items-center gap-3">${miniatura(f.ex[0])}<span><b>${esc(f.n)}</b><br><span class="text-xs text-suave">${f.nivel} · ${f.ex.length} exercícios</span></span></summary><div class="divide-y divide-linha">${f.ex.map(k => ficha(k, series(f, k))).join('')}</div><button data-iniciar="${f.id}" class="botao mt-2">▶ Iniciar Treino</button>${f.meu ? `<button data-delficha="${f.id}" class="w-full p-2 text-sm text-red-300">Excluir ficha</button>` : ''}</details>`).join('') +
    `<details class="cartao"><summary class="font-semibold text-esmeralda">+ Montar Treino Personalizado</summary><form id="fFicha" class="mt-3 space-y-2"><label class="block text-sm">Nome<input class="campo" name="n" maxlength="40" required></label><label class="block text-sm">Séries por exercício<input class="campo" name="s" type="number" min="1" max="6" value="3" required></label>${Object.entries(EXERCICIOS).filter(([k]) => !COM_PESO.includes(k)).map(([k, e]) => `<label class="flex gap-2 text-sm"><input type="checkbox" name="ex" value="${k}">${e[0]} (${e[1]})</label>`).join('')}<button class="botao">Salvar ficha</button></form></details><p class="text-xs text-suave">Aqueça antes. Pare se sentir dor. Com lesão ou condição de saúde, procure um profissional.</p>`;
}
function graficosTreino() {
  const sem = semanaTreino();
  grafico('gTreino', 'bar', { labels: sem.map(x => dataBr(x.d).slice(0,5)), datasets: [{ label: 'kcal', data: sem.map(x => Math.round(x.kcal)), backgroundColor: '#2ee58a', borderRadius: 8 }] });
  const g = {};
  (db.treinos || []).forEach(t => Object.entries(t.grupos).forEach(([m, n]) => { g[m] = (g[m] || 0) + n; }));
  grafico('gMusc', 'doughnut', { labels: Object.keys(g), datasets: [{ data: Object.values(g), backgroundColor: ['#2ee58a','#1fb86c','#a7f3d0','#15803d','#6ee7b7','#4b5f55','#d1fae5','#0f5132'], borderWidth: 0 }] });
}

// Cronômetro de descanso (usa horário final, então não atrasa em segundo plano)
const barraDescanso = () => {
  let b = $('descanso');
  if (!b) { b = document.createElement('div'); b.id = 'descanso'; b.className = 'fixed inset-x-3 bottom-20 z-20 mx-auto hidden max-w-md rounded-2xl border border-esmeralda bg-card p-3'; b.innerHTML = '<p class="text-center">Descanso <b id="relogio" class="text-3xl text-esmeralda"></b></p><div class="mt-2 flex gap-2"><button data-mais class="flex-1 rounded-xl border border-linha p-3">+15 s</button><button data-pular class="botao flex-1">Pular descanso</button></div>'; document.body.append(b); }
  return b;
};
function tique() {
  if (!fimDescanso) return;
  const s = Math.ceil((fimDescanso - Date.now()) / 1000);
  if (s > 0) return $('relogio').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  pararDescanso(); navigator.vibrate?.([200, 100, 200]);
  if (audio) { const o = audio.createOscillator(), v = audio.createGain(); o.frequency.value = 880; v.gain.value = .15; o.connect(v).connect(audio.destination); o.start(); o.stop(audio.currentTime + .4); }
}
function descansar(seg) { fimDescanso = Date.now() + seg * 1000; barraDescanso().classList.remove('hidden'); tique(); }
function pararDescanso() { fimDescanso = 0; $('descanso')?.classList.add('hidden'); }
setInterval(tique, 250);

function finalizar() {
  const a = db.ativo, feitas = Object.keys(a.feitos), total = a.ficha.ex.reduce((n, k) => n + series(a.ficha, k), 0);
  if (!feitas.length) return alert('Marque ao menos uma série.');
  if (feitas.length < total && !confirm('Ainda há séries em aberto. Finalizar mesmo assim?')) return;
  const min = Math.min(180, Math.max(1, Math.round((Date.now() - a.ini) / 60000))), peso = db.perfil?.peso;
  const grupos = {}; feitas.forEach(x => { const m = EXERCICIOS[x.split('-')[0]][1]; grupos[m] = (grupos[m] || 0) + 1; });
  const kcal = peso ? Math.round(feitas.reduce((t, x) => t + MET[x.split('-')[0]], 0) / feitas.length * peso * min / 60) : 0;
  db.treinos = [...(db.treinos || []), { id: Date.now(), d: hoje(), nome: a.ficha.n, min, series: feitas.length, kcal, grupos }];
  delete db.ativo; pararDescanso(); salvar(); abaT = 'historico'; redesenhar(); scrollTo(0, 0);
  alert(peso ? `Treino concluído: ${min} min, cerca de ${kcal} kcal.` : 'Treino salvo. Preencha seu perfil para estimar calorias.');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-abat],[data-filtro],[data-iniciar],[data-serie],[data-finalizar],[data-cancelar],[data-mais],[data-pular],[data-delficha],[data-deltreino]'); if (!b) return;
  const d = b.dataset;
  if (d.mais !== undefined) { fimDescanso += 15000; return tique(); }
  if (d.pular !== undefined) return pararDescanso();
  if (d.finalizar !== undefined) return finalizar();
  if (d.abat) abaT = d.abat;
  else if (d.filtro) filtro = d.filtro;
  else if (d.iniciar) {
    db.ativo = { ficha: fichas().find(f => f.id === d.iniciar), ini: Date.now(), feitos: {} };
    try { audio = audio || new AudioContext(); } catch {}
  } else if (d.serie) {
    const f = db.ativo.feitos;
    if (f[d.serie]) { delete f[d.serie]; pararDescanso(); }
    else { f[d.serie] = 1; try { audio = audio || new AudioContext(); audio.resume(); } catch {} descansar(EXERCICIOS[d.serie.split('-')[0]][5]); }
  } else if (d.cancelar !== undefined) { if (!confirm('Cancelar sem salvar?')) return; delete db.ativo; pararDescanso(); }
  else if (!confirm('Excluir?')) return;
  else if (d.delficha) db.fichas = db.fichas.filter(f => f.id !== d.delficha);
  else db.treinos = db.treinos.filter(t => t.id != d.deltreino);
  salvar(); redesenhar();
  if (d.iniciar) scrollTo(0, 0);
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'fFicha') return;
  const f = new FormData(e.target), ex = f.getAll('ex');
  if (!ex.length) return alert('Escolha ao menos um exercício.');
  db.fichas = [...(db.fichas || []), { id: 'M' + Date.now(), n: f.get('n').trim(), nivel: 'Personalizado', met: 3.8, ex, s: +f.get('s'), meu: true }];
  salvar(); redesenhar();
});
document.addEventListener('change', e => { if (e.target.id === 'somaTreino') { db.somaTreino = e.target.checked; salvar(); redesenhar(); } });


// ===== Calistenia e fotos do free-exercise-db (domínio público) =====
Object.assign(EXERCICIOS, {
  inclinada:['Flexão inclinada','Peito','flexao',3,'8–12',60,'Mãos num apoio firme e encostado na parede; corpo alinhado.'],
  diamante:['Flexão diamante','Tríceps','flexao',3,'6–12',60,'Mãos próximas, cotovelos junto ao corpo.'],
  bicicleta:['Abdominal bicicleta','Core','abdominal',3,'20',45,'Gire o tronco devagar, sem puxar o pescoço.'],
  declinada:['Flexão declinada','Peito','flexao',4,'8–12',75,'Pés num apoio firme; não deixe o quadril cair.'],
  bulgaro:['Agachamento búlgaro','Pernas','afundo',3,'8 cada',75,'Pé de trás apoiado numa cadeira firme; desça na vertical.'],
  handstand:['Flexão em parada de mão','Ombros','pike',3,'3–6',90,'Só se já domina a parada de mão na parede. Proteja a cabeça com um colchonete.'],
  burpee:['Burpee completo','Cardio','escalador',3,'10',60,'Agache, estenda as pernas, faça a flexão, volte e salte.'],
  lateral:['Prancha lateral dinâmica','Core','prancha',3,'10 cada',45,'Suba e desça o quadril com o cotovelo sob o ombro.']
});
const COM_PESO = ['remada','rosca'];
const NIVEIS = { Iniciante:'CI', Intermediário:'CM', Avançado:'CA' };
const NO_CATALOGO = { flexao:'pushups', aberta:'push up wide', diamante:'push ups close triceps position', mergulho:'bench dips', superman:'superman', agacha:'bodyweight squat', afundo:'bodyweight walking lunge', ponte:'butt lift bridge', prancha:'plank', abdominal:'crunches', escalador:'mountain climbers', inclinada:'incline push up', bicicleta:'air bike', declinada:'decline push up', handstand:'handstand push ups', lateral:'side bridge', pike:'pike push up', polichinelo:'jumping jacks', bulgaro:'bulgarian split squat', burpee:'burpee', joelho:'high knees' };
const REPO = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/';
let catalogo = [], nivel = 'Iniciante', estadoFotos = 'Carregando fotos…';
const urlFoto = p => REPO + 'exercises/' + p.split('/').map(encodeURIComponent).join('/');
const noCatalogo = k => catalogo.find(e => chave(e.id) === NO_CATALOGO[k] || chave(e.name) === NO_CATALOGO[k]);
function quadro(imagens, alt) {
  return `<div class="quadro relative overflow-hidden rounded-xl bg-white"><img src="${urlFoto(imagens[0])}" alt="${esc(alt)}" loading="lazy" class="block w-full"><img src="${urlFoto(imagens[1] || imagens[0])}" alt="" loading="lazy" class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700"></div><div class="flex gap-2"><button data-pausa class="flex-1 p-2 text-xs text-esmeralda">Pausar</button><button data-alterna class="flex-1 p-2 text-xs text-esmeralda">Alternar posição</button></div>`;
}
function midiaFoto(k) {
  const e = noCatalogo(k), nome = EXERCICIOS[k][0];
  return (e ? quadro(e.images, nome) : `<div class="flex justify-center">${desenho(EXERCICIOS[k][2])}</div><p class="text-center text-xs text-suave">Sem foto disponível</p>`) +
    `<a class="block p-1 text-center text-xs text-suave underline" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(nome + ' execução correta')}">Ver execução em vídeo</a>`;
}
const miniaturaFoto = k => { const e = noCatalogo(k); return e ? `<img src="${urlFoto(e.images[0])}" alt="" loading="lazy" class="h-16 w-24 shrink-0 rounded-xl object-cover">` : desenho(EXERCICIOS[k][2]); };
async function carregarCatalogo() {
  try {
    catalogo = await cofre(null, 'exercicios').catch(() => null) || [];
    if (!catalogo.length) {
      const r = await fetch(REPO + 'dist/exercises.json'); if (!r.ok) throw new Error();
      catalogo = (await r.json()).filter(e => e.equipment === 'body only' && e.images?.length).map(({ id, name, images }) => ({ id, name, images }));
      await cofre(catalogo, 'exercicios').catch(() => {});
    }
    estadoFotos = '';
    if (location.hash === '#treino') redesenhar();
    const fotos = await caches.open('fotos-v1');
    for (const k of Object.keys(NO_CATALOGO)) for (const p of noCatalogo(k)?.images || []) {
      const u = urlFoto(p);
      if (!await fotos.match(u)) await fotos.add(u).catch(() => {});
    }
  } catch { estadoFotos = 'Fotos indisponíveis. Abra o app com internet para baixar.'; if (location.hash === '#treino') redesenhar(); }
}
const virar = q => q.lastElementChild.classList.toggle('opacity-0');
setInterval(() => document.querySelectorAll?.('.quadro:not([data-parado])').forEach(q => { if (q.offsetParent) virar(q); }), 1300);
document.addEventListener('click', e => {
  const n = e.target.closest('[data-nivel]'); if (n) { nivel = n.dataset.nivel; return redesenhar(); }
  const b = e.target.closest('[data-pausa],[data-alterna]'); if (!b) return;
  const q = b.parentElement.previousElementSibling, pausa = b.parentElement.firstElementChild;
  if (b.dataset.alterna !== undefined) { q.dataset.parado = '1'; pausa.textContent = 'Continuar'; virar(q); }
  else if (q.dataset.parado) { delete q.dataset.parado; pausa.textContent = 'Pausar'; }
  else { q.dataset.parado = '1'; pausa.textContent = 'Continuar'; }
});

// ===== Animações 3D: hasaneyldrm/exercises-dataset (mídia © Gym visual) =====
const HOSTS = ['https://cdn.jsdelivr.net/gh/hasaneyldrm/exercises-dataset@main/', 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/'];
// MET aproximado de cada movimento (o banco não informa)
const MET = { flexao:3.8, aberta:3.8, diamante:3.8, pike:3.8, mergulho:3.8, inclinada:3.5, declinada:5, handstand:8, remada:3.8, rosca:3.5, superman:2.8, agacha:5, afundo:4, bulgaro:5, ponte:3, prancha:3, abdominal:2.8, bicicleta:3.8, lateral:3.8, escalador:8, polichinelo:8, joelho:8, burpee:8 };
const NOMES_3D = { flexao:['push up'], aberta:['wide hand push up','wide push up'], diamante:['diamond push up'], pike:['pike push up','pike to cobra push up'], mergulho:['bench dip knees bent','triceps dip bench leg','triceps dips floor'], inclinada:['incline push up'], declinada:['decline push up'], handstand:['handstand push up'], superman:['superman'], agacha:['squat','bodyweight squat'], afundo:['walking lunge','forward lunge'], bulgaro:['bulgarian split squat'], ponte:['low glute bridge on floor','glute bridge march'], prancha:['front plank','weighted front plank'], abdominal:['crunch floor'], bicicleta:['air bike'], lateral:['side plank hip adduction','bodyweight incline side plank'], escalador:['mountain climber'], polichinelo:['jack jump','star jump male'], joelho:['high knee against wall'], burpee:['burpee','jack burpee'] };
let animacoes = [], equip = 'body weight', alvoTroca = '', estado3D = 'Baixando animações…';
const urlAnim = p => HOSTS[0] + p;
const achar3D = k => { const id = db.anim?.[k]; if (id) return animacoes.find(a => a.id === id); for (const n of NOMES_3D[k] || []) { const a = animacoes.find(x => x.equipment === 'body weight' && chave(x.name) === n); if (a) return a; } };
const credito = '<p class="text-center text-[10px] text-suave">© Gym visual · gymvisual.com</p>';
const img3D = (p, alt, cls) => `<img src="${urlAnim(p)}" alt="${esc(alt)}" loading="lazy" data-reserva="${p}" class="${cls}">`;
document.addEventListener('error', e => { const p = e.target.dataset?.reserva; if (p) { delete e.target.dataset.reserva; e.target.src = HOSTS[1] + p; } }, true);
function midia(k) {
  const a = achar3D(k), nome = EXERCICIOS[k][0];
  const botao = animacoes.length ? `<button data-trocar="${k}" class="w-full p-2 text-xs text-esmeralda">${a ? 'Trocar animação' : 'Escolher animação 3D'}</button>` : '';
  if (!a) return midiaFoto(k) + botao;
  return `<div class="rounded-2xl bg-white p-2">${img3D(a.gif, nome, 'mx-auto block h-44 w-44')}</div>${credito}${botao}<a class="block p-1 text-center text-xs text-suave underline" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(nome + ' execução correta')}">Ver execução em vídeo</a>`;
}
const miniatura = k => { const a = achar3D(k); return a ? img3D(a.image, '', 'h-16 w-16 shrink-0 rounded-xl bg-white') : miniaturaFoto(k); };
function catalogo3D() {
  const tipos = [...new Set(animacoes.map(a => a.equipment))].sort(), l = animacoes.filter(a => a.equipment === equip);
  return `<label class="mb-3 block text-sm">Equipamento (nomes em inglês)<select id="equip" class="campo">${tipos.map(t => `<option ${t === equip ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><p class="text-xs text-suave">${l.length} exercícios, primeiros 30.</p>` + l.slice(0, 30).map(a => `<details class="py-2"><summary>${esc(a.name)}</summary><div class="rounded-2xl bg-white p-2">${img3D(a.gif, a.name, 'mx-auto block h-44 w-44')}</div>${credito}</details>`).join('');
}
function listarTroca() {
  const q = chave($('q3d').value);
  $('r3d').innerHTML = animacoes.filter(a => a.equipment === 'body weight' && chave(a.name).includes(q)).slice(0, 20).map(a => `<button data-usar="${a.id}" class="flex w-full items-center gap-3 border-b border-linha py-2 text-left text-sm">${img3D(a.image, '', 'h-14 w-14 rounded-lg bg-white')}${esc(a.name)}</button>`).join('') || '<p class="text-sm">Nada encontrado.</p>';
}
let janela;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-trocar],[data-usar],[data-sair3d]'); if (!b) return;
  if (b.dataset.trocar) {
    alvoTroca = b.dataset.trocar;
    if (!janela) { janela = document.createElement('dialog'); janela.className = 'm-auto w-full max-w-md max-h-[85vh] rounded-2xl border border-linha bg-card p-4 text-texto'; document.body.append(janela); }
    janela.innerHTML = `<div class="flex justify-between"><b>${EXERCICIOS[alvoTroca][0]}</b><button data-sair3d class="p-2 text-suave">Fechar</button></div><input id="q3d" class="campo" placeholder="Buscar em inglês (ex.: push, squat)" value="${(NOMES_3D[alvoTroca]?.[0] || '').split(' ')[0]}"><div id="r3d"></div>${credito}`;
    listarTroca(); janela.showModal();
  } else {
    if (b.dataset.usar) { db.anim = { ...db.anim, [alvoTroca]: b.dataset.usar }; salvar(); redesenhar(); }
    janela.close();
  }
});
document.addEventListener('input', e => { if (e.target.id === 'q3d') listarTroca(); });
document.addEventListener('change', e => { if (e.target.id === 'equip') { equip = e.target.value; redesenhar(); } });
async function carregar3D() {
  try {
    animacoes = await cofre(null, 'animacoes').catch(() => null) || [];
    if (!animacoes.length) {
      let r;
      for (const h of HOSTS) { r = await fetch(h + 'data/exercises.json').catch(() => null); if (r?.ok) break; }
      if (!r?.ok) throw new Error();
      animacoes = (await r.json()).map(a => ({ id: a.id, name: a.name, equipment: a.equipment, gif: a.gif_url, image: a.image })).filter(a => a.gif);
      await cofre(animacoes, 'animacoes').catch(() => {});
    }
    estado3D = '';
    if (location.hash === '#treino') redesenhar();
    const c = await caches.open('fotos-v1');
    for (const k of Object.keys(NOMES_3D)) { const a = achar3D(k); if (a) for (const p of [a.gif, a.image]) if (!await c.match(urlAnim(p))) await c.add(urlAnim(p)).catch(() => {}); }
  } catch { estado3D = 'Animações 3D indisponíveis. Abra com internet para baixar.'; }
}
function bibliotecaHtml() {
  const grupos = ['Todos', 'Calistenia', 'Catálogo', ...new Set(Object.entries(EXERCICIOS).filter(([k]) => !COM_PESO.includes(k)).map(([, v]) => v[1]))];
  let corpo;
  if (filtro === 'Catálogo') corpo = catalogo3D();
  else {
    const lista = filtro === 'Calistenia' ? PRONTAS.find(f => f.id === NIVEIS[nivel]).ex : Object.keys(EXERCICIOS).filter(k => !COM_PESO.includes(k) && (filtro === 'Todos' || EXERCICIOS[k][1] === filtro));
    corpo = lista.map(k => ficha(k, EXERCICIOS[k][3])).join('') + (filtro === 'Calistenia' ? `<button data-iniciar="${NIVEIS[nivel]}" class="botao mt-2">▶ Iniciar Treino ${nivel}</button>` : '');
  }
  return pilulas(grupos.map(g => [g, g]), filtro, 'data-filtro') + (filtro === 'Calistenia' ? pilulas(Object.keys(NIVEIS).map(n => [n, n]), nivel, 'data-nivel') : '') + (estado3D ? `<p class="mb-2 text-xs text-amber-300">${estado3D}</p>` : '') + `<section class="cartao divide-y divide-linha">${corpo}</section>`;
}

const telas = { inicio:['Início','home'], avaliacao:['Avaliação','ruler'], nutricao:['Nutrição','utensils'], treino:['Treino','dumbbell'], mais:['Mais','layout-grid'], evolucao:['Evolução','line-chart'], habitos:['Hábitos','droplet'], config:['Configurações','settings'] };
const extras = ['evolucao','habitos','config'];
const icone = n => `<i data-lucide="${n}"></i>`;
function desenhar() {
  const h = location.hash.slice(1), id = Object.hasOwn(telas, h) ? h : 'inicio', r = calcular();
  graficos.forEach(g => g.destroy()); graficos = [];
  $('titulo').textContent = id === 'inicio' ? 'FitControl Pro' : id === 'avaliacao' ? 'Avaliação Corporal' : telas[id][0];
  $('topo').innerHTML = id === 'inicio' ? icone('dumbbell') : `<a href="#inicio" aria-label="Voltar">${icone('arrow-left')}</a>`;
  $('conteudo').innerHTML =
    id === 'inicio' ? inicio() : id === 'avaliacao' ? avaliacao() : id === 'nutricao' ? nutricao() : id === 'evolucao' ? evolucaoHtml()
    : id === 'treino' ? treinoHtml() : id === 'config' ? configHtml() : id === 'mais' ? extras.map(k => `<a href="#${k}" class="cartao flex gap-3">${icone(telas[k][1])}${telas[k][0]}</a>`).join('')
    : '<section class="cartao text-center text-suave">Este módulo chega nas próximas etapas.</section>';
  $('barra').innerHTML = ['inicio','avaliacao','nutricao','treino','mais'].map(k => `<a href="#${k}" class="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs ${k === id || (k === 'mais' && extras.includes(id)) ? 'text-esmeralda' : 'text-suave'}">${icone(telas[k][1])}${telas[k][0]}</a>`).join('');
  if (r) roscas(r);
  linhaPeso();
  graficosTreino();
  const sem = semana();
  grafico('gSemana', 'bar', { labels: sem.map(x => dataBr(x.d).slice(0,5)), datasets: [{ label: 'Consumido (kcal)', data: sem.map(x => Math.round(x.kcal)), backgroundColor: '#2ee58a' }, ...(r ? [{ type: 'line', label: 'Meta atual', data: sem.map(() => Math.round(r.kcal)), borderColor: '#98a29e', pointRadius: 0 }] : [])] });
  grafico('gSemMac', 'bar', { labels: sem.map(x => dataBr(x.d).slice(0,5)), datasets: [['Proteínas','p'],['Carboidratos','c'],['Gorduras','g']].map(([label, k], i) => ({ label, data: sem.map(x => Math.round(x[k])), backgroundColor: CORES[i] })) });
  const s7 = ultimos7();
  grafico('gMini', 'line', { labels: s7.map(x => dataBr(x.d).slice(0,5)), datasets: [{ data: s7.map(x => x.p), borderColor: '#2ee58a', backgroundColor: '#2ee58a', pointRadius: 4, pointHitRadius: 20 }] }, { plugins: { legend: { display: false } } });
  window.lucide && lucide.createIcons();
}
const redesenhar = () => { const y = scrollY; desenhar(); scrollTo(0, y); if (modal?.open) listaModal(); };

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === 'fPerfil') {
    db.perfil = { peso: +f.peso, altura: +f.altura, idade: +f.idade, sexo: f.sexo, ativ: +f.ativ, pmeta: +f.pmeta || null };
    db.manual = null;
    pesar(hoje(), +f.peso);
  } else if (e.target.id === 'fMedidas') {
    const m = { d: hoje() }; MEDIDAS.forEach(([k]) => { if (f[k]) m[k] = +f[k]; });
    db.medidas = [...(db.medidas || []).filter(x => x.d !== m.d), m]; aba = 'resumo';
  } else if (e.target.id === 'fPeso') pesar(f.d, +f.p);
  else if (e.target.id === 'fItem') {
    const [nome, k, p, c, g] = escolhido, gr = gramas(), q = gr / 100;
    db.diario.push({ id: Date.now(), d: hoje(), ref: refeicao, nome, gramas: gr, kcal: k * q, p: p * q, c: c * q, g: g * q });
    salvar(); redesenhar(); return abrirModal();
  } else if (e.target.id === 'fCustom') {
    db.custom.push([f.n.trim(), +f.k, +f.p, +f.c, +f.g]);
    salvar(); abrirModal(); return escolher(db.custom.at(-1));
  }
  salvar(); redesenhar();
});
document.addEventListener('click', e => {
  const x = e.target.closest('[data-aba],[data-agua]');
  if (x) {
    if (x.dataset.aba) aba = x.dataset.aba;
    else { db.agua = db.agua || {}; db.agua[hoje()] = Math.max(0, (db.agua[hoje()] || 0) + +x.dataset.agua); salvar(); }
    return redesenhar();
  }
  const b = e.target.closest('[data-obj],[data-del],[data-delpeso]'); if (!b) return;
  const { obj, del, delpeso } = b.dataset;
  if (obj) db.manual = obj;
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

// Refeições extras
document.addEventListener('click', e => {
  if (e.target.closest('[data-novaref]')) {
    const n = (prompt('Nome da nova refeição (ex.: Ceia, Pré-treino)') || '').trim().slice(0, 30);
    if (!n || REFS.some(x => chave(x) === chave(n))) return;
    REFS.push(n); db.refs = [...(db.refs || []), n]; salvar(); redesenhar(); abrirModal(n);
  } else if (e.target.closest('[data-delref]')) {
    if (!confirm('Excluir esta refeição da lista? O histórico é mantido.')) return;
    if (db.diario.some(i => i.d === hoje() && i.ref === refeicao)) return alert('Exclua antes os itens de hoje desta refeição.');
    db.refs = db.refs.filter(x => x !== refeicao); REFS.splice(REFS.indexOf(refeicao), 1); refeicao = REFS[0];
    salvar(); modal.close(); redesenhar();
  }
});

// Código de barras (Open Food Facts)
let leitor = null, pedido = 0, itensIA = [];
async function pararCamera() {
  const l = leitor; leitor = null;
  if (l) try { await l.stop(); l.clear(); } catch {}
}
function modo(m) {
  pararCamera();
  [['buscar','mBuscar'],['manual','fCustom'],['codigo','mCodigo'],['foto','mFoto']].forEach(([k, id]) => $(id).classList.toggle('hidden', k !== m));
}
async function abrirCamera() {
  if (!window.Html5Qrcode) return $('eanMsg').textContent = 'Leitor não carregado. Conecte à internet ou digite o código.';
  await pararCamera();
  const f = window.Html5QrcodeSupportedFormats, l = leitor = new Html5Qrcode('leitor', { formatsToSupport: [f.EAN_13, f.EAN_8, f.UPC_A, f.UPC_E] });
  try {
    await l.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 250, height: 150 } }, async codigo => {
      if (leitor !== l) return;
      await pararCamera(); $('ean').value = codigo; buscarCodigo(codigo);
    });
    if (leitor !== l) { await l.stop(); l.clear(); }
  } catch { $('eanMsg').textContent = 'Não foi possível abrir a câmera. Libere a permissão ou digite o código.'; }
}
async function buscarCodigo(codigo) {
  const ean = codigo.replace(/\D/g, ''), meu = ++pedido;
  if (ean.length < 8) return $('eanMsg').textContent = 'Digite de 8 a 14 números.';
  $('eanMsg').textContent = 'Buscando…';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=product_name,product_name_pt,brands,nutriments`);
    if (!r.ok && r.status !== 404) throw new Error();
    const p = (await r.json()).product;
    if (meu !== pedido) return;
    if (!p) return $('eanMsg').textContent = 'Produto não encontrado. Use o cadastro manual.';
    const n = p.nutriments || {}, campos = ['energy-kcal_100g','proteins_100g','carbohydrates_100g','fat_100g'];
    const v = campos.map(c => Math.round((+n[c] || 0) * 10) / 10);
    const nome = [p.product_name_pt || p.product_name || `Produto ${ean}`, p.brands].filter(Boolean).join(' - ').slice(0, 60);
    if (campos.some(c => n[c] === undefined)) {
      modo('manual');
      const el = $('fCustom').elements; el.n.value = nome;
      ['k','p','c','g'].forEach((k, i) => { el[k].value = n[campos[i]] === undefined ? '' : v[i]; });
      return alert('Dados incompletos. Complete pelo rótulo e toque em Cadastrar.');
    }
    const item = [nome, ...v];
    if (!db.custom.some(a => a[0] === nome)) { db.custom.push(item); salvar(); }
    $('eanMsg').textContent = ''; modo('buscar'); escolher(item);
  } catch { $('eanMsg').textContent = 'Falha na consulta. Verifique a internet.'; }
}

// Foto do prato (Gemini). A chave fica só neste aparelho
const ler = (k, padrao = '') => { try { return localStorage.getItem(k) || padrao; } catch { return padrao; } };
const chaveIA = () => ler('fitcontrol.gemini'), modeloIA = () => ler('fitcontrol.modelo', 'gemini-3.8-flash');
async function gemini(caminho, corpo) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modeloIA())}${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { 'x-goog-api-key': chaveIA(), 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo) });
  if (!r.ok) throw new Error({ 400: 'Chave ou pedido inválido.', 401: 'Chave não aceita.', 403: 'Chave sem permissão.', 404: 'Modelo indisponível: troque o nome em Configurações.', 429: 'Limite de uso atingido. Tente mais tarde.' }[r.status] || `Erro ${r.status}.`);
  return r.json();
}
async function reduzir(arquivo) {
  const img = await createImageBitmap(arquivo), w = Math.min(800, img.width), c = document.createElement('canvas');
  c.width = w; c.height = Math.round(img.height * w / img.width);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .7).split(',')[1];
}
async function analisarFoto(arquivo) {
  if (!chaveIA()) return $('iaMsg').textContent = 'Salve sua chave em Mais > Configurações.';
  const meu = ++pedido; $('iaMsg').textContent = 'Analisando…'; $('iaLista').innerHTML = '';
  try {
    const data = await reduzir(arquivo);
    const j = await gemini(':generateContent', { contents: [{ parts: [{ text: 'Identifique os alimentos deste prato. Responda só com JSON: {"itens":[{"nome":"texto em português","gramas":0,"kcal":0,"proteinas":0,"carboidratos":0,"gorduras":0}]}. Os valores nutricionais são do peso estimado de cada item. Sem alimentos, use lista vazia.' }, { inline_data: { mime_type: 'image/jpeg', data } }] }], generationConfig: { responseMimeType: 'application/json' } });
    if (meu !== pedido) return;
    const texto = j.candidates[0].content.parts.filter(p => p.text && !p.thought).map(p => p.text).join('');
    itensIA = JSON.parse(texto.replace(/```json|```/g, '')).itens.map(i => ({ nome: String(i.nome).slice(0, 60), gramas: +i.gramas, kcal: +i.kcal || 0, p: +i.proteinas || 0, c: +i.carboidratos || 0, g: +i.gorduras || 0 })).filter(i => i.gramas > 0);
    $('iaMsg').textContent = itensIA.length ? '' : 'Nenhum alimento identificado.';
    $('iaLista').innerHTML = itensIA.length ? itensIA.map((i, n) => `<div class="flex items-center gap-2 border-b border-linha py-2 text-sm"><input type="checkbox" id="iaOk${n}" checked aria-label="Incluir"><span class="min-w-0 flex-1">${esc(i.nome)}<br><span id="iaKcal${n}" class="text-suave">${br(i.kcal)} kcal</span></span><input data-ia="${n}" id="iaG${n}" class="campo !mt-0 !w-20" type="number" inputmode="decimal" min="1" max="3000" value="${Math.round(i.gramas)}" aria-label="Gramas">g</div>`).join('') + '<button data-addia class="botao mt-2">Adicionar Tudo à Refeição</button>' : '';
  } catch (err) {
    if (meu === pedido) $('iaMsg').textContent = /^(Chave|Modelo|Limite|Erro)/.test(err.message) ? err.message : 'Não foi possível analisar. Verifique a internet e tente outra foto.';
  }
}
document.addEventListener('input', e => { const n = e.target.dataset?.ia; if (n !== undefined) $('iaKcal' + n).textContent = br(itensIA[n].kcal * e.target.value / itensIA[n].gramas) + ' kcal'; });
document.addEventListener('change', e => { if (e.target.id === 'foto' && e.target.files[0]) { analisarFoto(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-camera],[data-ean],[data-addia],[data-ia-salvar],[data-ia-testar],[data-ia-apagar]'); if (!b) return;
  const d = b.dataset;
  if (d.camera !== undefined) abrirCamera();
  else if (d.ean !== undefined) { await pararCamera(); buscarCodigo($('ean').value); }
  else if (d.addia !== undefined) {
    itensIA.forEach((i, n) => {
      const gr = +$('iaG' + n).value, q = gr / i.gramas;
      if ($('iaOk' + n).checked && gr > 0 && gr <= 3000) db.diario.push({ id: Date.now() + n, d: hoje(), ref: refeicao, nome: i.nome + ' (IA)', gramas: gr, kcal: i.kcal * q, p: i.p * q, c: i.c * q, g: i.g * q });
    });
    salvar(); redesenhar(); abrirModal();
  } else if (d.iaApagar !== undefined) { localStorage.removeItem('fitcontrol.gemini'); redesenhar(); }
  else {
    const k = $('iaChave').value.trim();
    if (k) localStorage.setItem('fitcontrol.gemini', k);
    localStorage.setItem('fitcontrol.modelo', $('iaModelo').value.trim() || 'gemini-3.8-flash');
    if (d.iaSalvar !== undefined) { $('iaChave').value = ''; return $('iaStatus').textContent = chaveIA() ? 'Salvo neste aparelho.' : 'Cole a chave primeiro.'; }
    if (!chaveIA()) return $('iaStatus').textContent = 'Cole a chave primeiro.';
    $('iaStatus').textContent = 'Testando…';
    try { await gemini(''); $('iaStatus').textContent = 'Conexão OK.'; } catch (err) { $('iaStatus').textContent = err.message; }
  }
});
const configHtml = () => cartao('Inteligência Artificial (Gemini)', `<label class="text-sm">Chave API do Google AI Studio<input id="iaChave" class="campo" type="password" autocomplete="off" placeholder="${chaveIA() ? 'Chave salva' : 'Cole sua chave'}"></label><label class="mt-2 block text-sm">Modelo<input id="iaModelo" class="campo" value="${esc(modeloIA())}"></label><div class="mt-3 space-y-2"><button data-ia-salvar class="botao">Salvar</button><button data-ia-testar class="botao">Testar Conexão</button><button data-ia-apagar class="w-full p-2 text-sm text-red-300">Apagar chave</button></div><p id="iaStatus" class="text-sm"></p><p class="mt-2 text-xs text-suave">A chave fica só neste navegador. Não a publique no GitHub.</p>`);


// Inicia só depois de tudo declarado
desenhar(); rede(); carregarBase();
carregarCatalogo();
carregar3D();
