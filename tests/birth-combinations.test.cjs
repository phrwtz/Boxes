const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../docs/app.js'), 'utf8');
const sequence = source.slice(source.indexOf('const familyBirthCombinations ='), source.indexOf('async function renderHundredBirths('));
function setup(complete = false) {
  const flights = [], timers = [], paragraphs = [], boxes = Array.from({length:4}, () => ({cards:[], append(card) { this.cards.push(card); }}));
  const button = {};
  const bounds = () => ({left:0, top:0, width:700, height:700});
  const classes = () => ({add(){}, remove(){}});
  const text = {replaceChildren(p) { paragraphs.splice(0, paragraphs.length, p); }, append(p) { paragraphs.push(p); }};
  const graphics = {classList:classes(), setAttribute(){}, querySelectorAll:()=>boxes, getBoundingClientRect:bounds, offsetWidth:700};
  const history = {state:{phase:2, familyBirthsComplete:complete}, replaceState(state) { this.state = state; }};
  const context = vm.createContext({animationRevision:1, history, graphics, matchMedia:()=>({matches:false}), setTimeout(resolve, ms) { timers.push({resolve, ms}); }, document:{querySelector(selector) { return selector === '#lesson-text' ? text : selector === '#continue' ? button : null; }, createElement() {return {textContent:'', classList:classes(), setAttribute(){}, getBoundingClientRect:bounds, animate(frames, options) { return {finished:new Promise(resolve=>flights.push({resolve, options, frames}))}; }} }} });
  vm.runInContext(sequence, context);
  const result = vm.runInContext('renderFamilyBirthCombinations(history.state)', context);
  return {context, result, flights, timers, paragraphs, boxes, button, history};
}
const flush = () => new Promise(resolve=>setImmediate(resolve));
(async () => {
  const world = setup();
  assert.equal(world.button.hidden, true);
  assert.equal(world.boxes.flatMap(b=>b.cards).length, 0);
  assert.equal(world.timers[0].ms, 3000);
  world.timers[0].resolve(); await flush();
  for (let i=0; i<8; i++) {
    assert.equal(world.flights.length, i+1, 'only one flight may start at a time');
    assert.equal(world.flights[i].options.duration, 1000);
    assert.equal(world.button.hidden, true, 'Continue stays hidden through the last flight');
    assert.equal(world.paragraphs.length, 2+Math.floor(i/2));
    world.flights[i].resolve(); await flush();
    if (i < 7) {
      const pause = world.timers.at(-1);
      assert.equal(pause.ms, i % 2 === 0 ? 1000 : 2000);
      assert.equal(world.flights.length, i+1, 'the next card waits for the reading pause');
      assert.equal(world.paragraphs.length, 2+Math.floor(i/2), 'text waits with its card');
      pause.resolve(); await flush();
    }
  }
  await world.result;
  assert.equal(world.button.hidden, false);
  assert.equal(world.button.disabled, false);
  assert.equal(world.history.state.familyBirthsComplete, true);
  const genders = world.boxes.map(b=>b.cards.map(c=>c.className.includes('girl-announcement')?'girl':'boy'));
  assert.deepEqual(genders, [['girl','girl'],['girl','boy'],['boy','girl'],['boy','boy']]);
  assert.deepEqual(world.paragraphs.slice(1, 5).map(p=>p.textContent), [
    'The first child is a girl and the second child is a girl OR',
    'the first child is a girl and the second child is a boy OR',
    'the first child is a boy and the second child is a girl OR',
    'the first child is a boy and the second child is a boy.'
  ]);
  assert.equal(world.paragraphs[5].textContent, "The first baby's card goes on the left and the second baby's goes on the right. so the left card belongs to the oldest and the right card belongs to the youngest.");
  const restored = setup(true); await restored.result;
  assert.equal(restored.paragraphs[5].textContent, world.paragraphs[5].textContent);
  assert.equal(restored.flights.length, 0);
  assert.equal(restored.boxes.flatMap(b=>b.cards).length, 8);
  assert.equal(restored.button.hidden, false);
  const cancelled = setup(); cancelled.context.animationRevision++;
  cancelled.timers[0].resolve(); await cancelled.result;
  assert.equal(cancelled.flights.length, 0, 'navigation cancels the pending sequence');
  console.log('Passed: 3s initial pause, 2s inter-family pauses, 1s between children, eight sequential 1s flights, birth order, sentence timing, final Continue, completed restoration, and navigation cancellation.');
})().catch(error=>{console.error(error);process.exitCode=1;});
