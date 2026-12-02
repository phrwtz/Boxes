// Exercise the real event handlers with a minimal DOM; no browser packages needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../docs/app.js'), 'utf8');
function between(start, end, from = 0) {
  const a = source.indexOf(start, from);
  assert(a >= 0, start);
  const b = source.indexOf(end, a + start.length);
  assert(b >= 0, end);
  return source.slice(a + start.length, b);
}
function historyFor(state) {
  return {state, pushes: 0, replaceState(next) { this.state = next; }, pushState(next) { this.state = next; this.pushes++; }};
}
const formBody = between("form.addEventListener('submit', (event) => {", '\n  });\n}\n\n// One shuffled');
for (const screen of ['questions', 'review']) {
  const selected = {value: 'not-likely', nextElementSibling: {textContent: 'Not likely'}};
  const fields = {fieldset: {disabled: false}, button: {disabled: false}, '.status': {}};
  const form = {dataset: {person: 'Eleanor'}, querySelector(key) { return key === 'input:checked' ? selected : fields[key]; }};
  const history = historyFor({screen});
  const answers = {};
  const submit = new Function('event', 'form', 'answers', 'history', 'showScreen', 'window', formBody);
  submit({preventDefault() {}}, form, answers, history, () => {}, {});
  assert.equal(fields.fieldset.disabled, true);
  assert.equal(fields.button.disabled, true);
  assert.equal(answers.Eleanor.submitted, true);
  selected.value = 'quite-likely';
  submit({preventDefault() {}}, form, answers, history, () => {}, {});
  assert.equal(answers.Eleanor.value, 'not-likely', 'a second submission cannot overwrite the answer');
  assert.equal((screen === 'review' ? history.state.reviewAnswers : history.state.answers).Eleanor.submitted, true);
}
const comboStart = source.indexOf('function renderCombinationQuestion(');
const comboBody = between("button.addEventListener('click', () => {", '\n  });\n}\nfunction hasSpecificCardHint', comboStart);
for (const correct of [false, true]) {
  const checkbox = {value: 'red-red'};
  const controls = {querySelectorAll: () => [checkbox]};
  const fieldset = {disabled: false}, button = {disabled: false};
  const history = historyFor({phase: 8, boxCombinations: []});
  const graphics = {querySelector: () => ({getBoundingClientRect: () => ({})})};
  let confirmed = 0, rendered = 0;
  const submit = new Function('fieldset', 'controls', 'button', 'history', 'graphics', 'preparePopAudio', 'color', 'combinationFeedback', 'confirmCorrectSelection', 'renderAnsweredArray', comboBody);
  const args = [fieldset, controls, button, history, graphics, () => {}, 'red', () => ({correct}), () => confirmed++, () => rendered++];
  submit(...args);
  assert.equal(fieldset.disabled, true);
  assert.equal(button.disabled, true);
  assert.equal(history.state.combinationSubmitted, true);
  assert.deepEqual(history.state.boxCombinations, ['red-red']);
  checkbox.value = 'blue-blue';
  submit(...args);
  assert.deepEqual(history.state.boxCombinations, ['red-red']);
  assert.equal(confirmed + rendered, 1, 'only the first submission advances the activity');
}
const displayBody = between('    function display(value) {', '\n    function submit() {', source.indexOf('function renderCombinationFeedback('));
// The extracted span ends with display's closing brace.
const displaySource = 'function display(value) {' + displayBody + '; return display;';
for (const correct of [false, true]) {
  const selected = {checked: true};
  const fieldset = {disabled: false, querySelectorAll: () => [selected]}, button = {};
  const status = {dataset: {}};
  const display = new Function('assessFollowup', 'history', 'key', 'status', 'fieldset', 'button', 'probability', displaySource)(
    () => ({correct, message: correct ? "That's right!" : 'No, that is not right.'}), historyFor({}), 'remaining-all', status, fieldset, button, false);
  display('Yes');
  assert.equal(fieldset.disabled, true, 'Yes/No answers lock even when wrong');
  assert.equal(button.disabled, true);
  assert.equal(button.textContent, 'Submitted');
  assert.equal(selected.checked, true, 'the submitted answer remains visible');
}
const restoreBody = between("  const button = controls.querySelector('button');", '  function confirmCorrectSelection(', comboStart);
const fieldset = {}, button = {}, status = {};
const controls = {querySelector: () => status};
new Function('state', 'submitted', 'fieldset', 'button', 'choices', 'controls', restoreBody)(
  {combinationSubmitted: true}, false, fieldset, button, ['red-red'], controls);
