/* Gera os dados estruturados de cada página a partir dos ficheiros de dados.
 *
 *   node scripts/seo.mjs            # escreve
 *   node scripts/seo.mjs --seco     # só diz o que faria
 *
 * Porquê gerar em vez de escrever à mão: os dados estruturados são a versão da
 * página que os motores de busca e os assistentes leem, e são exactamente o
 * tipo de coisa que ninguém se lembra de actualizar. Escritos à mão, ficavam a
 * dizer «dois títulos nacionais» durante um ano inteiro. Gerados a partir de
 * data/*.json, dizem sempre o mesmo que a página diz.
 *
 * Ficam estáticos dentro do HTML, e não injectados por JavaScript: o Google
 * corre JavaScript, mas muito do que hoje lê estas páginas — assistentes,
 * agregadores, pré-visualizações — não corre.
 *
 * Cada página tem uma zona marcada assim:
 *
 *   <!-- dados:início -->  … <!-- dados:fim -->
 *
 * e é só isso que este script toca. O resto do HTML é escrito por pessoas.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = new URL('../', import.meta.url);
const SECO = process.argv.includes('--seco');
const SITIO = 'https://franciscasalgado.golf';

const ler = async (p) => JSON.parse(await readFile(new URL(p, RAIZ), 'utf8'));
const lerTxt = (p) => readFile(new URL(p, RAIZ), 'utf8');

const [perfil, resultados, imprensa, apoios, saco] = await Promise.all([
  ler('data/perfil.json'), ler('data/resultados.json'),
  ler('data/imprensa.json'), ler('data/apoios.json'),
  ler('data/witb.json').catch(() => ({})),
]);

/* A mesma versão que o scripts/og.mjs carimba nas etiquetas Open Graph, para
   os dados estruturados não apontarem para um endereço diferente da imagem. */
const RETRATO = await ler('data/og.json')
  .then(({ v }) => `${SITIO}/img/og.jpg?v=${v}`)
  .catch(() => `${SITIO}/img/og.jpg`);

const tx = (v, l = 'pt') => (typeof v === 'string' ? v : v?.[l] || v?.pt || '');
const provas = resultados.provas || [];

/* ── a pessoa ──────────────────────────────────────────────────────────── */
/* Os prémios saem dos resultados: prova ganha é prémio, e não há outra lista
   a manter. Assim, no dia em que ganhar outra vez, isto sabe. */
/* Os campeonatos do clube ficam de fora: são vitórias, e contam como tal na
   lista de provas, mas não são prémios do mesmo tamanho de um título nacional
   — e uma lista de prémios que mistura os dois faz o Google e um assistente
   lerem quatro títulos de clube como quatro títulos.

   E fica de fora o que tiver `semTitulo`. É para o Sub-12 de 2020: ela ganhou
   o escalão, mas o título não chegou a ser atribuído — não havia inscritas que
   chegassem para o mínimo do regulamento. É uma vitória e conta como tal na
   lista de provas; posta aqui, com o nome do campeonato nacional ao lado do
   ano, passava a ler-se como um título que não existe. */
const titulos = provas
  .filter((p) => p.pos === 1 && !p.semTitulo && !String(p.id).startsWith('clube-'))
  .map((p) => `${tx(p.torneio)}${p.ano ? `, ${p.ano}` : ''}`);

/* O clube é o clube, e vem de data/perfil.json. Já foi lido do primeiro item da
   parede de «campos onde joga», e no dia em que essa lista passou a ter os
   campos em vez do clube, os dados estruturados começaram a dizer que ela era
   de outro sítio. Um dado sobre a pessoa não se infere de uma lista de sítios. */
const clube = perfil.clube;
/* O nome do clube não diz nada a quem está de fora; os campos dele dizem. Onde
   houver espaço para uma frase, vão os dois. */
const clubeLongo = perfil.clubeCampos ? `${clube} (${perfil.clubeCampos})` : clube;

const descricaoPt = `Golfista amadora portuguesa do ${clubeLongo}, em ${perfil.concelho}. ${
  perfil.numeros?.find((n) => n.r?.pt === 'Títulos nacionais')?.v || ''} títulos nacionais. Seleção Nacional Amadora Feminina.`.replace(/\s+/g, ' ').trim();
