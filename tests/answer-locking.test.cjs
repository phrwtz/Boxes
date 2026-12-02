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

// Probability questions show feedback on selection and have Continue, not Submit.
// Neither right nor wrong feedback should disable their answer choices.
const probabilityStart = source.indexOf('function renderOtherCardProbability(');
const feedbackBody = between('  function feedback(answer) {', "  for (const option of ['Not likely'", probabilityStart);
const feedbackSource = 'function feedback(answer) {' + feedbackBody + '; return feedback;';
for (const correct of [false, true]) {
  const fieldset = {disabled: false}, status = {dataset: {}}, proceed = {};
  const document = {querySelector: key => key === '#continue' ? proceed : {append() {}}};
  const feedback = new Function('assessFollowup', 'state', 'status', 'fieldset', 'document', 'hasSpecificCardHint', 'fitFollowupText', feedbackSource)(
    () => ({correct, message: 'Feedback'}), {}, status, fieldset, document, () => false, () => {});
  feedback('Quite likely');
  assert.equal(fieldset.disabled, false, 'Continue-only questions stay editable for correct and incorrect answers');
  assert.equal(proceed.disabled, false);
  assert.equal(proceed.hidden, false);
}
console.log('Passed: probability choices remain editable after either right or wrong feedback.');
