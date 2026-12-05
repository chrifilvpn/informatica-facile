// DRAGHI E SEGRETE: il master risponde più in fretta (05/12/2026).
// - a Gemini si chiede di pensare poco (thinkingLevel "low", "minimal" per i testi brevi); se il modello non accetta
//   il campo si riprova subito senza
// - il racconto arriva a pezzi (streaming): il tavolo lo vede crescere mentre l'IA lo scrive
const assert = require('assert');
const M = require('../../giochi3/draghi/master');
const G = require('../../giochi3/draghi');

// uno streaming SSE finto, a pezzi spezzati anche a metà riga
function flusso(pezzi) {
  const enc = new TextEncoder();
  const righe = pezzi.map((t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\r\n\r\n`).join('');
  const blocchi = []; for (let i = 0; i < righe.length; i += 37) blocchi.push(enc.encode(righe.slice(i, i + 37)));
  let k = 0;
  return { getReader: () => ({ read: async () => (k < blocchi.length ? { done: false, value: blocchi[k++] } : { done: true }) }) };
}

(async () => {
  // anteprima di un JSON a metà
  assert.strictEqual(M.anteprima('{"narrazione": "La porta si apre.\\n\\nUn'), 'La porta si apre.\n\nUn');
  assert.strictEqual(M.anteprima('```json\n{ "narrazione": "Dice \\"ciao\\" e'), 'Dice "ciao" e');
  assert.strictEqual(M.anteprima('{"narrazione": "a\\'), 'a', 'escape a metà tolto');
  assert.strictEqual(M.anteprima('{"prove": ['), '', 'niente racconto ancora');

  // streaming: indirizzo giusto, pensiero basso, pezzi che arrivano
  const chiesti = [];
  const visti = [];
  const json = JSON.stringify({ narrazione: 'Il drago apre un occhio. «Chi osa?»', scelte: ['Scappare'] });
  const f1 = async (url, o) => { chiesti.push({ url, corpo: JSON.parse(o.body) }); return { ok: true, status: 200, body: flusso([json.slice(0, 20), json.slice(20, 41), json.slice(41)]) }; };
  const r1 = await M.chiamaGemini({ chiave: 'k', sistema: 's', messaggi: [{ ruolo: 'giocatori', testo: 'x' }], fetch: f1, parziale: (t) => visti.push(M.anteprima(t)) });
  assert.ok(/:streamGenerateContent\?alt=sse$/.test(chiesti[0].url), 'streaming');
  assert.deepStrictEqual(chiesti[0].corpo.generationConfig.thinkingConfig, { thinkingLevel: 'low' });
  assert.strictEqual(r1.testo, json);
  assert.ok(visti.length === 3 && visti[0].length < visti[2].length && visti[2] === 'Il drago apre un occhio. «Chi osa?»', `anteprime: ${JSON.stringify(visti)}`);
  assert.strictEqual(M.leggiRisposta(r1.testo).scelte[0], 'Scappare');

  // senza streaming: generateContent, "minimal" se chiesto
  chiesti.length = 0;
  const f2 = async (url, o) => { chiesti.push({ url, corpo: JSON.parse(o.body) }); return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }) }; };
  assert.strictEqual((await M.chiamaGemini({ chiave: 'k', sistema: 's', messaggi: [], fetch: f2, json: false, pensiero: 'minimal' })).testo, 'ok');
  assert.ok(/:generateContent$/.test(chiesti[0].url));
  assert.strictEqual(chiesti[0].corpo.generationConfig.thinkingConfig.thinkingLevel, 'minimal');

  // un modello che non conosce thinkingLevel (400): si riprova subito senza, e non lo si manda più
  chiesti.length = 0;
  const f3 = async (url, o) => { const c = JSON.parse(o.body); chiesti.push(c); return c.generationConfig.thinkingConfig ? { ok: false, status: 400, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }) }; };
  const log = { warn: () => {} };
  assert.strictEqual((await M.chiamaGemini({ chiave: 'k', sistema: 's', messaggi: [], fetch: f3, modelli: ['vecchio'], log })).testo, 'ok');
  assert.strictEqual(chiesti.length, 2);
  await M.chiamaGemini({ chiave: 'k', sistema: 's', messaggi: [], fetch: f3, modelli: ['vecchio'], log });
  assert.strictEqual(chiesti.length, 3, 'la seconda volta niente tentativo a vuoto');

  // al tavolo: il racconto si vede mentre arriva, poi diventa il racconto vero
  let sblocca;
  const g = G.crea({ n: 2, bot: [null, 'medio'], opzioni: {} });
  g.chiave = 'finta';
  g.fetch = async () => ({ ok: true, status: 200, body: { getReader: () => {
    const enc = new TextEncoder();
    const riga = (t) => enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`);
    let k = 0;
    return { read: async () => { k++; if (k === 1) return { done: false, value: riga('{"narrazione": "Il villaggio brucia') }; if (k === 2) { await new Promise((ok) => { sblocca = ok; }); return { done: false, value: riga('. Correte!"}') }; } return { done: true }; } };
  } } });
  g.azione(0, { tipo: 'crea', casuale: true, scelte: {} });
  g.azione(0, { tipo: 'inizia' });
  for (let k = 0; k < 20 && !sblocca; k++) await new Promise((r) => setImmediate(r));
  assert.ok(g.attesaIA && sblocca, 'il master sta scrivendo');
  assert.strictEqual(g.controllaTempo(), true, 'il pezzo nuovo si manda al tavolo');
  assert.strictEqual(g.vista(0).anteprimaIA, 'Il villaggio brucia');
  assert.strictEqual(g.controllaTempo(), false, 'niente di nuovo: non si rimanda');
  sblocca();
  for (let k = 0; k < 20 && g.attesaIA; k++) await new Promise((r) => setImmediate(r));
  g.controllaTempo();
  assert.ok(!g.attesaIA && g.vista(0).anteprimaIA === '');
  assert.ok(g.racconto.some((v) => v.tipo === 'master' && v.testo === 'Il villaggio brucia. Correte!'));
  console.log('✓ Draghi e Segrete: master più veloce (pensiero basso e racconto a pezzi)');
})().catch((e) => { console.error(e); process.exit(1); });
