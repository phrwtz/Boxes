const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../docs/app.js'), 'utf8');
const section = (start,end)=>source.slice(source.indexOf(start),source.indexOf(end));
const context=vm.createContext({});
vm.runInContext([
section('function childGender(', 'function renderBirthIntroduction('),
section('const combinationOptions =', 'function renderCombinationQuestion('),
section('function hasSpecificCardHint(', 'function fitFollowupText('),
section('function assessFollowup(', 'function renderCombinationFeedback('),
section('function otherCardProbabilityText(', 'function renderOtherCardProbability(')
].join('\n'), context);
const deal=Array.from({length:100},(_,i)=>({ace:i<50?'hearts':'spades',two:i%2?'hearts':'spades'}));
for(const color of ['red','blue']) for(const trial of ['at-least-one','specific-card']) for(const rank of ['ace','two']) {
  const suit=color==='red'?'hearts':'spades';
  const state={hundredDeal:deal,selectedBox:deal.findIndex(d=>d[rank]===suit),clueColor:color,trial,specificCard:{rank,suit},boxCombinations:[]};
  context.state=state;
  const expected=vm.runInContext('expectedCombinations(state)',context);
  assert.equal(expected.length,trial==='specific-card'?2:3);
  state.boxCombinations=expected.map(o=>o.id);
  assert.equal(vm.runInContext('combinationFeedback(state).correct',context),true);
  const question=vm.runInContext('otherCardProbabilityText(state)',context);
  assert.match(question,new RegExp(trial==='specific-card'?'50 women':'75 women'));
  assert.match(question,new RegExp(color==='red'?'other child is a boy':'other child is a girl'));
  if(trial==='specific-card') assert.match(question,new RegExp(rank==='ace'?'first child':'second child'));
  for(const answer of ['Not likely','About half','Quite likely']){
    context.answer=answer;
    const result=vm.runInContext("assessFollowup(state,'other-card',answer)",context);
    assert.equal(result.correct,answer===(trial==='specific-card'?'About half':'Quite likely'));
    assert.match(result.message,trial==='specific-card'?/1\/2/:/2\/3/);
    assert(!/ace|spades|hearts|black|red card|other card/.test(question+' '+result.message));
  }
  if(trial==='at-least-one'){
    assert.equal(vm.runInContext("assessFollowup(state,'remaining-all','Yes').correct",context),true);
    assert.equal(vm.runInContext("assessFollowup(state,'discarded-match','No').correct",context),true);
  }
}
console.log('Passed: girl/boy clues, first/second birth clues, possible-family counts, unchanged 2/3 and 1/2 answers, and family language in questions and feedback.');
