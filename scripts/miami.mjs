/* A página de Miami (franciscasalgado.golf/miami): o guia da viagem ao Junior
 * Orange Bowl, oferecido pelo tio Fábio à Francisca e ao Pedro.
 *
 * O repositório é público e a página diz onde a Francisca dorme e a que horas
 * joga. Por isso o que fica aqui é só a página cifrada (AES-GCM, com a chave
 * tirada da palavra-passe por PBKDF2): sem a palavra-passe não se lê nada,
 * nem no GitHub nem no servidor. Quem a abre escreve a palavra-passe e o
 * telemóvel decifra-a ali mesmo.
 *
 * A palavra-passe nunca se escreve num ficheiro. Passa-se na linha de comandos:
 *
 *   MIAMI_PASSE=… node scripts/miami.mjs abrir /tmp/miami.html    decifra para editar
 *   MIAMI_PASSE=… node scripts/miami.mjs fechar /tmp/miami.html   cifra para miami/index.html
 *
 * A página em claro não entra no repositório: edita-se fora dele e fecha-se.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = join(RAIZ, 'miami', 'index.html');
const ITERACOES = 600000;
const { subtle } = globalThis.crypto;

const b64 = u => Buffer.from(u).toString('base64');
const deB64 = s => new Uint8Array(Buffer.from(s, 'base64'));

async function chave(passe, sal, usos) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(passe), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: ITERACOES, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, usos);
}

/* No sítio, as letras vêm de /fonts e não do Google, como no resto do sítio. */
function paraOSitio(html) {
  return html
    .replace(/<link rel="preconnect"[^>]*>\n?/g, '')
    .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\n?/, LETRAS)
    .replace(/<meta name="claude:search"[^>]*>\n?/, '')
    .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">\n<meta name="referrer" content="no-referrer">');
}

const LETRAS = `<style>
@font-face{font-family:'Fraunces';font-style:normal;font-weight:300 700;font-display:swap;src:url('/fonts/fraunces.woff2') format('woff2')}
@font-face{font-family:'Fraunces';font-style:italic;font-weight:300 600;font-display:swap;src:url('/fonts/fraunces-italic.woff2') format('woff2')}
@font-face{font-family:'Manrope';font-style:normal;font-weight:300 800;font-display:swap;src:url('/fonts/manrope.woff2') format('woff2')}
</style>
`;

async function fechar(origem, passe) {
  const claro = paraOSitio(readFileSync(origem, 'utf8'));
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await chave(passe, sal, ['encrypt']);
  const cifrado = await subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(claro));
  const pacote = { v: 1, it: ITERACOES, sal: b64(sal), iv: b64(iv), dados: b64(new Uint8Array(cifrado)) };
  mkdirSync(dirname(DESTINO), { recursive: true });
  writeFileSync(DESTINO, PORTA.replace('__PACOTE__', JSON.stringify(pacote)));
  console.log(`miami/index.html: ${claro.length} caracteres em claro, cifrados.`);
}

async function abrir(saida, passe) {
  const html = readFileSync(DESTINO, 'utf8');
  const p = JSON.parse(html.match(/<script id="pacote" type="application\/json">(.*?)<\/script>/s)[1]);
  const k = await chave(passe, deB64(p.sal), ['decrypt']);
  const claro = await subtle.decrypt({ name: 'AES-GCM', iv: deB64(p.iv) }, k, deB64(p.dados));
  writeFileSync(saida, new TextDecoder().decode(claro));
  console.log(`Decifrada para ${saida}. Não a juntes ao repositório.`);
}

