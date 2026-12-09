import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8');
const logic=html.match(/<script id="validation">([\s\S]*?)<\/script>/)[1];
const {evaluateRecord,makeReadyCsv}=vm.runInNewContext(logic+'\n({evaluateRecord,makeReadyCsv})');
const valid={site:'Synthetic',asset:'DEMO-aaa',type:'Packaged unit',condition:'No issue observed',followup:'No',note:'Observed'};
const tests=[
 ['Valid record',()=>assert.equal(evaluateRecord(valid).ready,true)],
 ['Missing ID',()=>assert.equal(evaluateRecord({...valid,asset:''}).ready,false)],
 ['Whitespace ID',()=>assert.equal(evaluateRecord({...valid,asset:'   '}).ready,false)],
 ['Unsupported equipment type',()=>assert.equal(evaluateRecord({...valid,type:'fake'}).ready,false)],
 ['Missing condition',()=>assert.equal(evaluateRecord({...valid,condition:''}).ready,false)],
 ['Blank note',()=>assert.equal(evaluateRecord({...valid,note:' '}).ready,false)],
 ['Issue missing action',()=>assert.equal(evaluateRecord({...valid,condition:'Issue observed'}).ready,false)],
 ['Unconfirmed observation missing action',()=>assert.equal(evaluateRecord({...valid,condition:'Not confirmed'}).ready,false)],
 ['Issue with follow-up',()=>assert.equal(evaluateRecord({...valid,condition:'Issue observed',followup:'Yes'}).ready,true)],
 ['Unconfirmed with follow-up',()=>assert.equal(evaluateRecord({...valid,condition:'Not confirmed',followup:'Yes'}).ready,true)],
 ['Missing follow-up',()=>assert.equal(evaluateRecord({...valid,followup:''}).ready,false)],
 ['Export excludes invalid records',()=>{let c=makeReadyCsv([valid,{...valid,asset:'',note:'excluded'}]);assert(c.includes('DEMO-aaa'));assert(!c.includes('excluded'));}],
 ['Empty export has header only',()=>assert.equal(makeReadyCsv([]).split('\r\n').length,1)],
 ['CSV quotes embedded double quotes',()=>assert(makeReadyCsv([{...valid,note:'He said "hi"'}]).includes('He said ""hi""'))],
 ['CSV protects formula-like cell',()=>assert(makeReadyCsv([{...valid,note:'=1+1'}]).includes("'=1+1"))]
];
for(const [name,fn] of tests){fn();console.log('PASS',name);}
console.log(tests.length+'/'+tests.length+' tests passed');

// Lightweight fake-DOM integration test: exercises actual UI script, not visual rendering.
const markup=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
class Element {
 constructor(){this.children=[];this.listeners={};this.attributes={};this.value='';this.textContent='';this.className='';this.disabled=false;}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(key,value){this.attributes[key]=value;}
 addEventListener(type,fn){this.listeners[type]=fn;}
 click(){this.onclick?.();}
}
const map=new Map(markup.map(id=>[id,new Element()]));
const document={getElementById:id=>map.get(id),createElement:()=>new Element()};
const ctx=vm.createContext({document,Blob,URL,setTimeout});
const ui=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
vm.runInContext(logic+'\n'+ui,ctx);
const get=id=>map.get(id);
assert.equal(get('ready').textContent,1);assert.equal(get('review').textContent,2);
assert.equal(get('records').children.length,3);
get('records').children[1].click();
assert.equal(get('asset').value,'');
get('asset').value='DEMO-02';
get('form').listeners.input();
assert(get('selected-site').textContent.includes('edits not yet reviewed'));
assert.equal(get('ready').textContent,1);
get('form').listeners.submit({preventDefault(){}});
assert.equal(get('ready').textContent,2);assert.equal(get('review').textContent,1);
get('records').children[2].click();
get('followup').value='Yes';
get('form').listeners.submit({preventDefault(){}});
assert.equal(get('ready').textContent,3);assert.equal(get('review').textContent,0);
get('reset').click();
assert.equal(get('ready').textContent,1);assert.equal(get('review').textContent,2);
assert.equal(get('asset').value,'DEMO-01');
for(let i=0;i<3;i++){
 get('records').children[i].click();
 get('asset').value='';get('form').listeners.submit({preventDefault(){}});
}
assert.equal(get('ready').textContent,0);assert.equal(get('export').disabled,true);
get('reset').click();assert.equal(get('export').disabled,false);
console.log('PASS simulated interface: initial state, selection, unsaved edit, review, correction, reset, export eligibility');
