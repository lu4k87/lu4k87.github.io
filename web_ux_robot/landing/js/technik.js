// „Technik dahinter“: Für Laien steht neben einem Gerät nur das Nötigste. Die Taste zeigt in allen Kapiteln Fachnamen, Kennzahlen und Gerätedaten (steuerung.css)
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-technik-taste]')) return;
  document.documentElement.toggleAttribute('data-technik');
  dispatchEvent(new Event('resize')); // Textspalte und Bildfläche neu messen (app.js)
});
