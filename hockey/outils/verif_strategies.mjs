// Vérifie les animations de hockey/strategies.js, image par image (toutes les 0,02 s) : la rondelle portée
// reste au bout du bâton de son porteur, aucune passe ni aucun tir ne traverse un autre joueur, aucun joueur
// n'en chevauche un autre. Usage : node hockey/outils/verif_strategies.mjs [id]   (rien affiché sous un titre = parfait)
const m = await import(new URL('../strategies.js', import.meta.url));
const { STRATEGIES, _outils } = m;
const seule = process.argv[2];
for (const s of STRATEGIES.filter(x => x.scene && (!seule || x.id === seule))) {
  const sc = s.scene, { position, positionRondelle, porteur } = _outils;
  const al = new Map();
  const note = (cle, t, v) => { const a = al.get(cle) || { de: t, a: t, min: v }; a.a = t; a.min = Math.min(a.min, v); al.set(cle, a); };
  const pos = (id, a, t, rx) => { let [x, y] = position(a.pts, t); if (a.camp[0] === 'g') x = Math.max(-3, Math.min(3, rx * 0.12)); return [x, y]; };
  for (let t = 0; t <= sc.duree + 1e-9; t += 0.02) {
    const [rx, ry] = positionRondelle(sc, t), p = porteur(sc, t);
    // pendant une passe : le passeur au départ et le receveur à l'arrivée ne comptent pas
    const R = sc.rondelle; let exclus = new Set();
    for (let i = 1; i < R.length; i++) if (t <= R[i][0]) { const a = R[i - 1], b = R[i];
      if (typeof a[1] === 'string' && t - a[0] < 0.15) exclus.add(a[1]);
      for (let k = i; k < R.length; k++) if (typeof R[k][1] === 'string') { if (R[k][0] - t < 0.2) exclus.add(R[k][1]); break; }
      break; }
    const P = Object.entries(sc.acteurs).map(([id, a]) => [id, a, ...pos(id, a, t, rx)]);
    for (const [id, a, x, y] of P) {
      const d = Math.hypot(x - rx, y - ry);
      if (id !== p && !exclus.has(id) && d < 4.0 && a.camp[0] !== 'g') note(`rondelle (porteur ${p || '—'}) touche ${id}`, t, d);
      for (const [id2, b, x2, y2] of P) if (id2 > id) { const e = Math.hypot(x - x2, y - y2); if (e < 6.4) note(`${id} et ${id2} se chevauchent`, t, e); }
    }
    if (p) { const q = P.find(z => z[0] === p), d = Math.hypot(q[2] - rx, q[3] - ry); if (d > 5) note(`rondelle loin de ${p}`, t, d); }
  }
  console.log(`== ${s.id}`); for (const [k, v] of al) console.log(`   ${v.de.toFixed(2)}–${v.a.toFixed(2)} s  ${k} (min ${v.min.toFixed(1)} pi)`);
}
