/* Resultados: a lista de provas, o marcador de cada uma e o agrupamento por
   época. É o coração do sítio — tudo o resto pendura-se nisto.

   Regra que atravessa o ficheiro: nada se inventa. Quando a classificação
   final de uma prova não está publicada, fica o marcador e a caixa da posição
   diz que não sabe. É menos bonito do que pôr lá um número, e é o certo. */

import { icone } from './icones.js';

let CACHE = null;

export async function carregar() {
  if (CACHE) return CACHE;
  try {
    CACHE = await (await fetch('/data/resultados.json', { cache: 'no-cache' })).json();
  } catch (e) {
    console.warn('resultados:', e.message);
    CACHE = { provas: [] };
  }
  return CACHE;
}

/* ── quantas provas, a sério ──────────────────────────────────
 *
 * O data/resultados.json é uma lista escolhida: as provas que têm classificação
 * conhecida, fonte e alguma coisa para dizer. São cinquenta e sete em nove
 * épocas — e dava a impressão errada de quem joga meia dúzia de torneios por
 * ano. O registo federado dela tem duzentas e sessenta e uma provas.
 *
 * As duas coisas são verdade e são diferentes: o volume é o registo da
 * federação, os resultados são os que estão apurados. Cada número vem de onde
 * o sabe — o volume da FPG, os pódios e as vitórias da lista.
 *
 * O ficheiro é escrito por scripts/myfpg.mjs. Se faltar, tudo continua a
 * funcionar com as contagens da lista: um número a menos, e nunca um errado. */
let FPG = null;

export async function registoFederado() {
  if (FPG) return FPG;
  try {
    FPG = await (await fetch('/data/provas-fpg.json', { cache: 'no-cache' })).json();
  } catch {
    FPG = { total: 0, anos: {} };
  }
  return FPG;
}

/* ── peças pequenas ───────────────────────────────────────── */

const MESES = {
  pt: ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
};