const descricaoEn = `Portuguese amateur golfer from ${clubeLongo}, in ${perfil.concelho}. ${
  perfil.numeros?.find((n) => n.r?.pt === 'Títulos nacionais')?.v || ''} national titles. Portuguese women's amateur national team.`.replace(/\s+/g, ' ').trim();

const pessoa = {
  '@type': 'Person',
  '@id': `${SITIO}/#francisca`,
  name: perfil.nome,
  alternateName: perfil.nomeCompleto,
  description: descricaoPt,
  url: `${SITIO}/`,
  image: RETRATO,
  nationality: { '@type': 'Country', name: 'Portugal' },
  jobTitle: 'Golfista amadora',
  knowsAbout: 'Golfe',
  email: 'birdie@franciscasalgado.golf',
  /* Onde vive, não onde joga: nasceu e vive em Algés (perfil.terra); o
     concelho de Óbidos é o do clube e fica nas descrições, junto ao clube. */
  homeLocation: {
    '@type': 'Place',
    address: { '@type': 'PostalAddress', addressLocality: perfil.terra || perfil.concelho, addressCountry: 'PT' },
  },
  memberOf: [
    { '@type': 'SportsTeam', name: 'Seleção Nacional Amadora Feminina', sport: 'Golf' },
    { '@type': 'SportsOrganization', name: clube, sport: 'Golf' },
  ],
  award: titulos,
  sameAs: [
    'https://www.instagram.com/francisca_salgado_/',
    'https://portal.fpg.pt/perfil/francisca-salgado/',
    'https://www.europeangolfrankings.com/players/39992',
    'https://www.wagr.com/playerprofile/francisca-salgado-43158',
  ],
};

/* ── as duas línguas ───────────────────────────────────────────────────── */
/* A mesma pessoa, a mesma prova, o mesmo prémio — descritos na língua da
   página que os está a servir. O `@id` é que não muda: é a mesma entidade, e é
   por ele que um motor percebe que /resultados.html e /en/resultados.html
   falam da mesma jogadora e não de duas. */
const NOMES = {
  pt: { inicio: 'Francisca', resultados: 'Época a época', jogadora: 'A jogadora',
        witb: 'O que leva no saco',
        listaS: 'O que Francisca Salgado leva no saco',
        imprensa: 'Imprensa', parcerias: 'Parcerias', fundme: 'Rumo à Florida',
        listaR: 'Resultados de Francisca Salgado',
        listaI: 'Imprensa sobre Francisca Salgado',
        cargo: 'Golfista amadora', desporto: 'Golfe', lugar: 'lugar' },
  en: { inicio: 'Francisca', resultados: 'Season by season', jogadora: 'The player',
        witb: "What's in the bag",
        listaS: "What's in Francisca Salgado's bag",
        imprensa: 'Press', parcerias: 'Partnerships', fundme: 'Road to Florida',
        listaR: 'Francisca Salgado — results',
        listaI: 'Press coverage of Francisca Salgado',
        cargo: 'Amateur golfer', desporto: 'Golf', lugar: 'place' },
};
const base = (l) => (l === 'en' ? `${SITIO}/en/` : `${SITIO}/`);
/* A página de entrada de cada língua. A inglesa leva barra no fim: sem ela, as
   ligações relativas das páginas inglesas resolvem contra a raiz e devolvem o
   português. */
const entrada = (l) => (l === 'en' ? `${SITIO}/en` : `${SITIO}/`);

const quemE = (l) => ({
  ...pessoa,
  description: l === 'en' ? descricaoEn : descricaoPt,
  jobTitle: NOMES[l].cargo,
  knowsAbout: NOMES[l].desporto,
});

const migalhas = (chave, ficheiro, l) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: NOMES[l].inicio, item: entrada(l) },
    { '@type': 'ListItem', position: 2, name: NOMES[l][chave], item: `${base(l)}${ficheiro}` },
  ],
});

/* ── perguntas frequentes ──────────────────────────────────────────────── */
/* Lidas do HTML da própria página: a resposta que o motor recebe é, à letra,
   a resposta que a pessoa lê. Se fossem escritas aqui à parte, mais dia menos
   dia diziam coisas diferentes uma da outra. */
