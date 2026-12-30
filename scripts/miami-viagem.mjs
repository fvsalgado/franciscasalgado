/* A página da viagem (franciscasalgado.golf/miami/viagem): o guia que o Pedro
 * fez para a viagem a Miami, com o plano dia a dia, a lista de tarefas,
 * restaurantes, atividades, golfe e voos, hotel e carro.
 *
 * Nasce fora daqui, como página do Pedro, e lá a lista vive numa base de
 * dados que o sítio não tem. Este guião prepara-a para o sítio:
 *
 *   node scripts/miami-viagem.mjs <pagina.html> <lista.json> <saida.html>
 *
 * - as letras passam a vir de /fonts e não do Google, como no resto do sítio;
 * - fica fora dos motores de busca e não diz a ninguém de onde se veio;
 * - a lista vai dentro da página, tal como estava no dia em que se preparou,
 *   e o que cada um marcar, escrever ou apagar fica só no telemóvel dele.
 *
 * A saída é a página em claro e diz o hotel e os voos: NÃO entra no
 * repositório. Cifra-se e monta-se com scripts/miami.mjs (ver o README).
 */

import { readFileSync, writeFileSync } from 'node:fs';

const [, , pagina, lista, saida] = process.argv;
if (!pagina || !lista || !saida) {
  console.error('Uso: node scripts/miami-viagem.mjs <pagina.html> <lista.json> <saida.html>');
  process.exit(1);
}

/* Troca uma só vez e queixa-se se não encontrar: se a página de origem mudar
 * de feitio, mais vale parar aqui do que publicar uma página coxa. */
function trocar(html, de, para, nome) {
  const achou = typeof de === 'string' ? html.includes(de) : de.test(html);
  if (!achou) throw new Error(`Não encontrei na página: ${nome}`);
  return html.replace(de, para);
}

const LETRAS = `<style>
@font-face{font-family:'Outfit';font-style:normal;font-weight:100 900;font-display:swap;src:url('/fonts/outfit.woff2') format('woff2')}
</style>`;

/* Só os campos que a página usa. */
const CAMPOS = ['id', 's', 't', 'o', 'done', 'deleted', 'g', 'd', 'u'];
const itens = JSON.parse(readFileSync(lista, 'utf8')).map(i => {
  const o = {};
  for (const c of CAMPOS) if (i[c] !== undefined && i[c] !== null) o[c] = i[c];
  return o;
});
if (!itens.length || itens.some(i => !i.id || !i.s || typeof i.t !== 'string')) {
  throw new Error('A lista está vazia ou tem linhas sem id, secção ou texto.');
}

/* A lista no sítio: parte do que veio na página e junta-lhe o que este
 * telemóvel mudou. Responde ao mesmo que a página pedia à base de dados
 * (doc().update, doc().set, collection().onSnapshot), para o resto da página
 * ficar como estava. */
const LOJA = `<script type="application/json" id="lista">${JSON.stringify(itens).replace(/</g, '\\u003c')}</script>
<script>{
const BASE=JSON.parse(document.getElementById('lista').textContent),CHAVE='miami27-viagem-lista',ouvem=[];
let meu={};try{meu=JSON.parse(localStorage.getItem(CHAVE)||'{}')||{}}catch(e){}
const tudo=()=>{const ids=new Set(BASE.map(i=>i.id));return[...BASE.map(i=>({...i,...(meu[i.id]||{})})),...Object.keys(meu).filter(id=>!ids.has(id)&&meu[id].s&&meu[id].t).map(id=>({...meu[id],id}))]};
const avisar=()=>{const docs=tudo().map(i=>({id:i.id,data:()=>i}));for(const f of ouvem)f({docs})};
const guardar=async(id,v)=>{meu[id]={...(meu[id]||{}),...v};try{localStorage.setItem(CHAVE,JSON.stringify(meu))}catch(e){}avisar()};
const db={doc:c=>{const id=c.split('/')[1];return{update:v=>guardar(id,v),set:v=>guardar(id,v)}},collection:()=>({onSnapshot:f=>{ouvem.push(f);avisar()}})};
window.claude={use:async n=>n==='db'?db:null};
}</script>
`;

let html = readFileSync(pagina, 'utf8');
if ((html.match(/claude\.use\('db'\)/g) || []).length !== 1) {
  throw new Error("Contava com um só claude.use('db') na página.");
}

html = trocar(html, /<meta name="claude:search"[^>]*>\n?/, '', 'a descrição para a pesquisa');
html = trocar(html, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, LETRAS, 'as letras do Google');
html = trocar(html, '<meta charset="utf-8">',
  '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">\n<meta name="referrer" content="no-referrer">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
  'o charset');
/* A loja entra antes do guião da lista, que é o primeiro depois do aviso. */
html = trocar(html, /(<div id="toast"[^>]*>.*?<\/div>\n)(<script>)/s, (_, aviso, guiao) => aviso + LOJA + guiao, 'o sítio da lista');
/* O guião que repunha o que se estava a escrever só serve onde a página nasceu. */
html = trocar(html, /<script type="module">const h=self\.claude\?\.hot.*?<\/script>\n?/s, '', 'o guião de quem a fez');

if (/fonts\.googleapis|fonts\.gstatic|claude\?\.hot/.test(html)) throw new Error('Ficou alguma coisa de fora do sítio na página.');

writeFileSync(saida, html);
const feitas = itens.filter(i => i.done && !i.deleted).length;
console.log(`${saida}: ${html.length} caracteres, ${itens.length} linhas na lista (${feitas} feitas, ${itens.filter(i => i.deleted).length} apagadas). Em claro: não a juntes ao repositório.`);