export function dataCurta(p, lingua) {
  if (p.dataTexto) return (p.dataTexto[lingua] || p.dataTexto.pt).toUpperCase();
  const d = new Date(`${p.data}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(p.ano);
  return `${d.getDate()} ${MESES[lingua === 'en' ? 'en' : 'pt'][d.getMonth()]} ${d.getFullYear()}`;
}

/* Mês e ano — «DEZ 2017». Para legendas de gráficos, onde o dia não acrescenta
   nada a uma linha que atravessa nove anos. */
export function mesAno(iso, lingua) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 4);
  return `${MESES[lingua === 'en' ? 'en' : 'pt'][d.getMonth()]} ${d.getFullYear()}`;
}

/* Ordinal da posição. Ela é uma jogadora — em português o ordinal é feminino,
   e escrever «1.º» num sítio que é dela seria descuido, não economia. */
function ordinal(n, lingua) {
  if (lingua === 'en') {
    const r = n % 100;
    if (r >= 11 && r <= 13) return 'th';
    return ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  }
  return '.ª';
}

function caixaPos(p, lingua) {
  if (p.pos == null) {
    const t = lingua === 'en' ? 'Final placing not published' : 'Classificação final não publicada';
    return `<span class="pos pos--sem" title="${t}" aria-label="${t}">${icone('bola', 'ph__i')}</span>`;
  }
  const cls = p.pos <= 3 ? ` pos--${p.pos}` : '';
  const t = p.posT ? 'T' : '';
  const lido = (p.posTexto?.[lingua] || p.posTexto?.pt) || `${t}${p.pos}${ordinal(p.pos, lingua)}`;
  /* O número e o ordinal vão dentro de um <span> só. A caixa é uma grelha
     centrada, e sem este embrulho o texto solto e o <sup> tornavam-se dois
     itens da grelha — o ordinal caía para a linha de baixo. */
  return `<span class="pos${cls}" aria-label="${lido}"><span>${t}${p.pos}<sup>${ordinal(p.pos, lingua)}</sup></span></span>`;
}

/* ── os marcadores saíram da página ──────────────────────────
 *
 * Cada prova mostrava as voltas, o total e o resultado face ao par. Numa lista
 * de quarenta provas isso são cento e tal números, e a página deixava de se ler
 * — a classificação, que é o que interessa, ficava afogada em algarismos.
 *
 * Os números não se perderam: continuam todos no data/resultados.json, que é
 * público e está anunciado no llms.txt, e é de lá que sai a média por época.
 * O que saiu foi mostrá-los todos ao mesmo tempo. */

const SELOS = {
  wagr: { pt: 'WAGR', en: 'WAGR', cls: 'selo--wagr' },
  titulo: { pt: 'Título', en: 'Title', cls: 'selo--titulo' },
  podio: { pt: 'Pódio', en: 'Podium', cls: 'selo--titulo' },
  selecao: { pt: 'Seleção', en: 'National team', cls: 'selo--selecao' },
};

function selos(p, lingua) {
  return (p.selos || [])
    .map((s) => SELOS[s])
    .filter(Boolean)
    .map((s) => `<span class="selo ${s.cls}">${s[lingua] || s.pt}</span>`)
    .join('');
}

const tx = (v, lingua) => (typeof v === 'string' ? v : v?.[lingua] || v?.pt || '');

/* ── o que conta como vitória e como pódio ────────────────────
 *
 * Ganhar o ranking de um circuito é um feito e aparece na época em que
 * aconteceu, mas não é uma prova: é a soma de várias, e as que ganhou já estão
 * contadas uma a uma. Uma entrada com `ranking: true` fica fora das duas
 * contagens. O scripts/vigia.mjs usa a mesma régua para o número da ficha. */
const ganhou = (p) => p.pos === 1 && !p.ranking;
const noPodio = (p) => p.pos != null && p.pos <= 3 && !p.ranking;

/* ── as voltas de uma prova, quando valem a pena ──────────────
 *
 * As voltas saíram da lista (ver acima) e continuam fora dela. Uma prova com
 * `marcador: true` é a exceção: aquela em que as voltas são a notícia. O sinal
 * é o «−» tipográfico, da largura do «+», e não o hífen. */
export function marcador(p, lingua = 'pt') {
  if (!p?.marcador || !p.voltas?.length) return '';
  const par = p.par == null ? ''
    : p.par === 0 ? (lingua === 'en' ? ' (level par)' : ' (par)')
      : ` (${p.par < 0 ? '−' : '+'}${Math.abs(p.par)})`;
  return `${p.voltas.join('-')} · ${p.total ?? p.voltas.reduce((a, b) => a + b, 0)}${par}`;
}

/* O comunicado de uma prova, pela âncora dele na página de imprensa. */
export const comunicadoDe = (p, lingua = 'pt') => (p?.comunicado
  ? `${lingua === 'en' ? '/en' : ''}/imprensa.html#${p.comunicado}` : '');

/* ── uma prova ────────────────────────────────────────────── */

/* Uma prova é a data, o nome, onde foi e em que lugar ficou. Mais nada.
 *
 * Levava também as voltas, o total, o resultado face ao par e um comentário
 * escrito à mão. Quarenta provas assim são uma parede: quem chega para saber o
 * que ela fez em 2025 lê duzentos números e três parágrafos por ano, e desiste
 * antes de chegar ao que interessa. */
function linhaProva(p, lingua, { comNota = false } = {}) {
  const local = [p.campo, tx(p.local, lingua)].filter(Boolean).join(' · ');
  const especial = p.posTexto ? `<span class="selo selo--titulo">${tx(p.posTexto, lingua)}</span>` : '';
  /* De onde veio este resultado. É a única linha que fica além do essencial, e
     fica porque é ela que faz a diferença entre uma afirmação e uma afirmação
     que alguém pode ir verificar — que é a razão de ser deste sítio. */
  const en = lingua === 'en';
  const origem = `${en ? 'Source' : 'Fonte'}: ${tx(p.fonte?.nome, lingua)}`;
  /* Uma fonte sem endereço público — o scoring da federação, que só abre com
     sessão — diz-se na mesma, em texto. Sem ligação, mas dita. */
  const fonte = !comNota || !p.fonte?.nome ? ''
    : p.fonte.url
      ? `<a href="${p.fonte.url}" target="_blank" rel="noopener" data-mag>${origem}</a>`
      : `<span>${origem}</span>`;
  const comunicado = comNota && p.comunicado
    ? `<a href="${comunicadoDe(p, lingua)}" data-mag>${en ? 'Press release' : 'Comunicado'}</a>` : '';
  const voltas = comNota ? marcador(p, lingua) : '';

  return `
    <article class="prova" data-ano="${p.ano}" data-id="${p.id}">
      ${caixaPos(p, lingua)}
      <div class="prova__q">
        <span class="prova__data num">${dataCurta(p, lingua)}${p.escalao ? ` · ${tx(p.escalao, lingua)}` : ''}</span>
        <h3 class="prova__t">${tx(p.torneio, lingua)}</h3>
        ${local ? `<p class="prova__l">${local}</p>` : ''}
        ${voltas ? `<p class="prova__m num">${voltas}</p>` : ''}
        ${comunicado || fonte ? `<p class="prova__f">${[comunicado, fonte].filter(Boolean).join(' ')}</p>` : ''}
      </div>
      <div class="prova__a">
        ${especial}
        ${selos(p, lingua)}
      </div>
    </article>`;
}

/* Dentro de uma época o ano já está dito em cima, em grande: a data de cada
   prova diz o dia e o mês, e chega. */
const MESES_L = {
  pt: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

function dataSemAno(p, lingua) {
  if (p.dataTexto) return tx(p.dataTexto, lingua).replace(new RegExp(`[\\s,]*${p.ano}\\s*$`), '');
  const d = new Date(`${p.data}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MESES_L[lingua === 'en' ? 'en' : 'pt'][d.getMonth()]}`;
}

/* ── uma prova, na página das épocas ──────────────────────────
 *
 * A página das épocas é a lista de provas, e mais nada: o relato do ano, a
 * caixa de destaques e a imprensa saíram daqui (a imprensa mora agora na
 * página dela). Com a lista à vista logo ao abrir o ano, cada prova tem de
 * caber em pouco: o lugar, o nome, quando e onde, e de onde vem o resultado.
 *
 * Uma etiqueta escrita por extenso — «Campeã Nacional», «Vice-campeã» — já diz
 * que houve título ou pódio; a etiqueta genérica ao lado seria dizer o mesmo
 * duas vezes, e sai. */
function linhaEpoca(p, lingua) {
  const en = lingua === 'en';
  const local = [p.campo, tx(p.local, lingua)].filter(Boolean).join(' · ');
  const quando = [dataSemAno(p, lingua), p.escalao ? tx(p.escalao, lingua) : ''].filter(Boolean).join(' · ');
  const especial = p.posTexto ? `<span class="selo selo--titulo">${tx(p.posTexto, lingua)}</span>` : '';
  const genericos = selos(p.posTexto
    ? { selos: (p.selos || []).filter((x) => x !== 'titulo' && x !== 'podio') } : p, lingua);

  const origem = `${en ? 'Source' : 'Fonte'}: ${tx(p.fonte?.nome, lingua)}`;
  const fonte = !p.fonte?.nome ? ''
    : p.fonte.url
      ? `<a href="${p.fonte.url}" target="_blank" rel="noopener" data-mag>${origem}</a>`
      : `<span>${origem}</span>`;
  const comunicado = p.comunicado
    ? `<a href="${comunicadoDe(p, lingua)}" data-mag>${en ? 'Press release' : 'Comunicado'}</a>` : '';
  const voltas = marcador(p, lingua);
  const etiquetas = `${especial}${genericos}`;
  const ligacoes = [comunicado, fonte].filter(Boolean).join(' ');

  return `
    <article class="prova prova--c" data-ano="${p.ano}" data-id="${p.id}">
      ${caixaPos(p, lingua)}
      <div class="prova__q">
        ${quando ? `<span class="prova__data num">${quando}</span>` : ''}
        <h3 class="prova__t">${tx(p.torneio, lingua)}</h3>
        ${local ? `<p class="prova__l">${local}</p>` : ''}
        ${voltas ? `<p class="prova__m num">${voltas}</p>` : ''}
      </div>
      ${etiquetas || ligacoes ? `<div class="prova__a">
        ${etiquetas ? `<span class="prova__s">${etiquetas}</span>` : ''}
        ${ligacoes ? `<p class="prova__f">${ligacoes}</p>` : ''}
      </div>` : ''}
    </article>`;
}

/* O realce ao passar por cima é feito aqui, e não em CSS puro, porque o
   preenchimento tem de sair quando o ponteiro vai para a linha seguinte —
   com :hover encavalitavam-se dois preenchimentos durante a transição. */
function realce(cx) {
  cx.addEventListener('pointerover', (e) => {
    const l = e.target.closest('.prova');
    cx.querySelectorAll('.prova.tocada').forEach((o) => { if (o !== l) o.classList.remove('tocada'); });
    if (l) l.classList.add('tocada');
  });
  cx.addEventListener('pointerleave', () => {
    cx.querySelectorAll('.prova.tocada').forEach((o) => o.classList.remove('tocada'));
  });
}

/* ── lista simples (página inicial) ───────────────────────── */

export async function ultimas(cx, lingua = 'pt', quantas = 5) {
  if (!cx) return;
  const { provas = [] } = await carregar();
  const lista = provas.slice(0, quantas);

  if (!lista.length) {
    cx.innerHTML = `<p class="provas__vazio">${lingua === 'en' ? 'No results yet.' : 'Ainda sem resultados.'}</p>`;
    return;
  }
  cx.className = 'provas';
  cx.innerHTML = lista.map((p) => linhaProva(p, lingua)).join('');
  realce(cx);
}

/* ── lista completa, por época, com filtros ───────────────── */

/* O título de cada época — «Campeã nacional Sub-18 e de Pares» — é a única
   frase que fica por baixo do ano. Vem do data/perfil.json (`percurso`), onde
   continua também o relato por extenso, que a página já não mostra. */
async function titulosDasEpocas() {
  try {
    const perfil = await (await fetch('/data/perfil.json', { cache: 'no-cache' })).json();
    return new Map((perfil.percurso || []).map((e) => [String(e.ano), e.t]));
  } catch (e) {
    console.warn('época:', e.message);
    return new Map();
  }
}

/* As três contagens que resumem a carreira, à cabeça da página. Saem das
   provas, e não de uma lista à parte: no dia em que ganhar outra vez, isto
   sabe. O que conta como título nacional está marcado prova a prova, no
   ficheiro — pelo nome não dava, porque o Drive Tour também se chama
   «Campeonato Nacional de Jovens» e ganhar uma etapa não é ser campeã. */
export async function contagens(cx, lingua = 'pt') {
  if (!cx) return;
  const { provas = [] } = await carregar();
  const fpg = await registoFederado();
  const en = lingua === 'en';

  const linhas = [
    /* Primeiro o volume, e só depois o que dele saiu: sem esta contagem, as
       outras cinco liam-se contra cinquenta e sete provas em nove anos. */
    { n: Math.max(fpg.total || 0, provas.length),
      r: en ? 'Tournaments played' : 'Provas disputadas' },
    { n: provas.filter((p) => p.nacional === 'campea').length,
      r: en ? 'National titles' : 'Títulos nacionais' },
    { n: provas.filter((p) => p.nacional === 'vice').length,
      r: en ? 'National runner-up' : 'Vice-campeã nacional' },
    /* Duas contagens e não uma, porque são duas coisas — e com os nomes que o
     * tutor pediu, que são os que a casa usa.
     *
     * «Chamadas à Seleção Nacional» é quantas vezes foi convocada — inclui as
     * provas disputadas em Portugal, que também são convocatórias.
     * «Internacionalizações» é quantas vezes competiu fora do país, convocada
     * ou por iniciativa própria. Postas lado a lado dizem o que nenhuma diz
     * sozinha: com que frequência é chamada, e quanto do calendário dela é
     * feito na estrada. */
    { n: provas.filter((p) => p.selos?.includes('selecao')).length,
      r: en ? 'National team call-ups' : 'Chamadas à Seleção Nacional' },
    /* O hífen suave é o ponto de quebra: num cartão de meio ecrã de telemóvel
       a palavra não cabe inteira, e sem ele o browser partia-a onde calhava. */
    { n: provas.filter((p) => p.pais && p.pais !== 'PT').length,
      r: en ? 'International events' : 'Internacionali­zações' },
    { n: provas.filter(ganhou).length,
      r: en ? 'Wins' : 'Vitórias' },
  ].filter((l) => l.n);

  cx.className = 'conta';
  cx.innerHTML = linhas.map((l) => `
    <div class="conta__i">
      <span class="conta__n num">${l.n}</span>
      <span class="conta__r">${l.r}</span>
    </div>`).join('');
}

export async function porEpoca(cx, filtrosCx, lingua = 'pt') {
  if (!cx) return;
  const { provas = [] } = await carregar();
  const fpg = await registoFederado();
  if (!provas.length) {
    cx.innerHTML = `<p class="provas__vazio">${lingua === 'en' ? 'No results yet.' : 'Ainda sem resultados.'}</p>`;
    return;
  }
  const titulos = await titulosDasEpocas();
  const en = lingua === 'en';

  const FILTROS = [
    { chave: 'tudo', pt: 'Tudo', en: 'Everything', teste: () => true },
    { chave: 'titulo', pt: 'Vitórias', en: 'Wins', teste: ganhou },
    { chave: 'podio', pt: 'Pódios', en: 'Podiums', teste: noPodio },
    { chave: 'wagr', pt: 'Ranking mundial', en: 'World ranking', teste: (p) => p.selos?.includes('wagr') },
    { chave: 'selecao', pt: 'Seleção', en: 'National team', teste: (p) => p.selos?.includes('selecao') },
  ];

  let ativo = 'tudo';

  function pintarFiltros() {
    if (!filtrosCx) return;
    filtrosCx.className = 'filtros';
    filtrosCx.innerHTML = FILTROS.map((f) => {
      const n = provas.filter(f.teste).length;
      if (!n) return '';
      return `<button class="filtro${f.chave === ativo ? ' filtro--on' : ''}" type="button"
                data-f="${f.chave}" aria-pressed="${f.chave === ativo}">
                ${f[lingua] || f.pt}<span class="filtro__n">${n}</span></button>`;
    }).join('');
  }

  function pintar() {
    const teste = FILTROS.find((f) => f.chave === ativo)?.teste || (() => true);
    const visiveis = provas.filter(teste);

    // agrupa por ano, mantendo a ordem em que vêm do ficheiro (mais recente primeiro)
    const anos = [...new Set(visiveis.map((p) => p.ano))];

    cx.innerHTML = anos.map((ano) => {
      const doAno = visiveis.filter((p) => p.ano === ano);
      const vitorias = doAno.filter(ganhou).length;
      const podios = doAno.filter(noPodio).length;

      /* Sem filtro posto, o ano conta as provas todas do registo federado;
         com «Vitórias» ou «Seleção» escolhido, conta o que está à frente dos
         olhos — senão o número do ano deixava de bater certo com a lista. */
      const inteira = ativo === 'tudo';
      const todas = inteira ? Math.max(fpg.anos?.[ano] || 0, doAno.length) : doAno.length;

      const resumo = lingua === 'en'
        ? `${todas} event${todas === 1 ? '' : 's'}` +
          (podios ? ` · <b>${podios}</b> podium${podios === 1 ? '' : 's'}` : '') +
          (vitorias ? ` · <b>${vitorias}</b> win${vitorias === 1 ? '' : 's'}` : '')
        : `${todas} prova${todas === 1 ? '' : 's'}` +
          (podios ? ` · <b>${podios}</b> pódio${podios === 1 ? '' : 's'}` : '') +
          (vitorias ? ` · <b>${vitorias}</b> vitória${vitorias === 1 ? '' : 's'}` : '');

      const titulo = tx(titulos.get(String(ano)), lingua);

      /* «32 provas» no cabeçalho e catorze na lista era uma contradição a duas
         linhas de distância. A lista tem as provas com resultado apurado — e
         diz quantas são, de quantas. */
      const n = doAno.length;
      const apuradas = inteira && todas > n ? `
          <p class="epoca__n">${en
            ? `${n} of ${todas} events, ${n === 1 ? 'the one' : 'those'} with a confirmed result`
            : `${n} de ${todas} provas, ${n === 1 ? 'a que tem' : 'as que têm'} resultado apurado`}</p>` : '';

      /* Cada época abre e fecha, e só a primeira nasce aberta.
       *
       * Nove épocas seguidas eram doze ecrãs de telemóvel para uma página que
       * é para se percorrer, e o que se procura é quase sempre um ano em
       * concreto. Fechada, a época continua a dizer o que interessa: o ano, o
       * título dele, quantas provas, quantos pódios, quantas vitórias. Aberta,
       * mostra logo as provas — sem segundo toque.
       *
       * Com um filtro posto abrem todas: quem escolhe «Vitórias» quer vê-las,
       * e são poucas linhas por ano.
       *
       * `<details>` e não JavaScript: o conteúdo continua no HTML — quem indexa
       * lê-o na mesma —, funciona sem uma linha de script, e o browser trata do
       * teclado e do leitor de ecrã sem ninguém lhe pedir. */
      return `
        <details class="epoca" id="e${ano}"${ano === anos[0] || !inteira ? ' open' : ''}>
          <summary class="epoca__cab">
            <h2 class="epoca__ano num">${ano}</h2>
            ${titulo ? `<p class="epoca__t">${titulo}</p>` : ''}
            <p class="epoca__r">${resumo}</p>
          </summary>${apuradas}
          <div class="provas provas--c">${doAno.map((p) => linhaEpoca(p, lingua)).join('')}</div>
        </details>`;
    }).join('');

    cx.querySelectorAll('.provas').forEach(realce);
  }

  filtrosCx?.addEventListener('click', (e) => {
    const b = e.target.closest('.filtro');
    if (!b) return;
    ativo = b.dataset.f;
    pintarFiltros();
    pintar();
  });

  pintarFiltros();
  pintar();
}

/* ── palmarès: só o que foi ganho ─────────────────────────── */

export async function palmares(cx, lingua = 'pt') {
  if (!cx) return;
  const { provas = [] } = await carregar();
  const titulos = provas.filter(ganhou);
  if (!titulos.length) { cx.innerHTML = ''; return; }

  cx.className = 'palm';
  cx.innerHTML = titulos.map((p) => `
    <article class="tit">
      ${icone('taca', 'tit__b')}
      <span class="tit__ano num">${p.ano}</span>
      <h3 class="tit__t">${tx(p.torneio, lingua)}</h3>
      <p class="tit__s">${[p.campo, tx(p.local, lingua)].filter(Boolean).join(' · ')}</p>
    </article>`).join('');
}

/* ── a próxima prova, se houver ───────────────────────────── */
/* Só entra aqui prova anunciada por fonte identificada. Passada a data, sai
   sozinha da lista e o hero volta ao último resultado — sem ninguém ter de
   se lembrar de a apagar. */
export async function proxima(lingua = 'pt') {
  const { proximas = [] } = await carregar();
  const hoje = new Date().toISOString().slice(0, 10);
  const p = proximas
    .filter((x) => x.data && x.data >= hoje)
    .sort((a, b) => a.data.localeCompare(b.data))[0];
  if (!p) return null;
  return { prova: p, texto: `${dataCurta(p, lingua)} · ${tx(p.torneio, lingua)}` };
}

/* ── o resultado mais recente, para o hero ────────────────── */

export async function ultimo(lingua = 'pt') {
  const { provas = [] } = await carregar();
  const p = provas[0];
  if (!p) return null;
  const lugar = p.posTexto ? tx(p.posTexto, lingua)
    : p.pos != null ? `${p.posT ? 'T' : ''}${p.pos}${ordinal(p.pos, lingua)}`
    : (lingua === 'en' ? 'Played' : 'Disputado');
  return {
    prova: p,
    texto: `${dataCurta(p, lingua)} · ${lugar} · ${tx(p.torneio, lingua)}`,
  };
}

/* ── o que ainda não aconteceu ────────────────────────────── */
/* A primeira pergunta de quem abre uma página de resultados não é o que já
   houve — é o que vem aí. Só entram aqui provas anunciadas por fonte
   identificada, e cada uma sai sozinha da lista assim que a data passa. */
export async function proximas(cx, lingua = 'pt') {
  if (!cx) return;
  const { proximas: ps = [] } = await carregar();
  const hoje = new Date().toISOString().slice(0, 10);
  const lista = ps.filter((p) => p.data && p.data >= hoje)
    .sort((a, b) => a.data.localeCompare(b.data));
  /* Sem provas marcadas, a secção inteira sai da página — e não fica uma faixa
     em branco onde estava. É o mesmo critério do resto do sítio: o que não
     existe não aparece. */
  if (!lista.length) { cx.innerHTML = ''; cx.closest('section[data-se-vazio]')?.toggleAttribute('hidden', true); return; }
  cx.closest('section[data-se-vazio]')?.toggleAttribute('hidden', false);
  const en = lingua === 'en';

  cx.className = 'aseguir';
  cx.innerHTML = `
    <p class="rot rot--so">${en ? 'Coming up' : 'A seguir'}</p>
    <div class="aseguir__l">${lista.map((p) => {
      const onde = [p.campo, tx(p.local, lingua)].filter(Boolean).join(' · ');
      return `
      <article class="prox-p">
        <span class="prox-p__d num">${dataCurta(p, lingua)}</span>
        <div class="prox-p__q">
          <h3 class="prox-p__t">${tx(p.torneio, lingua)}</h3>
          ${onde ? `<p class="prox-p__l">${onde}</p>` : ''}
          ${p.nota ? `<p class="prox-p__x">${tx(p.nota, lingua)}</p>` : ''}
        </div>
        ${p.escalao ? `<span class="selo selo--selecao">${tx(p.escalao, lingua)}</span>` : ''}
        ${p.fonte?.url ? `<p class="prova__f"><a href="${p.fonte.url}" target="_blank" rel="noopener" data-mag>${
          en ? 'Source' : 'Fonte'}: ${p.fonte.nome}</a></p>` : ''}
      </article>`;
    }).join('')}</div>`;
}