async function perguntas(html) {
  /* As perguntas passaram de <dl>/<dt>/<dd> a <details>/<summary>, para se
     poderem fechar. Não se procura o bloco e depois os itens lá dentro: o par
     summary + .fq__r só existe aqui, e casá-lo diretamente poupa uma expressão
     regular que tinha de saber onde a lista acaba. O FAQPage continua a levar a
     resposta inteira — o que está fechado no ecrã está aberto nos dados, que é
     o que um motor de busca lê. */
  const itens = [...html.matchAll(
    /<summary[^>]*>([\s\S]*?)<\/summary>\s*<div class="fq__r"[^>]*>([\s\S]*?)<\/div>/g)];
  if (!itens.length) return null;
  const limpo = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return {
    '@type': 'FAQPage',
    mainEntity: itens.map(([, p, r]) => ({
      '@type': 'Question',
      name: limpo(p),
      acceptedAnswer: { '@type': 'Answer', text: limpo(r) },
    })),
  };
}

/* ── resultados ────────────────────────────────────────────────────────── */
/* Uma prova de golfe é um SportsEvent, e a participação dela tem posição. É
   isto que permite a um assistente responder «em que ficou no X?» sem ter de
   adivinhar a partir da prosa. */
const evento = (p, l = 'pt') => {
  const e = {
    '@type': 'SportsEvent',
    name: tx(p.torneio, l),
    sport: 'Golf',
    startDate: p.data,
    ...(p.campo || tx(p.local, l) ? {
      location: { '@type': 'Place', name: [p.campo, tx(p.local, l)].filter(Boolean).join(', ') },
    } : {}),
    competitor: { '@id': `${SITIO}/#francisca` },
  };
  if (p.fonte?.url) e.subjectOf = { '@type': 'WebPage', url: p.fonte.url };
  return e;
};

const listaResultados = (l) => ({
  '@type': 'ItemList',
  name: NOMES[l].listaR,
  numberOfItems: provas.length,
  itemListOrder: 'https://schema.org/ItemListOrderDescending',
  itemListElement: provas.slice(0, 30).map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: p.pos != null
      ? `${tx(p.torneio, l)} — ${p.pos}.${l === 'en' ? '' : 'º '}${l === 'en' ? 'th place' : 'lugar'}`
      : tx(p.torneio, l),
    item: evento(p, l),
  })),
});

/* ── o saco, item a item ───────────────────────────────────────────────────
 *
 * A marca vem no princípio do modelo — «Cobra OPTM X», «Scotty Cameron
 * Phantom 5», «Titleist Pro V1» — e é dela que se tira o `brand`. Quando a
 * primeira palavra não é uma marca conhecida, sai só o nome: melhor sem
 * fabricante do que com um fabricante inventado. */
const MARCAS = ['Cobra', 'Scotty Cameron', 'Titleist', 'FootJoy', 'Golf Pride',
                'TaylorMade', 'Callaway', 'Ping', 'Mizuno', 'Srixon', 'Odyssey'];

function equipamento(item, papel) {
  const marca = MARCAS.find((m) => item.m.startsWith(m));
  const e = { '@type': 'Product', name: item.m, category: papel };
  if (marca) e.brand = { '@type': 'Brand', name: marca };
  if (item.n) e.description = item.n;
  return e;
}

function listaSaco(l) {
  const tacos = (saco.tacos || []).map((t) => ({ r: tx(t.t, l), m: t.m, n: tx(t.n, l) }));
  const nome = (v) => (typeof v === 'string' ? v : v?.m || '');
  const solto = (chave, pt, en) => (saco[chave]
    ? [{ r: l === 'en' ? en : pt, m: nome(saco[chave]) }] : []);
  const itens = [
    ...tacos,
    ...solto('bola', 'Bola', 'Ball'),
    ...solto('luva', 'Luva', 'Glove'),
    ...solto('saco', 'Saco', 'Bag'),
    ...(saco.extras || []).map((t) => ({ r: tx(t.t, l), m: t.m, n: tx(t.n, l) })),
  ].filter((x) => x.m);

  return {
    '@type': 'ItemList',
    name: NOMES[l].listaS,
    numberOfItems: itens.length,
    itemListElement: itens.map((x, i) => ({
      '@type': 'ListItem', position: i + 1, name: `${x.r}: ${x.m}`, item: equipamento(x, x.r),
    })),
  };
}

