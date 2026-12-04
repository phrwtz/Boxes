const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../docs/app.js'), 'utf8');
const body = source.slice(source.indexOf('async function renderHundredBirths('), source.indexOf('function renderLesson('));
async function check(restored) {
  const pauses=[], flights=[], paragraphs=[], button={};
  const boxes=Array.from({length:100},()=>({cards:[],append(card){card.classList.owner=card;this.cards.push(card);},querySelectorAll(){return this.cards;}}));
  const bounds=()=>({left:0,top:0,width:700,height:700});
  const classes=()=>({add(){},remove(){}});
  const deal=Array.from({length:100},(_,i)=>({ace:i<50?'hearts':'spades',two:i%2?'hearts':'spades'}));
  const state={phase:restored?5:4,hundredDeal:deal,complete:restored};
  const history={state,replaceState(next){this.state=next;}};
  const graphics={classList:classes(),setAttribute(){},querySelectorAll:()=>boxes,getBoundingClientRect:bounds,offsetWidth:700};
  const text={replaceChildren(p){paragraphs.splice(0,paragraphs.length,p);},append(p){paragraphs.push(p);}};
  const context=vm.createContext({animationRevision:1,graphics,history,matchMedia:()=>({matches:false}),setTimeout(resolve,ms){pauses.push(ms);resolve();},document:{querySelector(s){return s==='#lesson-text'?text:s==='#continue'?button:null;},createElement(){return {textContent:'',classList:{added:new Set(),add(name){this.added.add(name);},remove(name){this.added.delete(name);},contains(name){return this.added.has(name)||this.owner.className.split(' ').includes(name);}},setAttribute(){},getBoundingClientRect:bounds,animate(frames,options){assert.equal(button.hidden,true);flights.push(options.duration);return {finished:Promise.resolve()};}};}}});
  vm.runInContext(body,context);
  await vm.runInContext('renderHundredBirths(history.state)',context);
  assert.equal(button.hidden,false);assert.equal(button.disabled,false);
  assert.equal(history.state.complete,true);
  assert.equal(boxes.flatMap(b=>b.cards).length,200);
  assert(boxes.flatMap(b=>b.cards).every(card=>card.classList.contains('birth-compartment-color')), 'all cards become solid-color compartments at completion');
  for(const box of boxes){assert.equal(box.cards.length,2);assert.match(box.cards[0].className,/first-birth/);assert.match(box.cards[1].className,/second-birth/);}
  for(const first of ['girl','boy']) for(const second of ['girl','boy']) assert.equal(boxes.filter(b=>b.cards[0].className.includes(first+'-announcement')&&b.cards[1].className.includes(second+'-announcement')).length,25);
  assert.deepEqual(pauses,restored?[]:[1000,1000,1000,1000,1000,1000,1000]);
  assert.equal(flights.length,restored?0:200);assert(flights.every(ms=>ms===1000));
  assert.deepEqual(paragraphs.map(p=>p.textContent),['Here are the birth announcement boxes for 100 women.','Half of them had a daughter first; the other half had a son first.','Half had a daughter second; the other half had a son second.','Now all the possibilities are represented equally. 25 boxes belong to women who had a girl first and then another girl; 25 are for girl first, boy second; 25 are for boy first, girl second; and 25 are for boy first, boy second.']);
}
(async()=>{await check(false);await check(true);console.log('Passed: 100 boxes, 200 announcements, balanced family combinations, staged pauses, 1s flights, final Continue, and restored completed screen.');})().catch(e=>{console.error(e);process.exitCode=1;});
