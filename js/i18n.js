/* A língua da página.
 *
 * Já foi um dicionário inteiro e um botão que trocava o texto ao vivo. Agora o
 * inglês tem endereço próprio — /en/ — e as páginas nascem escritas na língua
 * certa, por scripts/traduzir.mjs. Deste lado ficou só o que o browser precisa
 * de saber: em que língua está, e onde fica a mesma página na outra.
 *
 * A troca ficou a valer mais: uma página inglesa passou a ser uma página que
 * se pode indexar, marcar nos favoritos, partilhar e citar, em vez de um
 * estado de JavaScript que só existia naquele separador. E quem lê em
 * português deixou de carregar o inglês todo sem o usar.
 */

/** 'pt' ou 'en', lido do <html lang> que a própria página traz escrito. */
export function lingua() {
  return String(document.documentElement.lang || 'pt').toLowerCase().startsWith('en') ? 'en' : 'pt';
}

/* As páginas inglesas vivem em /en/ com o mesmo nome de ficheiro. A conversão
   é só pôr ou tirar esse pedaço do caminho — e a raiz é caso à parte, porque
   «/» e «/en» não têm nome de ficheiro para preservar.

   A raiz inglesa é «/en», sem barra: o `trailingSlash: false` do vercel.json
   faz «/en/» responder 308 para «/en», e é «/en» que o canonical declara.
   Mandar o botão de língua para a barra era um salto a mais e uma segunda
   forma do mesmo endereço à solta pelo sítio. */
export function outroCaminho(caminho = location.pathname) {
  const c = caminho.replace(/\/index\.html$/, '/');
  if (c === '/en' || c === '/en/') return '/';
  if (c.startsWith('/en/')) return c.slice(3);
  if (c === '/' || c === '') return '/en';
  return `/en${c}`;
}

/* Se quem chega lê português, segundo o browser.
 *
 * Serve para saber em que língua pedir o consentimento dos cookies. Um aviso de
 * privacidade que a pessoa não percebe não é consentimento informado — é um
 * botão que ela carrega para o muro desaparecer. */
export function lePortugues() {
  return (navigator.languages || [navigator.language || 'pt'])
    .some((l) => String(l).toLowerCase().startsWith('pt'));
}

/** Endereço da mesma página na outra língua, com âncora e parâmetros. */
export function outraLingua() {
  return outroCaminho() + location.search + location.hash;
}

/* Aqui viveu um reencaminhamento: quem chegasse a uma página portuguesa com o
   browser noutra língua era mandado para a inglesa. Saiu em dezembro de 2026.

   O endereço que se abre é o endereço que se pediu. Uma ligação partilhada
   para /imprensa.html tem de abrir /imprensa.html, e o Googlebot, que corre
   JavaScript com o browser em inglês, era tirado de todas as páginas
   portuguesas antes de as ler. Quem quer a outra língua tem o botão no
   cabeçalho, e o hreflang diz aos motores qual servir a quem. */