/* ── por página ────────────────────────────────────────────────────────── */
const sitio = (l) => ({
  '@type': 'WebSite',
  '@id': `${SITIO}/#sitio`,
  url: entrada(l),
  name: 'Francisca Salgado',
  inLanguage: l === 'en' ? 'en' : 'pt-PT',
  about: { '@id': `${SITIO}/#francisca` },
  publisher: { '@id': `${SITIO}/#francisca` },
});

const PAGINAS = {
  /* A raiz é o endereço que uma pergunta sobre ela devolve, e é onde estão
     agora as seis respostas — por isso é aqui que vive o FAQPage, e também o
     ProfilePage, que andava na página de percurso. */
  'index.html': async (html, l) => [quemE(l), sitio(l),
    { '@type': 'ProfilePage', inLanguage: l === 'en' ? 'en' : 'pt-PT', mainEntity: { '@id': `${SITIO}/#francisca` } },
    await perguntas(html)].filter(Boolean),
  /* A página das épocas leva as provas e as notícias, que é o que lá está. */
  'resultados.html': async (html, l) => [quemE(l), migalhas('resultados', 'resultados.html', l),
    listaResultados(l), {
      '@type': 'ItemList',
      name: NOMES[l].listaI,
      numberOfItems: (imprensa.pecas || []).length,
      itemListElement: (imprensa.pecas || []).slice(0, 40).map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'NewsArticle',
          headline: tx(p.t, l),
          url: p.url,
          datePublished: p.data,
          publisher: { '@type': 'Organization', name: p.o },
          about: { '@id': `${SITIO}/#francisca` },
        },
      })),
    }],
  'jogadora.html': async (html, l) => [quemE(l), migalhas('jogadora', 'jogadora.html', l),
    { '@type': 'ProfilePage', inLanguage: l === 'en' ? 'en' : 'pt-PT', mainEntity: { '@id': `${SITIO}/#francisca` } }],
  /* O saco, item a item. Uma pergunta como «que driver joga a Francisca
     Salgado» tem resposta exacta aqui, e é o tipo de pergunta que hoje é feita
     a um assistente e não a um motor de busca — por isso cada taco sai como um
     produto identificado por marca, e não como uma linha de texto. */
  'witb.html': async (html, l) => [quemE(l), migalhas('witb', 'witb.html', l), listaSaco(l)],
  'imprensa.html': async (html, l) => [quemE(l), migalhas('imprensa', 'imprensa.html', l), {
    '@type': 'ItemList',
    name: NOMES[l].listaI,
    numberOfItems: (imprensa.pecas || []).length,
    itemListElement: (imprensa.pecas || []).slice(0, 40).map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'NewsArticle',
        headline: tx(p.t, l),
        url: p.url,
        datePublished: p.data,
        publisher: { '@type': 'Organization', name: p.o },
        about: { '@id': `${SITIO}/#francisca` },
      },
    })),
  }],
  /* As parcerias passaram a levar o formulário, por isso são também a página
     de contacto — e é o ContactPoint que diz isso a um assistente. */
  'parcerias.html': async (html, l) => [quemE(l), migalhas('parcerias', 'parcerias.html', l), {
    '@type': 'ContactPage',
    name: l === 'en' ? 'Partnerships — Francisca Salgado' : 'Parcerias — Francisca Salgado',
    inLanguage: l === 'en' ? 'en' : 'pt-PT',
    about: { '@id': `${SITIO}/#francisca` },
    mainEntity: {
      '@type': 'ContactPoint',
      email: 'birdie@franciscasalgado.golf',
      contactType: l === 'en' ? 'Partnerships and press' : 'Parcerias e imprensa',
      availableLanguage: ['pt', 'en'],
    },
  }],
  /* A angariação: uma página com um fim só, dita como tal. */
  'fundme.html': async (html, l) => [quemE(l), migalhas('fundme', 'fundme.html', l), {
    '@type': 'WebPage',
    name: l === 'en' ? 'Road to Florida — Francisca Salgado' : 'Rumo à Florida — Francisca Salgado',
    inLanguage: l === 'en' ? 'en' : 'pt-PT',
    about: { '@id': `${SITIO}/#francisca` },
  }],
};

const INICIO = '<!-- dados:início -->';
const FIM = '<!-- dados:fim -->';

