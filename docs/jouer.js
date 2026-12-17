// Les illustrations HTML proviennent uniquement de la démo intégrée.
function jouerQuiz(stage, questions, visuals = []) {
  let score = 0;
  function render(index, initial = false) {
    const q = questions[index];
    stage.innerHTML = `
      <div class="challenge">
        <figure class="visual"></figure>
        <div class="ask">
          <p class="eyebrow"></p>
          <h3 tabindex="-1"></h3>
          <div class="choices"></div>
          <p class="feedback" role="status" aria-atomic="true"></p>
          <button type="button" class="cta" hidden></button>
        </div>
      </div>`;
    const visual = stage.querySelector('.visual');
    if (visuals[index]) visual.innerHTML = visuals[index];
    else visual.remove();
    stage.querySelector('.eyebrow').textContent = (index + 1) + ' / ' + questions.length + ' · ' + (q.theme || 'Pratique');
    stage.querySelector('h3').textContent = q.title;
    const container = stage.querySelector('.choices');
    const choices = q.options.map(option => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      container.append(button);
      return button;
    });
    const feedback = stage.querySelector('.feedback');
    const next = stage.querySelector('.cta');
    choices.forEach((choice, i) => {
      choice.onclick = () => {
        const correct = i === q.answer;
        if (correct) score++;
        choices.forEach(b => { b.disabled = true; });
        choices[q.answer].className = 'yes';
        choices[q.answer].prepend('✓ ');
        if (!correct) {
          choice.className = 'no';
          choice.prepend('✕ ');
        }
        const last = index === questions.length - 1;
        const verdict = correct ? 'Bien vu !' : 'La bonne réponse est « ' + q.options[q.answer] + ' ».';
        feedback.textContent = verdict + ' ' + q.why;
        if (last) {
          const result = document.createElement('strong');
          result.textContent = ' Ton score final est de ' + score + ' sur ' + questions.length + '.';
          feedback.append(result);
        }
        next.textContent = last ? 'Rejouer ↻' : 'Question suivante →';
        next.hidden = false;
        next.onclick = () => {
          if (last) score = 0;
          render(last ? 0 : index + 1);
        };
        if (next.getBoundingClientRect().bottom > window.innerHeight) next.scrollIntoView({block: 'nearest'});
      };
    });
    if (!initial) {
      stage.querySelector('h3').focus({preventScroll: true});
      stage.scrollIntoView({block: 'start'});
    }
  }
  render(0, true);
}
