// Le fragment du lien contient une copie du quiz, sans appel au serveur de classe.
(() => {
  const el = id => document.getElementById(id);
  const key = 'geoquizz-pratique-v1';
  const maxQuestions = 30;
  const fields = () => [...el('items').querySelectorAll('fieldset')];
  const quizURL = location.protocol === 'https:'
    ? location.origin + location.pathname + '#v1='
    : 'https://tofunori.github.io/Geoquizz/creer.html#v1=';
  const validText = (s, n, required = true) =>
    typeof s === 'string' && s.length <= n && (!required || s.trim().length > 0);

  function decode(hash) {
    if (!hash.startsWith('#v1=') || hash.length > 300000) throw Error();
    const bytes = Uint8Array.from(atob(hash.slice(4).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const [name, rows] = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
    if (!validText(name, 90) || !Array.isArray(rows) || !rows.length || rows.length > maxQuestions) throw Error();
    const questions = rows.map(([title, options, answer, why]) => {
      if (!validText(title, 400) || !validText(why, 500, false) ||
          !Array.isArray(options) || options.length < 2 || options.length > 4 ||
          options.some(s => !validText(s, 160)) || !Number.isInteger(answer) ||
          answer < 0 || answer >= options.length) throw Error();
      return {title, options, answer, why};
    });
    return {name, questions};
  }

  function encode(name, questions) {
    const rows = questions.map(q => [q.title, q.options, q.answer, q.why]);
    const bytes = new TextEncoder().encode(JSON.stringify([name, rows]));
    let raw = '';
    for (const value of bytes) raw += String.fromCharCode(value);
    return quizURL + btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function play({name, questions}, preview) {
    el('editor').hidden = true;
    el('player').hidden = false;
    el('title').textContent = name;
    el('mode').textContent = preview ? 'Aperçu du quiz' : 'Quiz de pratique partagé';
    el('back').hidden = !preview;
    el('own').hidden = preview;
    jouerQuiz(el('stage'), questions);
    if (preview) el('title').focus();
    window.scrollTo(0, 0);
  }

  // Les liens reçus ne chargent et ne modifient jamais le brouillon local.
  window.addEventListener('hashchange', () => location.reload());
  if (location.hash) {
    document.title = 'Quiz de pratique · Geoquizz';
    try { play(decode(location.hash), false); }
    catch { el('invalid').hidden = false; }
    return;
  }

  function controls(row) {
    const [title, why] = row.querySelectorAll('textarea');
    return {title, why, options: [...row.querySelectorAll('input')], answer: row.querySelector('select')};
  }

  function refresh() {
    const list = fields();
    list.forEach((row, i) => {
      row.querySelector('legend').textContent = 'Question ' + (i + 1);
      row.querySelector('.remove').hidden = list.length === 1;
    });
    el('add').hidden = list.length >= maxQuestions;
  }

  function add(data = {}) {
    const row = el('item').content.firstElementChild.cloneNode(true);
    const c = controls(row);
    c.title.value = data.title ?? '';
    c.why.value = data.why ?? '';
    c.answer.value = data.answer ?? '';
    c.options.forEach((option, i) => { option.value = data.options?.[i] ?? ''; });
    row.querySelector('.remove').onclick = () => {
      if ((c.title.value || c.why.value || c.options.some(o => o.value)) &&
          !confirm('Retirer cette question et ses réponses ?')) return;
      row.remove();
      refresh();
      save();
    };
    el('items').append(row);
    refresh();
    return c.title;
  }

  function save() {
    el('output').hidden = true;
    el('status').textContent = '';
    const rows = fields().map(row => {
      const c = controls(row);
      return {title:c.title.value, options:c.options.map(o => o.value), answer:c.answer.value, why:c.why.value};
    });
    try {
      localStorage.setItem(key, JSON.stringify({name:el('name').value, rows}));
      el('saved').textContent = 'Brouillon enregistré dans ce navigateur.';
    } catch {
      el('saved').textContent = 'Sauvegarde indisponible. Copie le lien avant de quitter.';
    }
  }

  function reject(control, message) {
    control.setCustomValidity(message);
    control.reportValidity();
    control.setCustomValidity('');
  }

  el('form').onsubmit = event => {
    event.preventDefault();
    const name = el('name').value.trim();
    if (!name) return reject(el('name'), 'Donne un titre à ton quiz.');
    const questions = [];
    for (const row of fields()) {
      const c = controls(row);
      const title = c.title.value.trim();
      if (!title) return reject(c.title, 'Écris ta question.');
      const values = c.options.map(o => o.value.trim());
      for (let i = 0; i < values.length; i++) {
        if (!values[i] && i < 2) return reject(c.options[i], 'Ajoute une réponse.');
        if (values[i] && values.slice(0, i).some(s => s.toLowerCase() === values[i].toLowerCase()))
          return reject(c.options[i], 'Cette réponse est déjà proposée.');
      }
      const selected = Number(c.answer.value);
      if (!values[selected]) return reject(c.answer, 'Choisis une réponse qui contient du texte.');
      const options = values.filter(Boolean);
      questions.push({title, options, answer:options.indexOf(values[selected]), why:c.why.value.trim()});
    }
    if (event.submitter?.value !== 'create') return play({name, questions}, true);
    const url = encode(name, questions);
    el('link').value = url;
    el('open').href = url;
    el('output').hidden = false;
    el('warning').textContent = url.length > 7500
      ? 'Lien très long. Certaines messageries peuvent le couper. Vérifie le lien reçu ou divise le quiz.'
      : 'Après une modification, crée un nouveau lien. Les anciens liens gardent leur version du quiz.';
    el('link').focus();
    el('link').select();
    el('output').scrollIntoView({block:'nearest'});
  };

  el('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(el('link').value);
      el('status').textContent = 'Lien copié !';
    } catch {
      el('link').focus();
      el('link').select();
      el('status').textContent = 'Copie le lien sélectionné.';
    }
  };
  el('back').onclick = () => {
    el('player').hidden = true;
    el('editor').hidden = false;
    el('form').querySelector('[value="preview"]').focus();
  };
  el('add').onclick = () => { add().focus(); save(); };
  el('reset').onclick = () => {
    if (!confirm('Remplacer le brouillon de ce navigateur par un quiz vide ? Les liens déjà partagés resteront utilisables.')) return;
    el('name').value = '';
    el('items').replaceChildren();
    add();
    save();
    el('name').focus();
  };
  el('form').oninput = save;
  try {
    const draft = JSON.parse(localStorage.getItem(key));
    if (draft && Array.isArray(draft.rows)) {
      el('name').value = draft.name ?? '';
      draft.rows.slice(0, maxQuestions).forEach(row => add(row));
      el('saved').textContent = 'Brouillon de ce navigateur restauré.';
    }
  } catch { /* Stockage local facultatif. */ }
  if (!fields().length) add();
  el('editor').hidden = false;
})();