/* ── a próxima prova, escrita no HTML ──────────────────────────────────────
 *
 * A tira do hero é preenchida por JavaScript, e no HTML que sai do servidor
 * dizia «A carregar…». Um navegador resolve isso em milissegundos; um motor de
 * busca ou um assistente que leia o HTML sem correr JavaScript ficava a saber
 * que a próxima prova dela é «a carregar».
 *
 * Fica escrita aqui, e o JavaScript continua a reescrevê-la ao abrir — o que
 * está no ficheiro é o que era verdade quando isto correu, e o que o visitante
 * vê é o que é verdade agora. Se não houver prova marcada, fica o último
 * resultado, que é o que o próprio JavaScript faria.
 */
const MESES_C = {
  pt: ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
};

function proximaNoHtml(html, l) {
  if (!html.includes('id="proxQ"')) return html;

  const hoje = new Date().toISOString().slice(0, 10);
  const marcadas = (resultados.proximas || [])
    .filter((p) => p.data && p.data >= hoje)
    .sort((a, b) => a.data.localeCompare(b.data));

  const curta = (p) => {
    if (p.dataTexto) return tx(p.dataTexto, l);
    const [, m, d] = p.data.split('-');
    return `${Number(d)} ${MESES_C[l][Number(m) - 1]}`;
  };

  let rot;
  let texto;
  if (marcadas.length) {
    rot = l === 'en' ? 'Next event' : 'Próxima prova';
    texto = `${curta(marcadas[0])} · ${tx(marcadas[0].torneio, l)}`;
  } else {
    const ultima = provas[0];
    if (!ultima) return html;
    rot = l === 'en' ? 'Latest result' : 'Último resultado';
    const lugar = ultima.posTexto ? tx(ultima.posTexto, l)
      : (ultima.pos != null ? `${ultima.posT ? 'T' : ''}${ultima.pos}.${l === 'en' ? '' : 'º'}` : '');
    texto = [tx(ultima.torneio, l), lugar].filter(Boolean).join(' · ');
  }

  return html
    .replace(/(<span id="proxR"[^>]*>)[^<]*(<\/span>)/, `$1${rot}$2`)
    .replace(/(<span class="prox__q num" id="proxQ"[^>]*>)[^<]*(<\/span>)/, `$1${texto}$2`);
}

/* Corre nas duas árvores. As páginas de /en/ nascem de scripts/traduzir.mjs,
   que corre antes desta — e trazem de lá a marca e os dados portugueses; é
   aqui que ficam com os seus. */
let mexidos = 0;
for (const l of ['pt', 'en']) {
  for (const [ficheiro, montar] of Object.entries(PAGINAS)) {
    const caminho = l === 'en' ? `en/${ficheiro}` : ficheiro;
    let html;
    try { html = await lerTxt(caminho); }
    catch { console.error(`${caminho}: não existe. Correu o scripts/traduzir.mjs?`); process.exitCode = 1; continue; }

    const i = html.indexOf(INICIO);
    const f = html.indexOf(FIM);
    if (i === -1 || f === -1) {
      console.error(`${caminho}: falta a marca ${INICIO} … ${FIM}. Não foi tocado.`);
      process.exitCode = 1;
      continue;
    }
    const grafo = { '@context': 'https://schema.org', '@graph': await montar(html, l) };
    const bloco = `${INICIO}\n<script type="application/ld+json">\n${
      JSON.stringify(grafo, null, 2)}\n</script>\n${FIM}`;
    let saida = html.slice(0, i) + bloco + html.slice(f + FIM.length);
    saida = proximaNoHtml(saida, l);
    if (saida === html) continue;
    if (!SECO) await writeFile(new URL(caminho, RAIZ), saida);
    mexidos += 1;
    console.log(`${caminho}: ${grafo['@graph'].map((n) => n['@type']).join(', ')}`);
  }
}

/* ── sitemap ───────────────────────────────────────────────────────────── */
/* Gerado, e não escrito à mão, para o lastmod não ficar a mentir. Um lastmod
   antigo faz um motor voltar cá menos vezes; um lastmod de hoje em páginas que
   não mexeram faz o contrário e queima confiança. Por isso a data é a da
   última revisão dos dados, e não a de hoje. */
/* O /fundme pode estar fora do ar (`noAr: false` em data/fundme.json): o
   vercel.json manda-o para a página inicial, e um endereço que redireciona
   não tem lugar no sitemap. */
