// Accord mets-vin « maison » : règles simples, sans IA ni connexion.
// Chaque règle indique les styles de vin qui vont bien avec un mot-clé du plat.
// Styles : rouge-leger, rouge-corse, blanc-sec, blanc-rond, rose, bulles (champagne sec), bulles-doux (demi-sec, doux), doux
const RULES = [
  { k: ['boeuf', 'bœuf', 'entrecote', 'cote de', 'steak', 'agneau', 'gigot', 'canard', 'magret', 'gibier', 'cerf', 'sanglier', 'civet', 'bourguignon', 'daube'], s: { 'rouge-corse': 3, 'rouge-leger': 1 } },
  { k: ['porc', 'veau', 'poulet', 'volaille', 'dinde', 'pintade', 'lapin', 'roti', 'rôti', 'grillade', 'barbecue', 'bbq', 'saucisse', 'charcuterie'], s: { 'rouge-leger': 3, 'rose': 1, 'blanc-rond': 1 } },
  { k: ['poisson', 'bar', 'dorade', 'sole', 'cabillaud', 'colin', 'saumon', 'truite', 'thon'], s: { 'blanc-sec': 3, 'blanc-rond': 2, 'rose': 1 } },
  { k: ['huitre', 'huître', 'fruits de mer', 'coquillage', 'moule', 'crevette', 'langoustine', 'crabe', 'homard', 'sushi', 'sashimi'], s: { 'blanc-sec': 3, 'bulles': 2 } },
  { k: ['creme', 'crème', 'beurre', 'blanquette', 'poulet a la creme', 'risotto', 'champignon'], s: { 'blanc-rond': 3, 'rouge-leger': 1 } },
  { k: ['raclette', 'fondue', 'tartiflette', 'gratin', 'fromage', 'comte', 'comté', 'reblochon', 'chevre', 'chèvre', 'plateau'], s: { 'blanc-sec': 2, 'blanc-rond': 2, 'rouge-leger': 2 } },
  { k: ['bleu', 'roquefort', 'foie gras'], s: { 'doux': 3, 'bulles-doux': 2, 'blanc-rond': 1 } },
  { k: ['pizza', 'pates', 'pâtes', 'lasagne', 'bolognaise', 'tomate', 'ratatouille'], s: { 'rouge-leger': 3, 'rose': 1 } },
  { k: ['curry', 'epice', 'épicé', 'asiatique', 'thai', 'thaï', 'tajine', 'couscous', 'chinois', 'vietnam'], s: { 'rose': 2, 'blanc-rond': 2, 'doux': 1 } },
  { k: ['salade', 'legume', 'légume', 'quiche', 'tarte', 'omelette', 'oeuf', 'œuf', 'entree', 'entrée', 'aperitif', 'apéritif', 'tapas'], s: { 'blanc-sec': 2, 'rose': 2, 'bulles': 2 } },
  { k: ['dessert', 'gateau', 'gâteau', 'tarte aux', 'fruit', 'glace', 'creme brulee', 'crème brûlée'], s: { 'doux': 3, 'bulles-doux': 3 } },
  { k: ['chocolat', 'fondant'], s: { 'doux': 2, 'rouge-corse': 1 } },
  { k: ['champagne', 'celebration', 'célébration', 'fete', 'fête', 'anniversaire', 'nouvel an', 'reveillon', 'réveillon'], s: { 'bulles': 3, 'bulles-doux': 1 } },
];
const TIPS = {
  'rouge-corse': 'Carafe-le 1 h avant, sers-le vers 16–18 °C.',
  'rouge-leger': 'Sers-le un peu frais, vers 14–16 °C.',
  'blanc-sec': 'Bien frais, vers 8–10 °C.',
  'blanc-rond': 'Pas trop froid, vers 10–12 °C, pour garder son gras.',
  'rose': 'Bien frais, vers 8–10 °C.',
  'bulles': 'Très frais, vers 6–8 °C.',
  'bulles-doux': 'Très frais, vers 6–8 °C, avec le dessert.',
  'doux': 'Frais, vers 8–10 °C, en petite quantité.',
};
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function styleOf(b) {
  if (b.color === 'blanc') return /chardonnay|viognier|bourgogne|meursault|pessac|boise|roussanne/.test(norm([b.grapes, b.appellation, b.name].join(' '))) ? 'blanc-rond' : 'blanc-sec';
  if (b.color === 'rose') return 'rose';
  if (b.color === 'champagne' || b.kind === 'champagne') return b.dosage === 'demi-sec' || b.dosage === 'doux' ? 'bulles-doux' : 'bulles';
  if (b.color === 'effervescent') return 'bulles';
  if (b.color === 'liquoreux') return 'doux';
  if (b.color === 'rouge') return /pinot|gamay|beaujolais|grenache|cinsault|loire|chinon|bourgueil|saumur/.test(norm([b.grapes, b.appellation, b.region].join(' '))) ? 'rouge-leger' : 'rouge-corse';
  return null;
}

// Retourne les 3 meilleures bouteilles pour un plat : accord + maturité.
export function suggest(dish, bottles, year = new Date().getFullYear()) {
  const text = norm(dish);
  const want = {};
  for (const r of RULES) if (r.k.some(w => text.includes(norm(w)))) for (const [s, n] of Object.entries(r.s)) want[s] = (want[s] || 0) + n;
  const known = Object.keys(want).length > 0;
  const seen = new Set();
  const scored = [];
  for (const b of bottles) {
    const key = [b.producer, b.name, b.vintage, b.color].join('|');
    if (seen.has(key)) continue; seen.add(key);
    const style = styleOf(b);
    let score = known ? (want[style] || 0) : 1;
    let why = known && want[style] ? `Un style « ${labelOf(style)} » s’accorde bien avec ce plat.` : '';
    if (b.drinkUntil && b.drinkUntil < year) { score += 1; why += ' Apogée dépassée : à boire sans attendre.'; }
    else if (b.drinkUntil && b.drinkUntil <= year + 1) { score += 1.5; why += ' À boire cette année.'; }
    else if (b.drinkFrom && b.drinkFrom <= year && (!b.drinkUntil || b.drinkUntil >= year)) score += 0.5;
    else if (b.drinkFrom && b.drinkFrom > year) score -= 2;
    if (score > 0) scored.push({ b, score, why: why.trim(), tip: TIPS[style] || '' });
  }
  return { known, picks: scored.sort((a, b) => b.score - a.score).slice(0, 3) };
}
const labelOf = s => ({ 'rouge-corse': 'rouge structuré', 'rouge-leger': 'rouge léger', 'blanc-sec': 'blanc vif', 'blanc-rond': 'blanc rond', rose: 'rosé', bulles: 'effervescent sec', 'bulles-doux': 'effervescent doux', doux: 'vin doux' }[s]);
export const IDEAS = ['Côte de bœuf', 'Poisson grillé', 'Raclette', 'Sushis', 'Plateau de fromages', 'Poulet rôti', 'Curry', 'Dessert au chocolat'];
