// PRIVACY E NOMI DEI GIOCHI (10/12/2026): la pagina della privacy e i suoi link, l'avviso di fantasIA nelle chat, la
// conferma dei 14 anni alla prima visita, i caratteri serviti dal sito (niente Google Fonts), Draghi non più "per
// adulti", e nessun nome di gioco o parola di ricerca che richiami un marchio esistente.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const RADICE = path.join(__dirname, '..', '..');
const leggi = (f) => fs.readFileSync(path.join(RADICE, f), 'utf8');

// ---- pagina della privacy ----
{
  const p = leggi('public/privacy.html');
  for (const t of ['Christian Pala', 'palachristian72@gmail.com', 'almeno 14 anni', 'Google Gemini', 'Microsoft', 'Render', 'cancellare', 'Garante', 'Cancella i miei dati da questo browser', 'System Reference Document 5.1', 'Creative Commons Attribution 4.0', 'Open Font License']) assert.ok(p.includes(t), `la privacy parla di: ${t}`);
  assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(p), 'la privacy non usa Google Fonts');
  assert.ok(/<script src="\/js\/privacy\.js"><\/script>/.test(p), 'niente script in linea (la CSP non li permette)');
  const js = leggi('public/js/privacy.js');
  assert.ok(js.includes("localStorage.getItem('if:id')") && js.includes('localStorage.clear()'), 'codice del browser e cancellazione');
  assert.ok(/app\.get\('\/privacy'/.test(leggi('server.js')), 'la rotta /privacy');
}

// ---- link, avvisi e conferma nella pagina del sito ----
{
  const h = leggi('public/index.html');
  assert.ok(/<footer class="firma"[^>]*>[^<]*<a href="\/privacy"/.test(h), 'il piè di pagina ha il link alla privacy');
  assert.strictEqual((h.match(/class="avviso-ia">ℹ️ I messaggi a fantasIA vengono elaborati da Google Gemini\. <a href="\/privacy"/g) || []).length, 3, 'avviso nella chat della sala, del tavolo e in quella globale');
  assert.ok(/id="privacy-conferma"[^>]*hidden><input type="checkbox" id="privacy-ok"> Ho almeno 14 anni e ho letto la <a href="\/privacy"/.test(h), 'la conferma dei 14 anni');
  assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(h), 'niente Google Fonts');
  assert.ok(h.includes('href="/fonti/fonti.css"'), 'i caratteri del sito');
  const app = leggi('public/js/app.js');
  assert.ok(/const PRIVACY_VERSIONE = '\d{4}-\d{2}-\d{2}'/.test(app), 'versione della privacy');
  assert.ok(app.includes("Per entrare devi confermare di avere almeno 14 anni"), 'senza spunta non si entra');
  assert.ok(app.includes("mem.set('privacy', PRIVACY_VERSIONE)"), 'la conferma si ricorda');
  assert.ok(/if \(mem\.get\('nome'\)\) \{ impostaNome\(mem\.get\('nome'\)\); if \(!privacyConfermata\(\)\) chiediNome\(\); \}/.test(app), 'chi aveva già un nome conferma una volta');
}

// ---- caratteri sul sito e CSP ----
{
  const { CSP } = require('../../sicurezza');
  assert.ok(!/googleapis|gstatic/.test(CSP), 'la CSP non permette più Google Fonts');
  const css = leggi('public/fonti/fonti.css');
  const file = [...css.matchAll(/url\(\/fonti\/([\w.-]+\.woff2)\)/g)].map((m) => m[1]);
  assert.ok(file.length >= 14, 'tutti i caratteri');
  for (const f of new Set(file)) assert.ok(fs.statSync(path.join(RADICE, 'public', 'fonti', f)).size > 1000, `c'è ${f}`);
  for (const fam of ['Young Serif', 'Figtree', 'Fredoka', 'Rye', 'Cinzel', 'EB Garamond']) assert.ok(css.includes(`font-family: '${fam}'`), fam);
  assert.ok(leggi('public/fonti/LICENZE.txt').includes('SIL Open Font License'), 'licenza dei caratteri');
}

