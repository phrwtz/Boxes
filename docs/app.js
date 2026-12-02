// Scale the complete experiment together, preserving its square graphics frame.
const stage = document.querySelector('#viewport-stage');
function fitScreen() {
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const portrait = height > width;
  const designWidth = portrait ? 600 : Math.max(1100, width / height * 800);
  const designHeight = portrait ? Math.max(1200, height / width * 600) : 800;
  const scale = Math.min(width / designWidth, height / designHeight);
  stage.classList.toggle('portrait-layout', portrait);
  stage.style.setProperty('--right-margin', `${100 / scale}px`);
  stage.style.width = `${designWidth}px`;
  stage.style.height = `${designHeight}px`;
  stage.style.left = `${(width - designWidth * scale) / 2}px`;
  stage.style.top = `${(height - designHeight * scale) / 2}px`;
  stage.style.transform = `scale(${scale})`;
  requestAnimationFrame(fitFollowupText);
  requestAnimationFrame(fitFamilyExplanation);
}
fitScreen();
window.addEventListener('resize', fitScreen);
window.visualViewport?.addEventListener('resize', fitScreen);
// The two independent portraits share an asset sheet; each viewport shows one half.
for (const [id, name] of [['eleanor-portrait', 'Eleanor'], ['mary-portrait', 'Mary']]) {
  const image = document.createElement('img');
  image.src = 'portraits.png';
  image.alt = name === 'Eleanor' ? 'Eleanor, with short brown hair, a round face, and a burgundy blouse' : 'Mary, with long black hair, an oval face, and a blue blouse';
  document.getElementById(id).append(image);
}
for (const balloon of document.querySelectorAll('blockquote')) {
  const words = document.createElement('span');
  words.textContent = balloon.textContent;
  balloon.replaceChildren(words);
  balloon.insertAdjacentHTML('afterbegin', `<svg class="cloud" viewBox="0 0 360 230" preserveAspectRatio="none" aria-hidden="true"><path d="M42 62 C20 40 48 12 82 25 C99 2 140 4 158 20 C181 0 220 7 231 25 C264 6 300 23 298 45 C339 43 350 77 330 96 C354 114 345 147 319 153 C333 175 311 197 282 191 L344 218 L254 197 C235 220 195 218 179 202 C151 223 114 215 104 199 C70 215 36 199 41 177 C10 174 5 144 26 127 C3 102 15 72 42 62Z" fill="white" stroke="#829e9e" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`);
}
const answers = {};
const forms = [...document.querySelectorAll('form')];
function showScreen(state) {
  animationRevision++;
  const copy = document.querySelector('.lesson-copy');
  if (copy) copy.style.transform = '';
  document.querySelector('#lesson-text').classList.remove('all-combinations-response');
  const results = state.screen === 'boxes';
  const review = state.screen === 'review' || state.screen === 'family-explanation';
  const explanation = state.screen === 'family-explanation';
  for (const name of Object.keys(answers)) delete answers[name];
  for (const form of forms) {
    const answer = (review ? state.reviewAnswers : state.answers)?.[form.dataset.person];
    const submitted = results || (review && !!answer) || !!answer?.submitted;
    for (const input of form.querySelectorAll('input')) input.checked = input.value === answer?.value;
    form.querySelector('fieldset').disabled = submitted;
    form.querySelector('button').textContent = submitted ? 'Submitted' : 'Submit';
    form.querySelector('button').disabled = submitted || !answer;
    form.querySelector('.status').textContent = review && answer ? reviewAnswerFeedback(form.dataset.person,answer.value) : submitted ? 'Answer recorded' : '';
    if (submitted && answer) answers[form.dataset.person] = answer;
  }
  document.querySelector('#experiment').hidden = results;
  document.querySelector('#experiment').classList.toggle('review-screen', state.screen === 'review');
  if (state.screen !== 'review') document.querySelector('#continue').textContent = 'Continue';
  document.querySelector('#results').hidden = !results;
  document.querySelector('#experiment .questions').hidden = explanation;
  document.querySelector('#family-summary').hidden = !explanation;
  if (state.screen === 'review' && Object.keys(state.reviewAnswers || {}).length === 2) scheduleFamilyExplanation(state);
  if (explanation) {
    fitFamilyExplanation();
    document.querySelector('#family-summary p').focus();
  }
  if (results) {
    const describe = (person, value) => {
      const child = `${person}’s other child`;
      if (value === 'about-half') return `it was equally likely that ${child} could be either a boy or a girl`;
      return `${child} was ${value === 'quite-likely' ? 'likely' : 'unlikely'} to be a boy`;
    };
    const conjunction = answers.Eleanor.value === answers.Mary.value ? 'and' : 'but';
    const summary = document.querySelector('#answer-summary') || document.createElement('p');
    summary.textContent = `You thought that ${describe('Eleanor', answers.Eleanor.value)}, ${conjunction} that ${describe('Mary', answers.Mary.value)}.`;
    renderLesson(state, undefined, summary.textContent);
    document.querySelector('#lesson-text').focus();
  }
}
const restoredScreen = history.state?.bayesianBoxes ? history.state : {bayesianBoxes: true, screen: 'questions', answers: {}};
// Loading the opening screen starts a fresh set of predictions, even if the
// browser restored checked inputs or an old history entry from a prior session.
const initialScreen = restoredScreen.screen === 'questions' ? {...restoredScreen,answers:{}} : restoredScreen;
function resetOpeningAnswers() {
  if (history.state?.screen !== 'questions') return;
  for (const name of Object.keys(answers)) delete answers[name];
  for (const form of forms) {
    form.reset();
    for (const input of form.querySelectorAll('input')) {
      input.checked = false;input.defaultChecked = false;
    }
    form.querySelector('fieldset').disabled = false;
    form.querySelector('button').disabled = true;
    form.querySelector('button').textContent = 'Submit';
    form.querySelector('.status').textContent = '';
  }
  history.replaceState({...history.state,answers:{}}, '');
}
window.addEventListener('pageshow', event => {
  if (event.persisted && history.state?.bayesianBoxes) showScreen(history.state);
  else resetOpeningAnswers();
});
history.replaceState(initialScreen, '');
window.addEventListener('popstate', event => {
  if (event.state?.bayesianBoxes) showScreen(event.state);
});
for (const form of forms) {
  form.addEventListener('change', () => {
    if (form.querySelector('fieldset').disabled) return;
    form.querySelector('button').disabled = !form.querySelector('input:checked');
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const selected = form.querySelector('input:checked');
    if (!selected || form.querySelector('fieldset').disabled || answers[form.dataset.person]) return;
    answers[form.dataset.person] = { value: selected.value, label: selected.nextElementSibling.textContent, submitted: true };
    form.querySelector('fieldset').disabled = true;
    form.querySelector('button').disabled = true;
    form.querySelector('button').textContent = 'Submitted';
    if (history.state.screen === 'review') {
      const next = {...history.state,reviewAnswers:structuredClone(answers)};
      history.replaceState(next,'');showScreen(next);return;
    }
    form.querySelector('.status').textContent = 'Answer recorded';
    history.replaceState({...history.state,answers:structuredClone(answers)}, '');
    if (Object.keys(answers).length === 2) {
      const snapshot = structuredClone(answers);
      history.replaceState({bayesianBoxes: true, screen: 'questions', answers: snapshot}, '');
      history.pushState({bayesianBoxes: true, screen: 'boxes', answers: snapshot}, '', '#boxes');
      showScreen(history.state);
      window.dispatchEvent(new CustomEvent('predictions-submitted', {detail: structuredClone(answers)}));
    }
  });
}

