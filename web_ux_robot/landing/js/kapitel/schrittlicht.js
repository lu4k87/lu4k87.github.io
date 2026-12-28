// Die drei Schritte unter dem Titel einer Szene: Der Schritt, der gerade läuft, ist gefüllt, erledigte Strecken sind durchgezogen
export const schritte = (k) => {
  if (!k.el) return () => {};
  const L = [...k.el.querySelectorAll('.spur > span')], I = [...k.el.querySelectorAll('.spur > i')];
  let alt = -1;
  return (n) => {
    if (n === alt) return;
    alt = n;
    L.forEach((e, j) => e.classList.toggle('jetzt', j === n));
    I.forEach((e, j) => e.classList.toggle('durch', n !== null && j < n));
  };
};
/** Schild über dem Arm: Höhe des obersten Gelenks (m), weich nachgeführt */
export const armHoehe = (A) => {
  let h = 0.45;
  return () => (h += (Math.max(...A.arm.M.map((m) => m.elements[14])) + 0.075 - h) * 0.12);
};
/** Karte einer Szene: breit über der Bühne, im schmalen Layout im Text unter der Überschrift. Je Bild aufrufen */
export const legeKarte = (A, k, el) => {
  const oben = k.el.querySelector('.griffe'), text = k.el.querySelector('.text header');
  let quer = null;
  const lege = () => {
    if (quer === A.regie.quer) return;
    quer = A.regie.quer;
    el.classList.toggle('imtext', !quer);
    if (quer) oben.append(el);
    else {
      el.style.transform = '';
      text.after(el);
    }
  };
  addEventListener('resize', () => setTimeout(lege, 60)); // auch wenn gerade ein anderes Kapitel läuft
  return lege;
};
