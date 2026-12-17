// Démo autonome, sans connexion à une partie ou à l’espace prof.
(() => {
  const stage = document.getElementById('stage');
  // Kuujjuaq, normales mensuelles 1991–2020 (ECCC), comme dans worker.js.
  const temperatures = [-23.3, -23.1, -16.9, -8.4, 1.2, 7.8, 12.5, 11.8, 6.7, 0.8, -7.2, -16.2];
  function chart() {
    const months = 'JFMAMJJASOND';
    const points = temperatures.map((t, i) => [60 + i * 44, 154 - 6.5 * t]);
    const labels = temperatures.map(t => t.toLocaleString('fr-CA')).join(' / ');
    return `<svg viewBox="0 0 590 380" role="img" aria-label="Températures moyennes en degrés Celsius de janvier à décembre, ${labels}" font-size="21" fill="#092737">
      <text x="16" y="27" font-weight="700">Kuujjuaq · Moyenne mensuelle (°C)</text>
      <g text-anchor="end">${[10, 0, -10, -20].map(t => `
        <g transform="translate(0 ${154 - t * 6.5})">
          <text x="43" y="7">${t}</text><path d="M52 0H560" stroke="${t ? '#afccc9' : '#092737'}" stroke-width="${t ? 1 : 3}"/>
        </g>`).join('')}</g>
      <polyline points="${points.join(' ')}" stroke="#ad1848" stroke-width="4" fill="none"/>
      ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" stroke="white" fill="#ad1848"/>
        <text x="${x}" y="340" text-anchor="middle">${months[i]}</text>`).join('')}
      <text x="16" y="373" font-size="18">ECCC · Normales 1991–2020</text>
    </svg>`;
  }

  const questions = [
    {
      theme: 'Silhouette',
      visual: '<img src="visuels/ile.svg" alt="Une île aux côtes découpées, avec une péninsule en forme de peigne au nord-ouest.">',
      title: 'À quel pays cette silhouette appartient-elle ?',
      options: ['Irlande', 'Islande', 'Sri Lanka', 'Madagascar'],
      answer: 1,
      why: 'Regarde les fjords au nord-ouest, puis la côte sud, beaucoup plus lisse. L’Islande se trouve sur la dorsale médio-atlantique.'
    },
    {
      theme: 'Climat',
      visual: chart(),
      title: 'Combien de mois ont une température moyenne sous zéro ?',
      options: ['4 mois', '5 mois', '6 mois', '7 mois'],
      answer: 2,
      why: 'À Kuujjuaq, au Nunavik, la moyenne reste sous 0 °C de novembre à avril. En octobre, elle est encore de 0,8 °C.'
    },
    {
      theme: 'Projections',
      visual: '<img src="visuels/projection.svg" alt="Sur le planisphère, des disques de même aire se déforment en ellipses près des pôles.">',
      title: 'Les disques changent de forme, mais gardent la même aire. Que conserve cette projection ?',
      options: ['Les surfaces', 'Les angles', 'Les distances', 'Les directions'],
      answer: 0,
      why: 'La projection Equal Earth permet de comparer la superficie des pays. Les ellipses montrent où les formes sont déformées.'
    }
  ];

  jouerQuiz(stage, questions, questions.map(q => q.visual));

  const share = document.getElementById('share');
  const status = document.getElementById('status');
  share.hidden = false;
  share.onclick = async () => {
    const url = 'https://tofunori.github.io/Geoquizz/#demo';
    status.textContent = '';
    if (navigator.share) {
      try {
        await navigator.share({title: 'Geoquizz', text: 'Trois questions de géographie à essayer', url});
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Lien de la démo copié !';
    } catch {
      status.textContent = 'Lien à copier : ' + url;
    }
  };
})();