// One shuffled assignment per run; each ace color gets one of each two color.
const graphics = document.querySelector('.boxes-graphics');
const introduction = document.querySelector('#lesson-text').innerHTML;
const instructions = [
  '',
  "We’re going to fill each box with an ace and a two. Half the boxes will have the ace of spades and half will have the ace of hearts. Hit Continue to watch this happen.",
  "Now we'll add the twos. One of the boxes with the ace of spades will get the two of spades, the other will get the two of hearts. Same with the boxes that have the ace of hearts."
];
let animationRevision = 0;
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function newDeal() {
  return shuffle([
    {ace: 'spades', two: 'spades'}, {ace: 'spades', two: 'hearts'},
    {ace: 'hearts', two: 'spades'}, {ace: 'hearts', two: 'hearts'}
  ]);
}
function makeCard(rank, suit) {
  const card = document.createElement('div');
  const symbol = suit === 'hearts' ? '♥' : '♠';
  card.className = `playing-card ${rank === 'A' ? 'ace-card' : 'two-card'} ${suit}`;
  card.setAttribute('role', 'img');
  card.setAttribute('aria-label', `${rank === 'A' ? 'Ace' : 'Two'} of ${suit}`);
  card.innerHTML = `<span class="card-corner">${rank}<br>${symbol}</span><span class="card-pips">${rank === 'A' ? symbol : `${symbol}<br>${symbol}`}</span><span class="card-corner bottom">${rank}<br>${symbol}</span>`;
  return card;
}
function renderLesson(state, animateRank, summaryText) {
  const revision = ++animationRevision;
  const phase = state.phase || 0;
  if (phase >= 4) return renderHundred(state);
  graphics.classList.remove('hundred-boxes', 'single-box');
  document.querySelector('#box-answer-controls')?.remove();
  const text = document.querySelector('#lesson-text');
  if (!phase) {
    summaryText = summaryText || document.querySelector('#answer-summary')?.textContent || '';
    text.innerHTML = introduction;
    document.querySelector('#answer-summary').textContent = summaryText;
  } else {
    const paragraph = document.createElement('p');
    paragraph.textContent = instructions[Math.min(phase, 2)];
    text.replaceChildren(paragraph);
  }
  const button = document.querySelector('#continue');
  button.hidden = false;
  button.disabled = !!animateRank;
  graphics.setAttribute('aria-label', phase >= 3 ? 'Four boxes with all four combinations of spade and heart aces and twos' : phase >= 2 ? 'Four boxes, two with an ace of spades and two with an ace of hearts' : 'Four identical empty boxes with two card compartments');
  graphics.innerHTML = Array.from({length:4}, () => '<div class="empty-box"><div class="box-photo"><img src="jewelry-box-light.png" alt="Open light maple jewelry box with green billiard-cloth card recesses" draggable="false"></div></div>').join('');
  const flights = [];
  if (phase >= 2) {
    const frame = graphics.getBoundingClientRect();
    const scale = frame.width / graphics.offsetWidth;
    [...graphics.querySelectorAll('.box-photo')].forEach((box, index) => {
      for (const rank of phase >= 3 ? ['A', '2'] : ['A']) {
        const card = makeCard(rank, state.deal[index][rank === 'A' ? 'ace' : 'two']);
        box.append(card);
        if (rank === animateRank) {
          const target = card.getBoundingClientRect();
          const dx = (frame.left + frame.width / 2 - target.left - target.width / 2) / scale;
          const dy = (frame.top + frame.height / 2 - target.top - target.height / 2) / scale;
          card.classList.add('flying');
          const flight = card.animate([
            {transform: `translate(${dx}px, ${dy}px) scale(1.15)`, opacity: 1},
            {transform: 'translate(0, 0) scale(1)', opacity: 1}
          ], {duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1000, easing: 'ease-in-out'});
          flights.push(flight.finished.catch(() => {}).then(() => card.classList.remove('flying')));
        }
      }
    });
  }
  Promise.all(flights).then(() => {
    if (revision === animationRevision) button.disabled = false;
  });
}
document.querySelector('#continue').addEventListener('click', () => {
  const state = history.state;
  if (state.screen !== 'boxes') return;
  if (state.phase === 9 && state.probabilityVisible && state.probabilityAnswer) {
    if (state.trial === 'specific-card') startReviewQuestions(state);
    else if (state.probabilitySubmitted) startSpecificCardTrial(state);
    return;
  }
  if (state.phase === 9) {
    if (!state.selectionDescribed) return;
    if (!state.impossibleEliminated && (includesImpossibleCombination(state) || isPartialPossibleSelection(state))) {
      document.querySelector('#continue').disabled = true;
      preparePopAudio();
      eliminateImpossibleCombination(state, animationRevision);
    } else {
      const next = {...state, keptPossibleConfirmed: true, probabilityVisible: true, probabilityChoice:null, probabilityAnswer:null, probabilitySubmitted:false};
      history.pushState(next, '', '#other-card-probability');
      renderOtherCardProbability(next);
    }
    return;
  }
  if (state.phase === 5 && state.complete) {
    const next = {...state, phase: 6};
    history.pushState(next, '', '#close-boxes');
    renderLesson(next);
    document.querySelector('#lesson-text').focus();
    return;
  }
  if (state.phase === 6) { closeAndMix(state); return; }
  if ((state.phase || 0) >= 5) return;
  if (state.phase === 4) { startHundred(state); return; }
  const phase = (state.phase || 0) + 1;
  const next = {...state, phase, deal: state.deal || newDeal(), ...(phase === 4 ? {hundredDeal: newHundredDeal(), batch: 0} : {})};
  history.pushState(next, '', `#boxes-${phase}`);
  // Keep the submitted answers available while changing the lesson text.
  renderLesson(next, phase === 2 ? 'A' : phase === 3 ? '2' : undefined);
  document.querySelector('#lesson-text').focus();
});
const hundredIntro = "Here are 100 boxes. We’ll fill half of them with the black ace and the other half with the red ace. Then we’ll fill half the boxes with the black two and the other half with the red two. The aces always go on the left, the twos always go on the right.";
const hundredComplete = "Now all the combinations are represented. 25 boxes contain a black ace and a black two, 25 contain a black ace and a red two, 25 contain a red ace and a black two, and 25 contain a red ace and a red two. We have filled the boxes so you can see the colors more clearly.";
const batchLines = [
  'OK, here goes. First we place the black aces.',
  'Next we place the red aces.',
  'Then we add the black twos.',
  'And then we add the red twos.'
];
function newHundredDeal() {
  return shuffle([
    ...Array.from({length: 25}, () => ({ace: 'spades', two: 'spades'})),
    ...Array.from({length: 25}, () => ({ace: 'spades', two: 'hearts'})),
    ...Array.from({length: 25}, () => ({ace: 'hearts', two: 'spades'})),
    ...Array.from({length: 25}, () => ({ace: 'hearts', two: 'hearts'}))
  ]);
}
async function renderHundred(state, animateBatch = false) {
  document.querySelector('#box-answer-controls')?.remove();
  if (state.phase === 8) { renderSelectedBox(state); return true; }
  if (state.phase === 9) { renderAnsweredArray(state); return true; }
  const revision = ++animationRevision;
  const batch = state.batch || 0;
  const button = document.querySelector('#continue');
  button.hidden = (state.phase === 5 && !state.complete) || state.phase === 7;
  button.disabled = button.hidden;
  const text = document.querySelector('#lesson-text');
  text.replaceChildren();
  const lines = state.trial === 'specific-card' ? ["Let’s try that again, with a subtle difference. First we’ll shuffle the boxes again."] : state.phase >= 6 ? ["Now we’ll close the boxes and mix them up."] : state.complete ? [hundredComplete] : state.phase === 4 ? [hundredIntro] : batchLines.slice(0, batch);
  for (const line of lines) {
    const p = document.createElement('p'); p.textContent = line; text.append(p);
  }
  graphics.classList.remove('single-box');
  graphics.classList.add('hundred-boxes');
  graphics.setAttribute('aria-label', `100 boxes in a 10 by 10 array. ${batch >= 2 ? 100 : batch === 1 ? 50 : 0} aces and ${batch >= 4 ? 100 : batch === 3 ? 50 : 0} twos.`);
  graphics.innerHTML = Array.from({length:100}, () => '<div class="empty-box"><div class="box-photo"><img src="jewelry-box-light.png" alt="Open green-lined box" draggable="false"></div></div>').join('');
  if (state.closed) {
    graphics.setAttribute('aria-label', '100 identical closed boxes. The cards inside are concealed.');
    for (const box of graphics.querySelectorAll('.box-photo')) box.innerHTML = closedBoxImage;
    if (state.mixed) enableBoxSelection();
    else if (state.trial === 'specific-card') resumeSpecificCardMix(state, revision);
    return revision === animationRevision;
  }
  const frame = graphics.getBoundingClientRect();
  const scale = frame.width / graphics.offsetWidth;
  const flights = [];
  [...graphics.querySelectorAll('.box-photo')].forEach((box, index) => {
    const contents = state.hundredDeal[index];
    for (const [rank, suit, placedAt] of [
      ['A', contents.ace, contents.ace === 'spades' ? 1 : 2],
      ['2', contents.two, contents.two === 'spades' ? 3 : 4]
    ]) {
      if (batch < placedAt) continue;
      const card = makeCard(rank, suit);
      if (state.complete) {
        card.classList.add('compartment-color');
        card.replaceChildren();
        card.setAttribute('aria-label', `${suit === 'spades' ? 'Black' : 'Red'} ${rank === 'A' ? 'ace compartment on the left' : 'two compartment on the right'}`);
      }
      box.append(card);
      if (animateBatch && placedAt === batch) {
        const target = card.getBoundingClientRect();
        const dx = (frame.left + frame.width / 2 - target.left - target.width / 2) / scale;
        const dy = (frame.top + frame.height / 2 - target.top - target.height / 2) / scale;
        card.classList.add('flying');
        const animation = card.animate([
          {transform: `translate(${dx}px, ${dy}px) scale(1.15)`},
          {transform: 'translate(0, 0) scale(1)'}
        ], {duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1000, easing: 'ease-in-out'});
        flights.push(animation.finished.catch(() => {}).then(() => card.classList.remove('flying')));
      }
    }
  });
  await Promise.all(flights);
  return revision === animationRevision;
}
async function startHundred(state) {
  let next = {...state, hundredDeal: newHundredDeal(), phase: 5, batch: 1, complete: false};
  history.pushState(next, '', '#hundred-dealing');
  for (let batch = 1; batch <= 4; batch++) {
    next = {...next, batch};
    history.replaceState(next, '');
    if (!await renderHundred(next, true)) return;
    const revision = animationRevision;
    await new Promise(resolve => setTimeout(resolve, 3000));
    if (revision !== animationRevision) return;
  }
  next = {...next, complete: true};
  history.replaceState(next, '', '#hundred-complete');
  await renderHundred(next);
}
const closedBoxImage = '<img src="jewelry-box-closed.png" alt="Closed light maple jewelry box, contents concealed" draggable="false">';
const motionDuration = ms => matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;
async function animateElements(elements, frames, duration) {
  await Promise.all(elements.map((element, index) => element.animate(
    typeof frames === 'function' ? frames(element, index) : frames,
    {duration: motionDuration(duration), easing: 'ease-in-out', fill: 'forwards'}
  ).finished.catch(() => {})));
}
async function closeAndMix(state) {
  let next = {...state, phase: 7, closed: false, mixed: false};
  history.pushState(next, '', '#closing-boxes');
  await renderHundred(next);
  const revision = animationRevision;
  const active = () => revision === animationRevision;
  const frame = graphics.getBoundingClientRect();
  const scale = frame.width / graphics.offsetWidth;
  const covers = [...graphics.querySelectorAll('.box-photo')].map(box => {
    const lid = document.createElement('img');
    lid.src = 'jewelry-box-closed.png'; lid.alt = ''; lid.className = 'box-cover';
    box.append(lid); return lid;
  });
  await Promise.all(covers.map(lid => lid.decode().catch(() => {})));
  if (!active()) return;
  await animateElements(covers, lid => {
    const target = lid.getBoundingClientRect();
    const dx = (frame.left + frame.width / 2 - target.left - target.width / 2) / scale;
    const dy = (frame.top + frame.height / 2 - target.top - target.height / 2) / scale;
    return [{transform: `translate(${dx}px, ${dy}px)`}, {transform: 'translate(0, 0)'}];
  }, 1000);
  if (!active()) return;
  next = {...next, closed: true}; history.replaceState(next, '', '#closed-boxes');
  // Remove card elements as well as covering them, so their identities stay concealed.
  for (const box of graphics.querySelectorAll('.box-photo')) box.innerHTML = closedBoxImage;
  graphics.setAttribute('aria-label', '100 identical closed boxes. The cards inside are concealed.');
  await new Promise(resolve => setTimeout(resolve, 1000));
  if (!active()) return;
  await mixClosedBoxes(next, revision);
}
async function mixClosedBoxes(state, revision) {
  let next = state;
  const active = () => revision === animationRevision;
  const frame = graphics.getBoundingClientRect();
  const scale = frame.width / graphics.offsetWidth;
  const boxes = [...graphics.querySelectorAll('.empty-box')];
  const destinations = shuffle(Array.from({length: 100}, (_, index) => index));
  const positions = boxes.map(box => box.getBoundingClientRect());
  await animateElements(boxes, [{opacity: 1}, {opacity: .35}], 300);
  if (!active()) return;
  await animateElements(boxes, (box, index) => {
    const from = positions[index], to = positions[destinations[index]];
    return [{transform: 'translate(0, 0)'}, {transform: `translate(${(to.left-from.left)/scale}px, ${(to.top-from.top)/scale}px)`}];
  }, 1500);
  if (!active()) return;
  const ordered = [], deal = [];
  boxes.forEach((box, index) => { ordered[destinations[index]] = box; deal[destinations[index]] = next.hundredDeal[index]; });
  for (const box of ordered) {
    for (const animation of box.getAnimations()) animation.cancel();
    box.style.opacity = '.35'; graphics.append(box);
  }
  await animateElements(ordered, [{opacity: .35}, {opacity: 1}], 300);
  if (!active()) return;
  for (const box of ordered) { box.getAnimations().forEach(animation => animation.cancel()); box.style.opacity = ''; }
  next = {...next, mixed: true, hundredDeal: deal};
  history.replaceState(next, '', state.trial === 'specific-card' ? '#specific-card-boxes' : '#mixed-boxes');
  enableBoxSelection();
}
function fitFamilyExplanation() {
  const panel = document.querySelector('#family-summary');
  if (!panel || panel.hidden) return;
  const copy = panel.querySelector('.family-explanation-copy');
  copy.style.transform = '';
  const raw = copy.getBoundingClientRect();
  const bounds = panel.getBoundingClientRect();
  const scale = stage.getBoundingClientRect().width / stage.offsetWidth;
  const available = bounds.height - 56 * scale;
  const shrink = Math.min(1, Math.max(0, available) / raw.height);
  const top = bounds.top + (bounds.height - raw.height * shrink) / 2;
  copy.style.transform = `translateY(${(top - raw.top) / scale}px) scale(${shrink})`;
}
function reviewAnswerFeedback(person, value) {
  const expected = person === 'Eleanor' ? 'quite-likely' : 'about-half';
  return value === expected ? "You're right!" : "That's not right.";
}
function startReviewQuestions(state) {
  const next = {...state,screen:'review',reviewAnswers:{}};
  history.pushState(next,'','#eleanor-and-mary-again');showScreen(next);
}
function scheduleFamilyExplanation(state) {
  const revision = animationRevision;
  setTimeout(()=>{
    if (revision !== animationRevision || history.state.screen !== 'review') return;
    const next = {...state,screen:'family-explanation'};
    history.pushState(next,'','#family-explanation');showScreen(next);
  },2000);
}
function startSpecificCardTrial(state) {
  const copy = document.querySelector('.lesson-copy');copy.style.transform = '';
  copy.insertBefore(document.querySelector('#continue'), document.querySelector('#box-answer-controls'));
  const next = {...state, phase:7, trial:'specific-card',closed:true,mixed:false,selectedBox:null,
    boxCombinations:[],choiceConfirmed:false,combinationSubmitted:false,specificCard:null,
    probabilityVisible:false,probabilityAnswer:null,probabilityChoice:null,probabilitySubmitted:false,impossibleEliminated:false,
    correctSelectionElimination:false,selectionDescribed:false,keptPossibleConfirmed:false,followupAnswers:{}};
  history.pushState(next,'','#specific-card-trial');renderHundred(next);
}
async function resumeSpecificCardMix(state, revision) {
  await new Promise(resolve=>setTimeout(resolve,1500));
  if (revision !== animationRevision) return;
  await mixClosedBoxes(state,revision);
}
function randomSpecificCard(contents, random = Math.random) {
  const rank = random() < .5 ? 'ace' : 'two';
  return {rank,suit:contents[rank]};
}
function enableBoxSelection() {
  const prompt = document.createElement('p');
  prompt.textContent = history.state.trial === 'specific-card' ? "Select a box and we’ll tell you about it." : "Select a box and we’ll tell you a little bit about it.";
  document.querySelector('#lesson-text').replaceChildren(prompt);
  [...graphics.querySelectorAll('.empty-box')].forEach((box, index) => {
    box.setAttribute('role', 'button'); box.tabIndex = 0;
    box.setAttribute('aria-label', `Select box ${index + 1}`);
    const select = () => selectBox(index, box.getBoundingClientRect());
    box.addEventListener('click', select);
    box.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(); }
    });
  });
}
function selectBox(index, origin) {
  const state = history.state;
  if (!state.mixed || state.phase !== 7) return;
  const contents = state.hundredDeal[index];
  const clueColor = contents.ace === contents.two ? (contents.ace === 'hearts' ? 'red' : 'blue') : (Math.random() < .5 ? 'red' : 'blue');
  const specificCard = state.trial === 'specific-card' ? randomSpecificCard(contents) : null;
  const next = {...state, phase: 8, selectedBox: index, clueColor, boxCombinations: [],specificCard,choiceConfirmed:false,combinationSubmitted:false};
  history.pushState(next, '', '#selected-box');
  renderSelectedBox(next, origin);
}
function renderSelectedBox(state, origin) {
  ++animationRevision;
  document.querySelector('#box-answer-controls')?.remove();
  graphics.classList.remove('hundred-boxes'); graphics.classList.add('single-box');
  graphics.setAttribute('aria-label', 'One enlarged closed box. Its cards are concealed.');
  graphics.innerHTML = `<div class="empty-box"><div class="box-photo">${closedBoxImage}</div></div>`;
  const text = document.querySelector('#lesson-text');
  text.replaceChildren();
  renderCombinationQuestion(state, false);
  document.querySelector('#continue').hidden = true;
  if (origin) {
    const box = graphics.querySelector('.empty-box');
    const target = box.getBoundingClientRect();
    const scale = graphics.getBoundingClientRect().width / graphics.offsetWidth;
    box.animate([
      {transform: `translate(${(origin.left + origin.width/2 - target.left - target.width/2)/scale}px, ${(origin.top + origin.height/2 - target.top - target.height/2)/scale}px) scale(${origin.width/target.width})`},
      {transform: 'translate(0, 0) scale(1)'}
    ], {duration: motionDuration(600), easing: 'ease-in-out'});
  }
  text.focus();
}
function renderAnsweredArray(state, origin) {
  const revision = ++animationRevision;
  document.querySelector('#box-answer-controls')?.remove();
  document.querySelector('#continue').hidden = true;
  document.querySelector('#continue').disabled = false;
  graphics.classList.remove('single-box'); graphics.classList.add('hundred-boxes');
  graphics.setAttribute('aria-label', `100 closed boxes. Box ${state.selectedBox + 1} is selected and outlined.`);
  graphics.innerHTML = Array.from({length:100}, (_, index) => `<div class="empty-box${index === state.selectedBox ? ' selected-box' : ''}"${index === state.selectedBox ? ' role="img" aria-label="Selected closed box"' : ''}><div class="box-photo">${closedBoxImage}</div></div>`).join('');
  if (state.probabilityVisible) {
    if (state.impossibleEliminated) {
      const {hint} = combinationFeedback(state);
      [...graphics.querySelectorAll('.empty-box')].forEach((box, index) => {
        const contents = state.hundredDeal[index];
        if (!matchesHint(state, contents)) {
          box.replaceChildren();box.classList.remove('selected-box');box.classList.add('eliminated-box');
          box.removeAttribute('role');box.removeAttribute('aria-label');box.setAttribute('aria-hidden','true');
        }
      });
      graphics.setAttribute('aria-label', `${state.hundredDeal.filter(box=>matchesHint(state,box)).length} closed boxes remain, each containing ${hintDescription(state)}.`);
    }
    renderOtherCardProbability(state);return;
  }
  const text = document.querySelector('#lesson-text');
  text.replaceChildren();
  document.querySelector('.lesson-copy').style.transform = '';
  const {hint} = combinationFeedback(state);
  text.classList.toggle('all-combinations-response', includesImpossibleCombination(state) || unselectedPossibleCombinations(state).length > 0);
  if (state.correctSelectionElimination || isPartialPossibleSelection(state)) {
    const discardedColor = hint === 'black' ? 'red' : 'black';
    const explanation = document.createElement('p');
    explanation.textContent = hasSpecificCardHint(state)
      ? `You didn’t select the boxes with ${describeCombinations(combinationOptions.filter(option=>!matchesHint(state,option)))}. That's right. Those boxes don't have ${hintDescription(state)} so we’ll get rid of them.`
      : `You didn’t select the box with a ${discardedColor} ace and a ${discardedColor} two. That's right – those boxes don't have a ${hint} card so your box can't be among them. Let's get rid of them.`;
    text.append(explanation);
    if (state.correctSelectionElimination || state.impossibleEliminated) {
      eliminateImpossibleCombination(state,revision);
    } else {
      history.replaceState({...history.state,selectionDescribed:true},'');
      document.querySelector('#continue').hidden = false;
    }
  } else {
  const reminder = document.createElement('p');
  const bold = document.createElement('strong');
  bold.textContent = `Reminder: your box contains ${hintDescription(state)}.`;
  reminder.append(bold);
  text.append(reminder);
  const describeSelection = () => {
    if (revision !== animationRevision) return;
    if (history.state?.phase === 9) history.replaceState({...history.state, selectionDescribed: true}, '');
    if (includesImpossibleCombination(state)) {
      const suit = hint === 'black' ? 'hearts' : 'spades';
      const explanation = document.createElement('p');
      const impossibleSelections = combinationOptions.filter(option=>(state.boxCombinations || []).includes(option.id) && !matchesHint(state,option));
      explanation.textContent = hasSpecificCardHint(state)
        ? `You said that your box might contain ${describeCombinations(impossibleSelections)}, but ${impossibleSelections.length === 1 ? 'that combination is impossible' : 'those combinations are impossible'} because your box contains ${hintDescription(state)}. So we’re going to eliminate all the boxes that don’t contain ${hintDescription(state)}.`
        : `You said that your box might contain the ace of ${suit} and the two of ${suit}, but that’s impossible because you know that it contains at least one ${hint} card. So we’re going to eliminate all the boxes with an ace of ${suit} and a two of ${suit}.`;
      explanation.setAttribute('role', 'status');text.append(explanation);
      if (state.impossibleEliminated) eliminateImpossibleCombination(state, revision);
      else document.querySelector('#continue').hidden = false;
    } else {
      describeUnselectedPossibleCombinations(state);
    }
    fitFollowupText();
  };
  if (state.selectionDescribed) describeSelection();
  else setTimeout(describeSelection, 1000);
  }
  if (origin) {
    const selected = graphics.querySelector('.selected-box');
    const target = selected.getBoundingClientRect();
    const scale = graphics.getBoundingClientRect().width / graphics.offsetWidth;
    selected.classList.add('zooming-box');
    const animation = selected.animate([
      {transform: `translate(${(origin.left + origin.width/2 - target.left - target.width/2)/scale}px, ${(origin.top + origin.height/2 - target.top - target.height/2)/scale}px) scale(${origin.width/target.width})`},
      {transform: 'translate(0, 0) scale(1)'}
    ], {duration: motionDuration(650), easing: 'ease-in-out'});
    const others = [...graphics.querySelectorAll('.empty-box:not(.selected-box)')];
    for (const box of others) box.animate([{opacity:0},{opacity:1}], {duration:motionDuration(650),easing:'ease-in-out'});
    animation.finished.catch(() => {}).then(() => selected.classList.remove('zooming-box'));
  }
  text.focus();
}
function otherCardProbabilityText(state) {
  const {hint, other} = combinationFeedback(state);
  if (hasSpecificCardHint(state)) {
    const groups = expectedCombinations(state).map(option => {
      const count = state.hundredDeal.filter(box=>box.ace === option.ace && box.two === option.two).length;
      return `${count} contain the ace of ${option.ace} and the two of ${option.two}`;
    });
    return `There are 50 boxes remaining. ${groups.join(', and ')}. Your box contains ${hintDescription(state)}. How likely is it that the other card is ${other}?`;
  }
  const combinations = hint === 'black'
    ? '25 of them contain a black ace and a black two, 25 contain a black ace and a red two, and 25 contain a red ace and a black two.'
    : '25 of them contain a red ace and a red two, 25 contain a black ace and a red two, and 25 contain a red ace and a black two.';
  return `There are 75 boxes remaining. ${combinations} Your box contains at least one ${hint} card. How likely is it that the other card is ${other}?`;
}
function renderOtherCardProbability(state) {
  const specific = hasSpecificCardHint(state);
  const submitted = !specific && !!state.probabilitySubmitted;
  const precedingSize = includesImpossibleCombination(state) || unselectedPossibleCombinations(state).length ? 22 : 26;
  document.querySelector('.lesson-copy').style.setProperty('--preceding-lesson-size', `${precedingSize}px`);
  ++animationRevision;
  document.querySelector('#box-answer-controls')?.remove();
  const proceed = document.querySelector('#continue');proceed.hidden = true;
  const text = document.querySelector('#lesson-text');
  text.classList.remove('all-combinations-response');text.replaceChildren();
  const paragraph = document.createElement('p');
  paragraph.textContent = submitted ? assessFollowup(state,'other-card',state.probabilityAnswer).message : otherCardProbabilityText(state);
  text.append(paragraph);
  const controls = document.createElement('div');controls.id = 'box-answer-controls';controls.className = 'followup-controls';
  const fieldset = document.createElement('fieldset');fieldset.disabled = submitted;
  const legend = document.createElement('legend');legend.className = 'sr-only';legend.textContent = 'Likelihood of the other card’s color';fieldset.append(legend);
  const status = document.createElement('p');status.className = 'answer-feedback';status.setAttribute('role','status');
  let submitButton;
  function showContinue() {
    proceed.hidden = false;proceed.disabled = false;
    proceed.textContent = specific ? 'What does all this have to do with Mary and Eleanor?' : 'Continue';
    document.querySelector('.lesson-copy').append(proceed);
  }
  if (submitted) {
    text.classList.add('probability-feedback-screen');
    document.querySelector('.lesson-copy').append(controls);
    showContinue();fitFollowupText();text.focus();return;
  }
  text.classList.remove('probability-feedback-screen');
  function feedback(answer) {
    const result = assessFollowup(state,'other-card',answer);
    status.textContent = result.message;status.dataset.correct = String(result.correct);
    showContinue();fitFollowupText();
  }
  for (const option of ['Not likely','About half','Quite likely']) {
    const label = document.createElement('label');
    const input = document.createElement('input');input.type = 'radio';input.name = 'other-card-probability';input.value = option;
    input.checked = (specific || submitted ? state.probabilityAnswer : state.probabilityChoice) === option;
    const caption = document.createElement('span');caption.textContent = option;label.append(input,caption);fieldset.append(label);
    input.addEventListener('change',()=>{
      if (fieldset.disabled) return;
      if (specific) {
        history.replaceState({...history.state,probabilityAnswer:option},'');feedback(option);
      } else {
        history.replaceState({...history.state,probabilityChoice:option},'');
        submitButton.disabled = false;
      }
    });
  }
  controls.append(fieldset);
  if (!specific) {
    const actions = document.createElement('div');actions.className = 'actions';
    submitButton = document.createElement('button');submitButton.type = 'button';
    submitButton.textContent = submitted ? 'Submitted' : 'Submit';
    submitButton.disabled = submitted || !state.probabilityChoice;
    submitButton.addEventListener('click',()=>{
      if (fieldset.disabled) return;
      const chosen = fieldset.querySelector('input:checked');if (!chosen) return;
      fieldset.disabled = true;submitButton.disabled = true;
      const next = {...history.state,probabilityAnswer:chosen.value,probabilitySubmitted:true};
      history.replaceState(next,'');renderOtherCardProbability(next);
    });
    actions.append(submitButton);controls.append(actions);
  }
  controls.append(status);document.querySelector('.lesson-copy').append(controls);
  if (specific && state.probabilityAnswer) feedback(state.probabilityAnswer);
  else if (submitted) showContinue();
  fitFollowupText();text.focus();
}
function unselectedPossibleCombinations(state) {
  return expectedCombinations(state).filter(option=>!(state.boxCombinations || []).includes(option.id));
}
function isPartialPossibleSelection(state) {
  return !includesImpossibleCombination(state) && unselectedPossibleCombinations(state).length > 0;
}
function describeUnselectedPossibleCombinations(state) {
  const missing = unselectedPossibleCombinations(state);
  if (!missing.length) {
    document.querySelector('#continue').hidden = false;
    document.querySelector('#continue').disabled = false;
    return;
  }
  if (document.querySelector('#omitted-combinations')) return;
  const {hint} = combinationFeedback(state);
  const description = describeCombinations(missing);
  const clue = hasSpecificCardHint(state) ? hintDescription(state) : `a ${hint} card`;
  const paragraph = document.createElement('p');paragraph.id = 'omitted-combinations';
  paragraph.textContent = isPartialPossibleSelection(state) && state.impossibleEliminated
    ? `But you didn’t select all the boxes that contain ${clue}. In particular, you didn’t select ${description}, but those boxes contain ${clue} so we’re going to keep them.`
    : `You didn’t select ${description}, but those boxes contain ${clue} so we’re going to keep them.`;
  paragraph.setAttribute('role', 'status');
  document.querySelector('#lesson-text').append(paragraph);
  const button = document.querySelector('#continue');
  button.hidden = !!state.keptPossibleConfirmed;button.disabled = false;
  fitFollowupText();
}
function includesImpossibleCombination(state) {
  return combinationOptions.some(option=>(state.boxCombinations || []).includes(option.id) && !matchesHint(state,option));
}
async function eliminateImpossibleCombination(state, revision) {
  const {hint} = combinationFeedback(state);
  const boxes = [...graphics.querySelectorAll('.empty-box')];
  const excluded = shuffle(boxes.filter((box, index) => {
    const contents = state.hundredDeal[index];
    return !matchesHint(state, contents);
  }));
  function removeBox(box, animate) {
    box.replaceChildren();box.classList.remove('selected-box');box.classList.add('eliminated-box');
    box.removeAttribute('role');box.removeAttribute('aria-label');box.setAttribute('aria-hidden', 'true');
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const smoke = document.createElement('span');smoke.className = 'smoke-puff';box.append(smoke);
      smoke.animate([
        {opacity:0,transform:'scale(.2)'},
        {opacity:.85,transform:'scale(1)',offset:.3},
        {opacity:0,transform:'translateY(-10px) scale(1.7)'}
      ], {duration:550,easing:'ease-out'}).finished.catch(() => {}).then(() => smoke.remove());
    }
  }
  if (state.impossibleEliminated) {
    excluded.forEach(box => removeBox(box, false));
  } else {
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (revision !== animationRevision) return;
    for (let i = 0; i < excluded.length; i++) {
      if (revision !== animationRevision) return;
      removeBox(excluded[i], true);playSoftPop();
      if (i < excluded.length - 1) await new Promise(resolve => setTimeout(resolve, excluded.length === 50 ? 125 : 250));
    }
    await new Promise(resolve => setTimeout(resolve, 550));
    if (revision !== animationRevision) return;
    history.replaceState({...history.state, impossibleEliminated: true}, '');
  }
  graphics.setAttribute('aria-label', `${boxes.length - excluded.length} closed boxes remain. All contain ${hintDescription(state)}. ${excluded.length} incompatible boxes were eliminated.`);
  document.querySelector('#continue').hidden = true;
  describeUnselectedPossibleCombinations(history.state);
}
let popAudio;
function preparePopAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    popAudio ||= new Audio();
    if (popAudio.state === 'suspended') return popAudio.resume().catch(() => {});
  } catch {} // Visual feedback remains available when audio is unavailable.
}
function playSoftPop() {
  if (!popAudio || popAudio.state !== 'running') return;
  const time = popAudio.currentTime;
  const oscillator = popAudio.createOscillator();
  const gain = popAudio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(420, time);
  oscillator.frequency.exponentialRampToValueAtTime(90, time + .075);
  gain.gain.setValueAtTime(.0001, time);
  gain.gain.exponentialRampToValueAtTime(.12, time + .004);
  gain.gain.exponentialRampToValueAtTime(.0001, time + .11);
  oscillator.connect(gain); gain.connect(popAudio.destination);
  oscillator.start(time); oscillator.stop(time + .12);
  oscillator.onended = () => {oscillator.disconnect();gain.disconnect();};
}
async function filterSubmittedBoxes(state, animate, revision) {
  const selected = new Set(state.boxCombinations || []);
  const boxes = [...graphics.querySelectorAll('.empty-box')];
  const excluded = boxes.filter((box, index) => {
    const contents = state.hundredDeal[index];
    const key = `${contents.ace === 'hearts' ? 'red' : 'blue'}-${contents.two === 'hearts' ? 'red' : 'blue'}`;
    return !selected.has(key);
  });
  if (!excluded.length) { renderCombinationFeedback(state); return; }
  if (animate) await new Promise(resolve => setTimeout(resolve, 500));
  if (revision !== animationRevision) return;
  if (animate) playSoftPop();
  for (const box of excluded) {
    box.classList.remove('selected-box');
    box.removeAttribute('role');box.removeAttribute('aria-label');
    box.setAttribute('aria-hidden', 'true');
    box.replaceChildren();
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const smoke = document.createElement('span');smoke.className = 'smoke-puff';box.append(smoke);
      const puff = smoke.animate([
        {opacity:0,transform:'scale(.2)'},
        {opacity:.85,transform:'scale(1)',offset:.3},
        {opacity:0,transform:'translateY(-10px) scale(1.7)'}
      ], {duration:550,easing:'ease-out'});
      puff.finished.catch(() => {}).then(() => smoke.remove());
    }
    box.classList.add('eliminated-box');
  }
  graphics.setAttribute('aria-label', `${boxes.length - excluded.length} closed boxes remain, matching your selected combinations. Empty spaces mark eliminated boxes.`);
  if (animate) await new Promise(resolve => setTimeout(resolve, 550));
  if (revision === animationRevision) renderCombinationFeedback(state);
}
const combinationOptions = [
  {id:'blue-blue', ace:'spades', two:'spades', label:'Black ace · Black two', cardLabel:'Ace of spades, two of spades'},
  {id:'blue-red', ace:'spades', two:'hearts', label:'Black ace · Red two', cardLabel:'Ace of spades two of hearts'},
  {id:'red-blue', ace:'hearts', two:'spades', label:'Red ace · Black two', cardLabel:'Ace of hearts, two of spades'},
  {id:'red-red', ace:'hearts', two:'hearts', label:'Red ace · Red two', cardLabel:'Ace of hearts, two of hearts'}
];
function renderCombinationQuestion(state, submitted) {
  const contents = state.hundredDeal[state.selectedBox];
  const color = state.clueColor || (contents.ace === 'hearts' || contents.two === 'hearts' ? 'red' : 'blue');
  const text = document.querySelector('#lesson-text');
  text.replaceChildren();
  const clue = state.trial === 'specific-card' && state.specificCard
    ? `That box contains the ${state.specificCard.rank} of ${state.specificCard.suit}.`
    : `That box contains at least one ${color === 'blue' ? 'black' : color} card, maybe two.`;
  for (const line of [clue, 'Of the combinations below, which ones are possible for this box? Select all the ones that you think are possible and then click Submit.']) {
    const p = document.createElement('p'); p.textContent = line; text.append(p);
  }
  const controls = document.createElement('div'); controls.id = 'box-answer-controls';
  controls.innerHTML = '<fieldset class="combination-options"><legend class="sr-only">Possible card combinations, select all that apply</legend></fieldset><div class="actions"><button type="button" disabled>Submit</button><span role="status"></span></div>';
  const fieldset = controls.querySelector('fieldset');
  const choices = state.boxCombinations || [];
  for (const option of combinationOptions) {
    const label = document.createElement('label'); label.className = 'combination-choice';
    const optionLabel = state.trial === 'specific-card' ? option.cardLabel : option.label;
    label.innerHTML = `<input type="checkbox" value="${option.id}" aria-label="${optionLabel}" ${choices.includes(option.id) ? 'checked' : ''}><span class="choice-box"><span class="box-photo"><img src="jewelry-box-light.png" alt="" draggable="false"></span><span class="choice-label">${optionLabel}</span></span>`;
    const photo = label.querySelector('.box-photo');
    for (const [rank,suit] of [['A',option.ace],['2',option.two]]) photo.append(makeCard(rank,suit));
    fieldset.append(label);
  }
  document.querySelector('.lesson-copy').append(controls);
  const button = controls.querySelector('button');
  submitted = submitted || !!state.combinationSubmitted;
  fieldset.disabled = submitted;
  button.disabled = submitted || choices.length === 0;
  if (submitted) {button.textContent = 'Submitted';controls.querySelector('[role="status"]').textContent = 'Answer recorded';}
  function confirmCorrectSelection(current) {
    fieldset.disabled = true;button.disabled = true;
    const actions = controls.querySelector('.actions');actions.classList.add('correct-selection-confirmation');
    controls.querySelector('[role="status"]').textContent = "That's right!";
    if (controls.querySelector('.correct-selection-continue')) return;
    const proceed = document.createElement('button');proceed.type = 'button';proceed.textContent = 'Continue';
    proceed.className = 'correct-selection-continue';
    proceed.addEventListener('click',()=>{
      preparePopAudio();
      const origin = graphics.querySelector('.empty-box').getBoundingClientRect();
      const next = {...history.state,phase:9,correctSelectionElimination:true,selectionDescribed:true};
      history.pushState(next,'','#discard-impossible-boxes');renderAnsweredArray(next,origin);
    });
    actions.append(proceed);
  }
  if (state.choiceConfirmed) confirmCorrectSelection(state);

  controls.addEventListener('change', () => {
    if (fieldset.disabled) return;
    const selected = [...controls.querySelectorAll('input:checked')].map(input => input.value);
    history.replaceState({...history.state, clueColor: color, boxCombinations: selected}, '');
    button.disabled = selected.length === 0;
  });
  button.addEventListener('click', () => {
    if (fieldset.disabled) return;
    const selected = [...controls.querySelectorAll('input:checked')].map(input => input.value);
    if (!selected.length) return;
    fieldset.disabled = true;button.disabled = true;button.textContent = 'Submitted';
    history.replaceState({...history.state,boxCombinations:selected,combinationSubmitted:true}, '');
    const origin = graphics.querySelector('.empty-box').getBoundingClientRect();
    preparePopAudio();
    const next = {...history.state, phase:9, clueColor:color, boxCombinations:selected, followupAnswers:{}};
    if (combinationFeedback(next).correct) {
      const confirmed = {...next,phase:8,choiceConfirmed:true};
      history.replaceState(confirmed,'');confirmCorrectSelection(confirmed);return;
    }
    history.pushState(next, '', '#answered-box');renderAnsweredArray(next, origin);
  });
}
function hasSpecificCardHint(state) {
  return state.trial === 'specific-card' && !!state.specificCard;
}
function matchesHint(state, box) {
  if (hasSpecificCardHint(state)) return box[state.specificCard.rank] === state.specificCard.suit;
  const contents = state.hundredDeal[state.selectedBox];
  const color = state.clueColor || (contents.ace === 'hearts' || contents.two === 'hearts' ? 'red' : 'blue');
  const suit = color === 'red' ? 'hearts' : 'spades';
  return box.ace === suit || box.two === suit;
}
function expectedCombinations(state) {
  return combinationOptions.filter(option => matchesHint(state,option));
}
function hintDescription(state) {
  if (hasSpecificCardHint(state)) return `the ${state.specificCard.rank} of ${state.specificCard.suit}`;
  return `at least one ${combinationFeedback(state).hint} card`;
}
function describeCombinations(options) {
  const names = options.map(option=>`the ace of ${option.ace} and the two of ${option.two}`);
  return names.length <= 2 ? names.join(' or ') : `${names.slice(0,-1).join(', ')}, or ${names.at(-1)}`;
}
function combinationFeedback(state) {
  const contents = state.hundredDeal[state.selectedBox];
  const color = hasSpecificCardHint(state) ? (state.specificCard.suit === 'hearts' ? 'red' : 'blue')
    : state.clueColor || (contents.ace === 'hearts' || contents.two === 'hearts' ? 'red' : 'blue');
  const hint = color === 'red' ? 'red' : 'black';
  const selected = new Set(state.boxCombinations || []);
  const expected = expectedCombinations(state).map(option=>option.id);
  const correct = selected.size === expected.length && expected.every(id=>selected.has(id));
  return {hint,other:hint === 'red' ? 'black' : 'red',correct,discarded:combinationOptions.filter(option=>!selected.has(option.id))};
}
function fitFollowupText() {
  const copy = document.querySelector('.lesson-copy');
  if (!copy) return;
  copy.style.transform = '';
  if (!copy.querySelector('.followup-controls, #lesson-text.all-combinations-response')) return;
  const panel = copy.parentElement;
  const raw = copy.getBoundingClientRect();
  const bounds = panel.getBoundingClientRect();
  const scale = stage.getBoundingClientRect().width / stage.offsetWidth;
  const available = bounds.height - 32 * scale;
  const shrink = Math.min(1, available / raw.height);
  const top = bounds.top + (bounds.height - raw.height * shrink) / 2;
  copy.style.transformOrigin = 'top center';
  copy.style.transform = `translateY(${(top - raw.top) / scale}px) scale(${shrink})`;
}
function assessFollowup(state, key, answer) {
  const {hint, other} = combinationFeedback(state);
  if (key === 'other-card') {
    if (hasSpecificCardHint(state)) {
      const correct = answer === 'About half';
      return {correct,message:`${correct ? 'You’re right!' : 'No, that’s not right.'} 25 of the remaining 50 boxes have a red card and a black card. The other 25 have two ${hint} cards. So it’s 1/2 likely that the other card is ${other}.`};
    }
    const correct = answer === 'Quite likely';
    const explanation = `50 of the remaining boxes have a red card and a black card. Only 25 of them have two ${hint} cards. So it’s 2/3 likely that the other card is ${other}.`;
    return {correct, message: `${correct ? 'You’re right!' : 'No, that’s not right.'} ${explanation}`};
  }
  const selected = new Set(state.boxCombinations || []);
  const boxes = state.hundredDeal.filter(box => {
    const id = `${box.ace === 'hearts' ? 'red' : 'blue'}-${box.two === 'hearts' ? 'red' : 'blue'}`;
    return key === 'remaining-all' ? selected.has(id) : !selected.has(id);
  });
  const suit = hint === 'red' ? 'hearts' : 'spades';
  const matching = boxes.filter(box => box.ace === suit || box.two === suit).length;
  const expected = key === 'remaining-all' ? matching === boxes.length : matching > 0;
  if ((answer === 'Yes') === expected) return {correct:true,message:"That's right!"};
  if (key === 'remaining-all') return {correct:false,message: expected
    ? `No, all ${boxes.length} of the boxes you selected contain at least one ${hint} card.`
    : `No, ${boxes.length - matching} of the boxes you selected don't contain a ${hint} card.`};
  return {correct:false,message: matching
    ? `No, ${matching} of the boxes you discarded contain at least one ${hint} card.`
    : boxes.length ? `No, ${boxes.length} of the boxes you discarded don't contain a ${hint} card.` : 'No, no boxes were discarded.'};
}
function renderCombinationFeedback(state) {
  const {hint, other, discarded} = combinationFeedback(state);
  document.querySelector('#box-answer-controls')?.remove();
  const text = document.querySelector('#lesson-text'); text.replaceChildren();
  const controls = document.createElement('div'); controls.id = 'box-answer-controls';
  controls.className = 'followup-controls';
  const appendParagraph = (parent, copy) => {const p = document.createElement('p');p.textContent = copy;parent.append(p);};
  function addQuestion(parent, key, question, options) {
    const section = document.createElement('section');section.className = 'followup-question';section.dataset.question = key;
    const heading = document.createElement('p');heading.textContent = question;section.append(heading);
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');legend.className = 'sr-only';legend.textContent = question;fieldset.append(legend);
    const saved = state.followupAnswers?.[key];
    for (const option of options) {
      const label = document.createElement('label');
      const input = document.createElement('input');input.type = 'radio';input.name = key;input.value = option;
      input.checked = saved === option;
      const span = document.createElement('span');span.textContent = option;label.append(input,span);fieldset.append(label);
    }
    const actions = document.createElement('div');actions.className = 'actions';
    const button = document.createElement('button');button.type = 'button';button.textContent = 'Submit';button.disabled = !saved;
    const status = document.createElement('p');status.className = 'answer-feedback';status.setAttribute('role','status');
    actions.append(button);
    const probability = key === 'other-card';
    button.hidden = probability;
    function display(value) {
      const result = assessFollowup(history.state, key, value);
      status.textContent = result.message;status.dataset.correct = String(result.correct);
      fieldset.disabled = !probability;
      button.disabled = true;
      button.textContent = probability && !result.correct ? 'Submit' : 'Submitted';
      return result;
    }
    function submit() {
      if (fieldset.disabled) return;
      const chosen = fieldset.querySelector('input:checked');if (!chosen) return;
      history.replaceState({...history.state,followupAnswers:{...history.state.followupAnswers,[key]:chosen.value}},'');
      display(chosen.value);
      maybeAddProbability(history.state);
      fitFollowupText();
    }
    fieldset.addEventListener('change',()=>{
      if (fieldset.disabled) return;
      if (probability) submit();
      else button.disabled = !fieldset.querySelector('input:checked');
    });
    button.addEventListener('click',submit);
    section.append(fieldset,actions,status);parent.append(section);
    if (saved) display(saved);
  }
  function maybeAddProbability(current) {
    if (controls.querySelector('[data-question="other-card"]')) return;
    const responses = current.followupAnswers || {};
    if (!responses['remaining-all'] || !responses['discarded-match']) return;
    if (!assessFollowup(current,'remaining-all',responses['remaining-all']).correct ||
        !assessFollowup(current,'discarded-match',responses['discarded-match']).correct) return;
    addQuestion(controls,'other-card',`How likely is it that the other card in your box is ${other}?`,['Not likely','About half','Quite likely']);
  }

    const selectedOptions = combinationOptions.filter(option => (state.boxCombinations || []).includes(option.id));
    const groups = selectedOptions.map(option => ({
      count: state.hundredDeal.filter(box => box.ace === option.ace && box.two === option.two).length,
      description: `a ${option.ace === 'hearts' ? 'red' : 'black'} ace and a ${option.two === 'hearts' ? 'red' : 'black'} two`
    }));
    appendParagraph(text, `Remember, your box contains at least one ${hint} card.`);
    const total = groups.reduce((sum, group) => sum + group.count, 0);
    let remainingDistribution;
    if (groups.length === 1) {
      remainingDistribution = `All of them have ${groups[0].description}.`;
    } else {
      const descriptions = groups.map((group, index) => `${group.count}${index === 0 ? ' of them' : ''} have ${group.description}`);
      const last = descriptions.pop();
      remainingDistribution = `${descriptions.join(', ')}, and ${last}.`;
    }
    addQuestion(controls,'remaining-all',`The boxes you selected remain in the array. There are ${total} of them. ${remainingDistribution} Do all of these boxes contain a ${hint} card?`,['Yes','No']);
    const discardedGroups = discarded.map(option => ({
      count: state.hundredDeal.filter(box => box.ace === option.ace && box.two === option.two).length,
      description: `a ${option.ace === 'hearts' ? 'red' : 'black'} ace and a ${option.two === 'hearts' ? 'red' : 'black'} two`
    }));
    const discardedTotal = discardedGroups.reduce((sum, group) => sum + group.count, 0);
    let distribution = `We discarded ${discardedTotal} boxes that you didn’t select.`;
    if (discardedGroups.length === 1) distribution += ` All of them have ${discardedGroups[0].description}.`;
    else if (discardedGroups.length > 1) {
      const descriptions = discardedGroups.map(group => `${group.count} have ${group.description}`);
      const last = descriptions.pop();
      distribution += ` ${descriptions.join(', ')}, and ${last}.`;
    }
    addQuestion(controls,'discarded-match',`${distribution} Do any of those discarded boxes contain a ${hint} card?`,['Yes','No']);
  document.querySelector('.lesson-copy').append(controls);
  maybeAddProbability(state);
  fitFollowupText();
  text.focus();
}
showScreen(initialScreen);
resetOpeningAnswers();
