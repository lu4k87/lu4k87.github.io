// Zwei Reiter im Kapiteltext (Bedienen · Befehlsweg). Beide Fächer liegen übereinander, die Spalte behält ihre Höhe. Läuft auch ohne 3D-Bild.
/** Fach n des Kapitels zeigen */
export function fach(kap, n) {
  const R = [...kap.querySelectorAll('[role="tab"]')];
  R.forEach((b, i) => {
    b.setAttribute('aria-selected', String(i === n));
    b.tabIndex = i === n ? 0 : -1;
    document.getElementById(b.getAttribute('aria-controls')).hidden = i !== n;
  });
  return R[n];
}
for (const L of document.querySelectorAll('.reiter')) {
  const kap = L.closest('.kap'), R = [...L.children];
  L.addEventListener('click', (e) => {
    const i = R.indexOf(e.target.closest('[role="tab"]'));
    if (i >= 0) fach(kap, i);
  });
  L.addEventListener('keydown', (e) => {
    const i = R.indexOf(e.target), n = R.length;
    const z = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (i < 0 || z === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    fach(kap, (z + n) % n).focus();
  });
}