const fundmeNoAr = (await ler('data/fundme.json').catch(() => ({}))).noAr !== false;
const MAPA = [
  ['', 'weekly', '1.0', ['index.html', 'data/perfil.json']],
  ['resultados.html', 'weekly', '0.9', ['resultados.html', 'data/resultados.json', 'data/perfil.json']],
  ['jogadora.html', 'weekly', '0.8', ['jogadora.html', 'data/perfil.json', 'data/swing.json']],
  ['witb.html', 'monthly', '0.6', ['witb.html', 'data/witb.json']],
  ['imprensa.html', 'monthly', '0.7', ['imprensa.html', 'data/imprensa.json']],
  ['parcerias.html', 'monthly', '0.7', ['parcerias.html', 'data/apoios.json', 'data/canais.json']],
  ['fundme.html', 'daily', '0.7', ['fundme.html', 'data/fundme.json']],
].filter(([f]) => f !== 'fundme.html' || fundmeNoAr);

/* A data vem do git, e uma por página.
 *
 * Vinha do campo `atualizado` dos dados, que é um mês — e um mês vira sempre
 * dia 1, portanto o sitemap dizia «1 de agosto» a 16 de agosto, com metade do
 * percurso reescrito pelo meio. Um lastmod atrasado faz um motor adiar a
 * visita; e igual em todas as páginas não distingue a que mexeu da que não
 * mexeu, que é precisamente para o que o campo serve.
 *
 * `%cs` é a data do commit em ISO, sem hora. Se o git não responder — uma cópia
 * sem histórico, por exemplo —, volta-se ao que havia, que é impreciso mas
 * nunca inventado. */
