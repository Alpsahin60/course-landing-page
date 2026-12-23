// Kleiner Helfer zum Bauen von Elementen. Text landet immer als Textknoten
// im Dokument, nie als HTML.
export function el(name, eigenschaften = {}, ...kinder) {
  const knoten = document.createElement(name);
  for (const [schluessel, wert] of Object.entries(eigenschaften)) {
    if (wert === null || wert === undefined || wert === false) continue;
    if (schluessel === 'class') knoten.className = wert;
    else knoten.setAttribute(schluessel, wert === true ? '' : wert);
  }
  knoten.append(...kinder.filter((k) => k !== null && k !== undefined));
  return knoten;
}

export function kursadresse(slug) {
  return `Kursdetails.html?kurs=${encodeURIComponent(slug)}`;
}
