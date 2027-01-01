const telas = {
  inicio: ['Início','home',3,'Peso, IMC, calorias, água e próximo treino aparecerão aqui.'],
  avaliacao: ['Avaliação','ruler',2,'Perfil, medidas corporais e histórico.'],
  nutricao: ['Nutrição','utensils',4,'Diário alimentar e banco de alimentos.'],
  treino: ['Treino','dumbbell',5,'Biblioteca de exercícios e montador de treinos.'],
  mais: ['Mais','layout-grid'],
  evolucao: ['Evolução','line-chart',7,'Gráficos e comparação entre períodos.'],
  habitos: ['Hábitos','droplet',8,'Água, sono, caminhadas e descanso.'],
  config: ['Configurações','settings',8,'Preferências, backup e restauração.']
};
const principais = ['inicio','avaliacao','nutricao','treino','mais'];
const extras = ['evolucao','habitos','config'];
const $ = id => document.getElementById(id);
const icone = (n, c = '') => `<i data-lucide="${n}" class="${c}"></i>`;

function desenhar() {
  const h = location.hash.slice(1);
  const id = Object.hasOwn(telas, h) ? h : 'inicio';
  const [nome, ic, etapa, texto] = telas[id];
  $('titulo').innerHTML = id === 'inicio' ? 'FitControl <span class="text-esmeralda">Pro</span>' : nome;
  $('conteudo').innerHTML = id === 'mais'
    ? '<div class="divide-y divide-linha rounded-2xl border border-linha bg-card">' + extras.map(k =>
        `<a href="#${k}" class="flex items-center gap-3 p-4">${icone(telas[k][1],'text-esmeralda')}<span class="flex-1">${telas[k][0]}</span>${icone('chevron-right','text-suave')}</a>`).join('') + '</div>'
    : `<section class="rounded-2xl border border-linha bg-card p-6 text-center">${icone(ic,'mx-auto mb-4 h-11 w-11 text-esmeralda')}<p class="mb-2">${texto}</p><p class="text-sm text-suave">Este módulo ainda não está disponível. Chega na etapa ${etapa}.</p></section>`;
  $('barra').innerHTML = principais.map(k => {
    const ativo = k === id || (k === 'mais' && extras.includes(id));
    return `<a href="#${k}" class="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs ${ativo ? 'text-esmeralda' : 'text-suave'}">${icone(telas[k][1])}${telas[k][0]}</a>`;
  }).join('');
  if (window.lucide) lucide.createIcons();
}

const rede = () => $('offline').classList.toggle('hidden', navigator.onLine);
$('data').textContent = new Date().toLocaleDateString('pt-BR', { weekday:'long', day:'numeric', month:'long' });
addEventListener('hashchange', desenhar);
addEventListener('online', rede);
addEventListener('offline', rede);
desenhar();
rede();

if ('serviceWorker' in navigator) {
  const jaControlado = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const avisar = w => {
      if (!w || !jaControlado) return;
      $('atualizar').classList.remove('hidden');
      $('atualizar').onclick = () => w.postMessage('atualizar');
    };
    avisar(reg.waiting);
    reg.onupdatefound = () => {
      const w = reg.installing;
      w.onstatechange = () => { if (w.state === 'installed') avisar(w); };
    };
  });
  if (jaControlado) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
}
