// Referenzen blättern und Kontaktformular (öffnet nur eine fertige E-Mail, nichts wird gesendet oder gespeichert)
(() => {
  const $ = q => document.querySelector(q), rail = $('#rail'), [vor, nach] = document.querySelectorAll('.pfeile button');
  const stand = () => { vor.disabled = rail.scrollLeft < 8; nach.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8; };
  for (const b of [vor, nach]) b.addEventListener('click', () => rail.scrollBy({ left: b.dataset.d * rail.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  rail.addEventListener('scroll', stand, { passive: true }); addEventListener('resize', stand); stand();

  const form = $('#form'), ok = $('#f-ok');
  form.Flaeche.addEventListener('input', () => { $('#f-out').textContent = form.Flaeche.value + ' m²'; });
  const fehler = (feld, text, schlecht) => { text.hidden = !schlecht; schlecht ? feld.setAttribute('aria-invalid', 'true') : feld.removeAttribute('aria-invalid'); return schlecht; };
  form.Name.addEventListener('input', () => fehler(form.Name, $('#e-name'), false)); ok.addEventListener('change', () => fehler(ok, $('#e-ok'), false));
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const a = fehler(form.Name, $('#e-name'), !form.Name.value.trim()), b = fehler(ok, $('#e-ok'), !ok.checked);
    if (a || b) return (a ? form.Name : ok).focus();
    const text = ['Anliegen: ' + form.Anliegen.value, 'Objekt: ' + form.Objekt.value + ', ca. ' + form.Flaeche.value + ' m²', 'Name: ' + form.Name.value.trim(), 'Telefon: ' + form.Telefon.value.trim(), '', form.Nachricht.value.trim()].join('\n');
    location.href = 'mailto:info@bohlien-immo.de?subject=' + encodeURIComponent('Anfrage über die Webseite: ' + form.Objekt.value + ', ' + form.Anliegen.value) + '&body=' + encodeURIComponent(text);
  });
})();
