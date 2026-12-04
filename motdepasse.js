/* Changer son mot de passe (4 décembre 2026, demande de l'utilisateur : depuis le menu du compte, en haut à droite).
   Fenêtre commune à tout le site : window.ouvrirMotDePasse().
   - Barre 2.0 (topbar.js) : l'élément « Changer le mot de passe » charge ce fichier au premier clic.
   - Tableau de bord et pages de catégorie : <button data-mdp> dans leur menu, et ce fichier chargé avec defer.
   Le serveur (api/login.php, action « mot_de_passe ») exige le mot de passe actuel ; pas pour l'invité.
   Chaînes en ASCII seulement (\u…) : certaines pages n'ont pas de <meta charset>, comme pour topbar.js. */
(function () {
  if (window.ouvrirMotDePasse) return;
  const D = document;
  const INVITE = () => sessionStorage.getItem('userRole') === 'guest';

  const CSS = `
html dialog.mdp-dlg{--m-bg:#151d24;--m-panel:#1c2630;--m-line:#33414d;--m-text:#e6edf2;--m-muted:#9aa8b3;--m-ok:#6fd08c;--m-err:#ff8a80;--m-btn:#1e6585;
  box-sizing:border-box;width:min(400px,calc(100vw - 32px));max-width:none;overflow-x:hidden;margin:auto;padding:0;border:1px solid var(--m-line);border-radius:14px;
  background:var(--m-bg);color:var(--m-text);box-shadow:0 24px 60px rgba(0,0,0,.45);font:15px/1.4 "IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left}
html.light dialog.mdp-dlg{--m-bg:#ffffff;--m-panel:#f6f8fa;--m-line:#c9d3db;--m-text:#16212b;--m-muted:#566571;--m-ok:#1d7a3a;--m-err:#b3261e}
html dialog.mdp-dlg::backdrop{background:rgba(5,10,15,.55);backdrop-filter:blur(2px)}
html dialog.mdp-dlg form{display:flex;flex-direction:column;gap:12px;margin:0;padding:20px}
html dialog.mdp-dlg h2{margin:0 0 2px;padding:0;border:0;background:none;color:var(--m-text);font-family:inherit;font-size:18px;font-weight:600;line-height:1.3;text-align:left}
html dialog.mdp-dlg .mdp-aide{margin:0;color:var(--m-muted);font-size:13px}
html dialog.mdp-dlg label{display:flex;flex-direction:column;gap:5px;margin:0;color:var(--m-muted);font-size:13px;font-weight:500}
html dialog.mdp-dlg input[type=password],html dialog.mdp-dlg input[type=text]{box-sizing:border-box;width:100%;height:auto;margin:0;padding:10px 12px;border:1px solid var(--m-line);border-radius:9px;
  background:var(--m-panel);color:var(--m-text);font-family:inherit;font-size:15px;font-weight:400;line-height:1.3;outline:none;box-shadow:none}
html dialog.mdp-dlg input[type=password]:focus,html dialog.mdp-dlg input[type=text]:focus{border-color:var(--m-btn);box-shadow:0 0 0 3px color-mix(in srgb,var(--m-btn) 35%,transparent)}
html dialog.mdp-dlg input.mdp-cache{position:absolute;left:0;top:0;width:1px;height:1px;min-width:0;padding:0;border:0;opacity:0;pointer-events:none}
html dialog.mdp-dlg label.mdp-voir{flex-direction:row;align-items:center;gap:8px;cursor:pointer;font-weight:400}
html dialog.mdp-dlg label.mdp-voir input{width:16px;height:16px;margin:0;accent-color:var(--m-btn)}
html dialog.mdp-dlg .mdp-msg{min-height:1.3em;margin:0;font-size:14px}
html dialog.mdp-dlg .mdp-msg.err{color:var(--m-err)}
html dialog.mdp-dlg .mdp-msg.ok{color:var(--m-ok);font-weight:600}
html dialog.mdp-dlg .mdp-btns{display:flex;justify-content:flex-end;gap:8px}
html dialog.mdp-dlg .mdp-btns button{width:auto;height:auto;margin:0;padding:9px 16px;border:1px solid var(--m-line);border-radius:9px;background:var(--m-panel);color:var(--m-text);
  font-family:inherit;font-size:14px;font-weight:600;line-height:1.2;cursor:pointer;box-shadow:none;text-transform:none}
html dialog.mdp-dlg .mdp-btns button[type=submit]{border-color:var(--m-btn);background:var(--m-btn);color:#fff}
html dialog.mdp-dlg .mdp-btns button:disabled{opacity:.6;cursor:default}`;

  let dlg = null;
  function construire() {
    const st = D.createElement('style');
    st.textContent = CSS;
    D.head.appendChild(st);
    dlg = D.createElement('dialog');
    dlg.className = 'mdp-dlg';
    dlg.setAttribute('aria-labelledby', 'mdp-titre');
    dlg.innerHTML = `<form novalidate>
  <h2 id="mdp-titre">Changer le mot de passe</h2>
  <p class="mdp-aide">Au moins 8 caract\u00e8res.</p>
  <input class="mdp-cache" type="text" name="username" autocomplete="username" tabindex="-1" aria-hidden="true">
  <label>Mot de passe actuel<input type="password" name="actuel" autocomplete="current-password" required></label>
  <label>Nouveau mot de passe<input type="password" name="nouveau" autocomplete="new-password" minlength="8" required></label>
  <label>Confirmer le nouveau mot de passe<input type="password" name="confirme" autocomplete="new-password" minlength="8" required></label>
  <label class="mdp-voir"><input type="checkbox" name="voir"> Afficher les mots de passe</label>
  <p class="mdp-msg" role="status" aria-live="polite"></p>
  <div class="mdp-btns"><button type="button" data-annuler>Annuler</button><button type="submit">Enregistrer</button></div>
</form>`;
    D.body.appendChild(dlg);
    const f = dlg.querySelector('form'), msg = dlg.querySelector('.mdp-msg'), ok = f.querySelector('[type=submit]');
    const dire = (t, c) => { msg.textContent = t; msg.className = 'mdp-msg' + (c ? ' ' + c : ''); };
    f.voir.addEventListener('change', () => {
      for (const n of ['actuel', 'nouveau', 'confirme']) f[n].type = f.voir.checked ? 'text' : 'password';
    });
    dlg.querySelector('[data-annuler]').addEventListener('click', () => dlg.close());
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const actuel = f.actuel.value, nouveau = f.nouveau.value;
      if (!actuel) { dire('Tape ton mot de passe actuel.', 'err'); f.actuel.focus(); return; }
      if (nouveau.length < 8) { dire('Le nouveau mot de passe doit contenir au moins 8 caract\u00e8res.', 'err'); f.nouveau.focus(); return; }
      if (nouveau === actuel) { dire('Le nouveau mot de passe doit \u00eatre diff\u00e9rent de l\u2019actuel.', 'err'); f.nouveau.focus(); return; }
      if (f.confirme.value !== nouveau) { dire('Les deux nouveaux mots de passe ne sont pas pareils.', 'err'); f.confirme.focus(); return; }
      ok.disabled = true; dire('Enregistrement\u2026');
      try {
        let r;
        // l'h\u00e9bergeur r\u00e9pond parfois 503 sans lancer PHP : rien n'a \u00e9t\u00e9 fait, on r\u00e9essaie (comme auth.js)
        for (let i = 0; i < 4; i++) {
          r = await fetch('/api/login.php', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'mot_de_passe', actuel, nouveau }) });
          if (r.status !== 503) break;
          await new Promise(res => setTimeout(res, 800 * (i + 1)));
        }
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.ok) {
          const t = r.status === 503 ? 'Le serveur est occup\u00e9. R\u00e9essaie dans un instant.'
            : d.error === 'Non authentifi\u00e9' ? 'Ta session a expir\u00e9 : reconnecte-toi, puis recommence.'
            : (d.error || 'Le changement n\u2019a pas fonctionn\u00e9.');
          dire(t, 'err');
          if (r.status === 401 && d.error !== 'Non authentifi\u00e9') { f.actuel.select(); f.actuel.focus(); }
          return;
        }
        f.reset();
        for (const n of ['actuel', 'nouveau', 'confirme']) f[n].type = 'password';
        dire('Mot de passe chang\u00e9.', 'ok');
        setTimeout(() => { if (dlg.open) dlg.close(); }, 1800);
      } catch (err) {
        dire('Pas de r\u00e9ponse du serveur. V\u00e9rifie la connexion et r\u00e9essaie.', 'err');
      } finally { ok.disabled = false; }
    });
  }

  window.ouvrirMotDePasse = function () {
    if (INVITE()) return;
    if (!dlg) construire();
    if (dlg.open) return;
    const f = dlg.querySelector('form');
    f.reset();
    for (const n of ['actuel', 'nouveau', 'confirme']) f[n].type = 'password';
    f.username.value = sessionStorage.getItem('userId') || '';
    dlg.querySelector('.mdp-msg').textContent = '';
    dlg.showModal();
    f.actuel.focus();
  };

  /* Tableau de bord et pages de catégorie : <button data-mdp> dans le menu du compte */
  const brancher = () => {
    for (const b of D.querySelectorAll('[data-mdp]')) if (INVITE()) b.hidden = true;
  };
  D.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-mdp]');
    if (!b) return;
    e.preventDefault();
    const m = b.closest('[role="menu"]');
    if (m) {
      m.hidden = true;
      const t = D.querySelector('[aria-haspopup="menu"][aria-expanded="true"]');
      if (t) t.setAttribute('aria-expanded', 'false');
    }
    window.ouvrirMotDePasse();
  });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', brancher); else brancher();
})();