assert.equal(fieldset.disabled, true, 'Back/reload restores the submitted lock');
assert.equal(button.disabled, true);
console.log('Passed: initial/review submissions, correct/incorrect combinations, wrong Yes/No answers, resubmission guards, and history restoration.');


// Exercise the probability renderer through selection, submission, and restoration.
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.listeners = {}; this.dataset = {}; this.attributes = {}; this.disabled = false; this.checked = false; this.style = {setProperty() {}}; this.classList = {remove() {}, add() {}}; }
  append(...items) { for (const item of items) { item.remove(); item.parent = this; this.children.push(item); } }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; } }
  replaceChildren(...items) { for (const child of this.children) child.parent = null; this.children = []; this.append(...items); }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(event, fn) { this.listeners[event] = fn; }
  focus() {}
  all() { return this.children.flatMap(child => [child, ...child.all()]); }
  querySelector(selector) { return this.all().find(child => selector.startsWith('#') ? child.id === selector.slice(1) : selector === 'input:checked' ? child.tag === 'input' && child.checked : child.tag === selector); }
}
const probabilitySource = source.slice(source.indexOf('function renderOtherCardProbability('), source.indexOf('function unselectedPossibleCombinations('));
function probabilityWorld(specific, state = {}) {
  const copy = new Element('div'), text = new Element('div'), proceed = new Element('button');
  copy.append(text, proceed);
  const document = {createElement: tag => new Element(tag), querySelector: selector => selector === '.lesson-copy' ? copy : selector === '#lesson-text' ? text : selector === '#continue' ? proceed : copy.querySelector(selector)};
  const history = historyFor(state); let assessments = 0;
  const render = new Function('document', 'history', 'includesImpossibleCombination', 'unselectedPossibleCombinations', 'hasSpecificCardHint', 'animationRevision', 'assessFollowup', 'otherCardProbabilityText', 'fitFollowupText', probabilitySource + ';return renderOtherCardProbability;')(
    document, history, () => false, () => [], () => specific, 0,
    (_, key, answer) => { assessments++; return {correct: answer === 'Quite likely', message: 'Feedback: ' + answer}; },
    () => 'The question', () => {});
  render(state);
  return {copy, text, proceed, history, render, assessments: () => assessments,
    fieldset: () => copy.querySelector('fieldset'), submit: () => copy.querySelector('#box-answer-controls').querySelector('button'),
    choose(answer) { const inputs = this.fieldset().all().filter(el => el.tag === 'input'); for (const input of inputs) input.checked = input.value === answer; inputs.find(input => input.value === answer).listeners.change(); }};
}
for (const finalAnswer of ['Not likely', 'About half', 'Quite likely']) {
  const world = probabilityWorld(false);
  assert(world.fieldset().all().filter(el => el.tag === 'input').every(input => !input.checked));
  assert.equal(world.submit().disabled, true);
  assert.equal(world.proceed.hidden, true);
  world.choose('Quite likely'); world.choose('Not likely'); world.choose(finalAnswer);
  assert.equal(world.fieldset().disabled, false);
  assert.equal(world.submit().disabled, false);
  assert.equal(world.assessments(), 0, 'choosing or changing an answer must not reveal feedback');
  assert.equal(world.text.children[0].textContent, 'The question');
  assert.equal(world.proceed.hidden, true);
  const originalSubmit = world.submit();
  originalSubmit.listeners.click();
  assert.equal(world.history.state.probabilityAnswer, finalAnswer);
  assert.equal(world.history.state.probabilitySubmitted, true);
  assert.equal(world.fieldset(), undefined, 'feedback screen removes answer choices');
  assert.equal(world.submit(), undefined, 'feedback screen removes Submit');
  assert.equal(world.text.children[0].textContent, 'Feedback: ' + finalAnswer);
  assert.equal(world.proceed.hidden, false);
  const assessed = world.assessments(); originalSubmit.listeners.click();
  assert.equal(world.assessments(), assessed, 'resubmission must have no effect');
  world.render(world.history.state);
  assert.equal(world.fieldset(), undefined, 'restored feedback does not bring back answer choices');
  assert.equal(world.submit(), undefined);
  assert.equal(world.copy.all().filter(el=>el.tag==='button').length,1,'only Continue remains');
}
const namedCard = probabilityWorld(true);
assert.equal(namedCard.submit(), undefined, 'the exact-card question still uses immediate feedback');
for (const answer of ['Quite likely', 'Not likely', 'About half']) {
  namedCard.choose(answer); assert.equal(namedCard.fieldset().disabled, false);
}
assert.equal(namedCard.assessments(), 3);
console.log('Passed: color probability requires Submit, allows changes without feedback beforehand, locks afterward, restores correctly, and leaves named-card behavior unchanged.');