/* A porta: o que se vê antes da palavra-passe. Não diz nada da viagem. */
const PORTA = `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#F6C38E">
<title>Miami</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${LETRAS}<style>
:root{color-scheme:light dark;--bg:light-dark(#F7F5EE,#091411);--ink:light-dark(#12281E,#E3EDE5);--fraca:light-dark(#56695D,#93AC9F);--verde:light-dark(#1B6B47,#4FC28B);--cartao:light-dark(#FFFFFF,#10211A);--linha:light-dark(#E2E0D3,#1E3A2E);--laranja:light-dark(#BC5A12,#F0954A)}
*{box-sizing:border-box;min-width:0}
html,body{height:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 'Manrope',system-ui,-apple-system,sans-serif;display:flex;flex-direction:column}
header{background:#F6C38E;color:#12281E}
header svg{display:block;width:100%;height:clamp(110px,26vw,190px)}
main{flex:1;display:grid;place-items:start center;padding:28px max(16px,env(safe-area-inset-left,0px)) 40px max(16px,env(safe-area-inset-right,0px))}
form{width:min(420px,100%);background:var(--cartao);border:1px solid var(--linha);border-radius:20px;padding:22px;display:flex;flex-direction:column;gap:12px}
h1{font:600 clamp(34px,9vw,46px)/1.05 'Fraunces',Georgia,serif;margin:0}
p{margin:0;color:var(--fraca)}
label{font-weight:700;font-size:15px;margin-top:6px}
input{font:inherit;font-size:16px;min-height:48px;border-radius:12px;border:1.5px solid var(--linha);background:var(--bg);color:var(--ink);padding:0 14px}
button{font:700 16px 'Manrope',system-ui,sans-serif;min-height:48px;border-radius:999px;border:0;background:var(--verde);color:var(--cartao);cursor:pointer}
button[disabled]{opacity:.6}
input:focus-visible,button:focus-visible{outline:3px solid var(--laranja);outline-offset:2px}
#msg{min-height:1.5em;color:var(--laranja);font-weight:600}
</style>
</head>
<body>
<header>
  <svg viewBox="0 0 800 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6C38E"/><stop offset="1" stop-color="#FBE6C9"/></linearGradient>
    <linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E9C6A"/><stop offset="1" stop-color="#1B6B47"/></linearGradient></defs>
    <rect width="800" height="230" fill="url(#c)"/>
    <circle cx="610" cy="118" r="40" fill="#E07A1F"/>
    <path d="M0 160 Q80 144 160 154 Q240 140 320 152 Q400 142 480 150 Q580 136 660 150 Q740 142 800 148 V190 H0Z" fill="#8DBF9C" opacity=".8"/>
    <path d="M0 176 Q200 158 420 172 Q620 184 800 166 V230 H0Z" fill="url(#r)"/>
    <ellipse cx="560" cy="204" rx="70" ry="11" fill="#6FD9A4"/>
    <rect x="572" y="166" width="2" height="40" fill="#F3F1E8"/><path d="M574 166 L598 172 L574 178Z" fill="#E07A1F"/>
  </svg>
</header>
<main>
  <form id="porta" autocomplete="on">
    <h1>Miami</h1>
    <p>Uma página só para quem tem a palavra-passe.</p>
    <label for="passe">Palavra-passe</label>
    <input type="password" id="passe" name="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required>
    <button type="submit" id="entrar">Entrar</button>
    <p id="msg" role="status" aria-live="polite"></p>
  </form>
</main>
<script id="pacote" type="application/json">__PACOTE__</script>
<script>
{
  const P = JSON.parse(document.getElementById('pacote').textContent);
  const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const msg = document.getElementById('msg'), bt = document.getElementById('entrar');
  async function abrir(passe) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passe), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(P.sal), iterations: P.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(P.iv) }, k, b(P.dados)));
  }
  function mostrar(html) { document.open(); document.write(html); document.close(); }
  async function tentar(passe, lembrada) {
    bt.disabled = true; msg.textContent = 'A abrir…';
    try {
      const html = await abrir(passe);
      try { localStorage.setItem('miami27-passe', passe); } catch {}
      mostrar(html);
    } catch {
      try { localStorage.removeItem('miami27-passe'); } catch {}
      bt.disabled = false;
      msg.textContent = lembrada ? '' : 'Não é essa. Tenta outra vez.';
    }
  }
  document.getElementById('porta').addEventListener('submit', e => { e.preventDefault(); tentar(document.getElementById('passe').value.trim(), false); });
  let guardada = null;
  try { guardada = localStorage.getItem('miami27-passe'); } catch {}
  if (guardada) tentar(guardada, true);
}
</script>
</body>
</html>
`;

const [, , ordem, caminho] = process.argv;
const passe = process.env.MIAMI_PASSE;
if (!passe || !caminho || !['abrir', 'fechar'].includes(ordem)) {
  console.error('Uso: MIAMI_PASSE=… node scripts/miami.mjs abrir|fechar <ficheiro.html>');
  process.exit(1);
}
await (ordem === 'fechar' ? fechar(caminho, passe) : abrir(caminho, passe));