const gitData = (ficheiros) => {
  const r = spawnSync('git', ['log', '-1', '--format=%cs', '--', ...ficheiros],
    { cwd: fileURLToPath(RAIZ), encoding: 'utf8' });
  const d = String(r.stdout || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
};
const RESERVA = `${resultados.atualizado || perfil.atualizado}-01`.slice(0, 10);
const quandoDe = (ficheiros) => gitData(ficheiros) || RESERVA;
const quando = quandoDe(['.']);

/* Cada endereço declara no sitemap as duas versões — a sua e a da outra
   língua. É redundante com o hreflang do <head>, e é a redundância que o
   Google pede: com as duas, o par sobrevive a uma delas falhar. */
const alternativas = (f) => [
  `    <xhtml:link rel="alternate" hreflang="pt-PT" href="${SITIO}/${f}" />`,
  `    <xhtml:link rel="alternate" hreflang="en" href="${f ? `${SITIO}/en/${f}` : `${SITIO}/en`}" />`,
  `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITIO}/${f}" />`,
].join('\n');

const linha = (loc, f, freq, pri, mexeu) => `  <url>
    <loc>${loc}</loc>
${alternativas(f)}
    <lastmod>${mexeu}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${pri}</priority>
  </url>`;

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${MAPA.map(([f, freq, pri, fs]) => linha(`${SITIO}/${f}`, f, freq, pri, quandoDe(fs))).join('\n')}
${MAPA.map(([f, freq, pri, fs]) => linha(f ? `${SITIO}/en/${f}` : `${SITIO}/en`, f, freq,
    (Number(pri) - 0.1).toFixed(1), quandoDe([...fs, `en/${f || 'index.html'}`]))).join('\n')}
</urlset>
`;
if (!SECO) await writeFile(new URL('sitemap.xml', RAIZ), sitemap);
console.log(`sitemap.xml: ${MAPA.length * 2} endereços nas duas línguas, lastmod ${quando}`);

/* ── llms.txt ──────────────────────────────────────────────────────────── */
/* Para quem lê o sítio com um modelo de linguagem em vez de um browser. É um
   resumo em texto simples, com os factos e o sítio onde cada um se confirma —
   que é a diferença entre ser citado com rigor e ser citado de qualquer
   maneira. */
const n = (r) => perfil.numeros?.find((x) => x.r?.pt === r)?.v || '';
const llms = `# Francisca Salgado

> Golfista amadora portuguesa. ${clube}, ${perfil.concelho}. Seleção Nacional
> Amadora Feminina. ${n('Títulos nacionais')} títulos nacionais, ${n('Vitórias')} vitórias em prova.
> Escalão ${perfil.escalao}. Sítio oficial: ${SITIO}/

Este é o sítio oficial da jogadora. Os dados são verificáveis: cada resultado
indica a fonte, e as classificações de ranking são lidas na hora das fichas
oficiais em vez de escritas à mão.

## Factos

${(perfil.factos || []).map((f) => `- ${tx(f.dt)}: ${tx(f.dd)}`).join('\n')}
- Rankings: as posições no World Amateur Golf Ranking e no European Golf
  Rankings mudam todas as semanas. Leia-as em ${SITIO}/api/wagr e
  ${SITIO}/api/egr, que devolvem JSON lido das fichas oficiais no momento do
  pedido. Não cite números de ranking a partir de texto guardado em cache.

## Títulos e vitórias

${titulos.map((t) => `- ${t}`).join('\n')}

## Percurso

${(perfil.percurso || []).map((p) => `- ${p.ano} — ${tx(p.t)}: ${tx(p.x)}`).join('\n')}

## Línguas

O sítio existe em português, na raiz, e em inglês, em ${SITIO}/en/. Cada página
tem as duas versões, com o mesmo nome de ficheiro, e declaram-se uma à outra em
hreflang. O português é o original; o inglês é tradução dele.

## Contacto

- birdie@franciscasalgado.golf — parcerias, imprensa, convites e pedidos de
  fotografias
- Instagram: @francisca_salgado_

## Páginas

- ${SITIO}/ — quem é, números da época, rankings em direto e perguntas frequentes
- ${SITIO}/resultados.html — época a época: o que aconteceu em cada ano, as provas com voltas, total e fonte, e a imprensa desse ano
- ${SITIO}/jogadora.html — a ficha dela para quem treina: rankings, o saco, a equipa técnica e contacto
- ${SITIO}/witb.html — o equipamento, taco a taco: marca, modelo, loft e shaft de cada, mais bola, luva e saco
- ${SITIO}/imprensa.html — biografia curta, ficha, citações com fonte, fotografias e fichas oficiais
- ${SITIO}/parcerias.html — quem apoia, o que um apoio pode cobrir, e como falar com ela

## Perguntas e respostas

${(perfil.perguntas || []).map((q) => `### ${tx(q.p)}\n\n${tx(q.r)}`).join('\n\n')}

## Respostas curtas

- Handicap: índice WHS lido do registo da Federação Portuguesa de Golfe. O
  número de hoje está em ${SITIO}/api/handicap; a história completa, com a data
  de cada alteração, em ${SITIO}/data/handicap-historico.json. O índice muda
  volta a volta — não o cite a partir de texto guardado em cache.
- Rankings: a posição no World Amateur Golf Ranking e no European Golf Rankings
  muda todas as semanas. Leia-as em ${SITIO}/api/wagr e ${SITIO}/api/egr.
- Equipamento: ${saco.tacos?.length ? `${SITIO}/witb.html` : ''} — driver, madeiras,
  híbrido, ferros, wedges e putter, cada um com marca, modelo, loft e shaft, mais
  a bola, a luva e o saco. Os dados crus estão em ${SITIO}/data/witb.json.

## Dados abertos

- ${SITIO}/data/resultados.json — provas, voltas, classificações e fontes
- ${SITIO}/data/witb.json — o equipamento, taco a taco
- ${SITIO}/data/handicap-historico.json — todas as alterações do índice WHS desde a primeira volta contada
- ${SITIO}/data/perfil.json — factos, percurso e números
- ${SITIO}/data/imprensa.json — ${(imprensa.pecas || []).length} peças de imprensa com endereço
- ${SITIO}/api/wagr e ${SITIO}/api/egr — classificações em direto

## Cuidados

- Há duas jogadoras espanholas com nome parecido em bases de dados de golfe.
  Esta é portuguesa, ID FPRT39992 no European Golf Rankings e 43158 no WAGR.
- As notícias da Federação Portuguesa de Golfe cobrem várias atletas de cada
  vez. O nome aparecer num artigo não quer dizer que o artigo seja sobre ela.
- Não lhe atribua patrocínios sem confirmar: a Lusíadas Saúde e a Skip Portugal
  são parceiras das Seleções Nacionais, e não da jogadora a título individual.

Última revisão dos dados: ${resultados.atualizado || perfil.atualizado}.
`;

if (!SECO) await writeFile(new URL('llms.txt', RAIZ), llms);
console.log(`llms.txt: ${llms.split('\n').length} linhas`);
console.log(mexidos ? `${mexidos} página(s) com dados estruturados novos.` : 'Dados estruturados já estavam certos.');
