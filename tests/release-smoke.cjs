const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'..','quiz.js'),'utf8');
const store=new Map();
function makeQuiz({spot='城',lat=37,allowed=true,points=0}={}){
 const e=new Map();
 function el(k){if(!e.has(k))e.set(k,{hidden:false,style:{},classList:{remove(){}},textContent:'',innerHTML:'',addEventListener(name,fn){this[name]=fn}});return e.get(k)}
 const timers=[];
 const ctx={URLSearchParams,Event:class{},console,Math,Number,JSON,Array,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},document:{getElementById:el,querySelector:el,querySelectorAll:()=>[el('true'),el('false')]},navigator:{geolocation:{getCurrentPosition(success,error){allowed?success({coords:{latitude:lat,longitude:139}}):error({code:1})}},locks:{request:async(n,f)=>f()}},setTimeout:fn=>timers.push(fn), location:{search:'?spot='+encodeURIComponent(spot)}};
 ctx.window=ctx;ctx.dispatchEvent=()=>{};
 ctx.ShibakoreData={landmarkPoints:()=>({'城':500}),quizData:()=>({'城':[{q:'問題1',a:true,explanation:'解説1'},{q:'問題2',a:false,explanation:'解説2'}]}),gameSpots:kind=>kind==='normal'?[{name:'城',lat:37,lng:139,radius:100,unlockPoint:points}]:[],gameTestSpot:()=>null};
 ctx.ShibakoreRelease={safeScore:v=>Number.isSafeInteger(Number(v))&&Number(v)>=0&&Number(v)<=10000000?Number(v):0};
 vm.runInNewContext(code,ctx);
 return{ctx,el,timers};
}
(async()=>{
 const a=makeQuiz(),b=makeQuiz();
 assert.equal(a.el('quizProgress').textContent,'第 1 問 / 2 問');
 a.ctx.answer(true);a.ctx.answer(true);a.timers.shift()();
 assert.equal(a.el('quizProgress').textContent,'第 2 問 / 2 問');
 a.ctx.answer(false);await a.timers.shift()();
 assert.equal(store.get('totalScore'),'2900');
 b.ctx.answer(true);b.timers.shift()();b.ctx.answer(false);await b.timers.shift()();
 assert.equal(store.get('totalScore'),'2900');
 assert.match(b.el('scoreText').textContent,/受取済み/);
 store.clear();
 const outside=makeQuiz({lat:38});assert.equal(outside.ctx.answer,undefined);assert.match(outside.el('quizBox').textContent,/範囲外/);
 const blocked=makeQuiz({allowed:false});assert.equal(blocked.ctx.answer,undefined);assert.equal(blocked.el('skQuizRetry').hidden,false);
 const locked=makeQuiz({points:500});assert.equal(locked.ctx.answer,undefined);assert.match(locked.el('quizBox').textContent,/解放/);
 const missing=makeQuiz({spot:'不明'});assert.equal(missing.el('.buttons').hidden,true);
 console.log('Quiz: progress, double tap, duplicate tab, points, out-of-range GPS, permission, lock and missing spot PASS');
 const handlers={};let requested,deleted=[];
 const cache={add:x=>{requested=x;return Promise.resolve()}};
 const self={registration:{scope:'https://example.com/div/'},location:{origin:'https://example.com'},addEventListener:(k,v)=>handlers[k]=v};
 const fake={self,URL,Response,caches:{open:async()=>cache,keys:async()=>['shibakore-offline-old','other-app-cache'],delete:async x=>deleted.push(x),match:async()=>new Response('offline')},fetch:async()=>{throw Error('offline')}};
 vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'..','sw.js'),'utf8'),fake);let wait;handlers.install({waitUntil:p=>wait=p});await wait;assert.equal(requested,'https://example.com/div/offline.html');
 handlers.activate({waitUntil:p=>wait=p});await wait;assert.deepEqual(deleted,['shibakore-offline-old']);
 let response;handlers.fetch({request:{url:'https://example.com/div/map.html',mode:'navigate',method:'GET'},respondWith:p=>response=p});assert.equal(await (await response).text(),'offline');
 response=undefined;handlers.fetch({request:{url:'https://example.com/div/app-data.json',mode:'cors',method:'GET'},respondWith:p=>response=p});assert.equal(response,undefined);
 handlers.fetch({request:{url:'https://firebase.example/api',mode:'navigate',method:'GET'},respondWith:p=>response=p});assert.equal(response,undefined);
 console.log('Service worker: navigation failover, namespace cleanup, no external or data-request interception PASS');
})().catch(e=>{console.error(e);process.exit(1)});
