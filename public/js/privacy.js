// Pagina della privacy: mostra il codice casuale di questo browser (da indicare se si chiede la cancellazione dei dati)
// e cancella tutto quello che il sito ha salvato nel browser (nome, codice, preferenze, conferma dei 14 anni).
(() => {
  const $ = (s) => document.querySelector(s);
  let id = null;
  try { id = localStorage.getItem('if:id'); } catch { /* browser senza memoria locale */ }
  if (id) $('#codice-browser').textContent = id;
  $('#cancella').addEventListener('click', () => {
    let ok = true;
    try { localStorage.clear(); sessionStorage.clear(); } catch { ok = false; }
    $('#codice-browser').textContent = 'nessuno';
    $('#esito').textContent = ok
      ? 'Fatto: questo browser non ha più nessun dato del sito. Alla prossima visita ti chiederemo di nuovo nome e conferma.'
      : 'Non ci sono riuscito: cancella i dati del sito dalle impostazioni del browser.';
    $('#esito').hidden = false;
  });
})();