// ---- fantasIA in !comandi ----
assert.ok(/i messaggi a fantasIA vengono elaborati da Google Gemini/.test(leggi('server.js')), '!comandi dice di Gemini');

// ---- Draghi e Segrete: niente più "per adulti, nessun limite" ----
{
  const M = require('../../giochi3/draghi/master');
  const t = M.istruzioni({ ambientazione: 'classica', pazza: true, difficolta: 'normale', lunghezza: 'media', regoleBrevi: '' });
  assert.ok(!/per adulti|nessuna censura|nessun limite/i.test(t), 'il master non è più senza limiti');
  assert.ok(/almeno 14 anni/.test(t) && /niente contenuti sessuali/i.test(t), 'il master sa che i giocatori hanno almeno 14 anni');
}

// ---- nomi dei giochi e parole di ricerca senza marchi ----
{
  const { GIOCHI } = require('../../giochi');
  const MARCHI = /\b(the mind|flip ?7|wordle|block blast|tetris|human benchmark|allegro chirurgo|bumper balls|tigerball|dalgona|squid|forza ?4|forza quattro|codenames|nomi in codice|paroliere|boggle|picross|freecell|lupus|wavelength|stick ?war|alien|xenomorf\w*|facehugger|working joe|sevastopol|liar'?s|among us|pac-?man|crossy|frogger|putt party|minesweeper|unblock|risiko|monopoly|sokoban|kenken|quoridor|bomberman|slither|othello|mastermind|yahtzee|candy crush|zuma|fruit ninja|flow free|bobble|osu|pictionary|skribbl|gartic|werewolf|outlast|pathos|mount massive)\b/i;
  const MAIUSCOLI = /\b(UNO|Mario|Tron|Pong|SOMA|Memory|Wanted|Isolation)\b/; // parole che in minuscolo sono italiane o comuni
  const marchio = (t) => MARCHI.test(t) || MAIUSCOLI.test(String(t).replace(/\bUNO( SOLO| A UNO)\b/g, ''));
  for (const [id, g] of Object.entries(GIOCHI)) {
    const m = g.meta;
    assert.ok(!marchio(m.nome), `nome di ${id}: ${m.nome}`);
    assert.ok(!marchio(m.descrizione || ''), `descrizione di ${id}: ${m.descrizione}`);
    for (const a of m.alias || []) assert.ok(!marchio(a), `parola di ricerca di ${id}: ${a}`);
    for (const r of m.regole || []) assert.ok(!marchio(r), `regole di ${id}: ${String(r).slice(0, 80)}`);
    for (const o of m.opzioni || []) for (const e of o.etichette || []) assert.ok(!marchio(e), `opzione di ${id}: ${e}`);
  }
  // gli id restano quelli di prima (preferiti, link e statistiche salvati nei browser)
  for (const id of ['mind', 'flip7', 'uno', 'wordle', 'blockblast', 'tetris', 'benchmark', 'chirurgo', 'bumper', 'wanted', 'tigerball', 'dalgona', 'calamaro', 'forza4', 'forza3d', 'pong4', 'codenames', 'paroliere', 'memory', 'picross', 'freecell', 'lupus', 'wavelength', 'stickwar', 'isolation']) assert.ok(GIOCHI[id], `c'è ancora l'id ${id}`);
  assert.strictEqual(GIOCHI.uno.meta.nome, 'Ultima carta');
  assert.strictEqual(GIOCHI.isolation.meta.nome, 'Stazione Abisso 3D');
  assert.ok(leggi('public/js/app.js').includes("['squid', '🦑 Sfide estreme']"), 'la categoria');
}

console.log('✓ Privacy: pagina, link nel piè di pagina e nelle chat, avviso di fantasIA, conferma dei 14 anni, caratteri sul sito, Draghi per 14+, nomi dei giochi senza marchi');
