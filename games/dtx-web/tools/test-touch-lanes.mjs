import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {chartTouch,nearestNote,horizontalTouchEdge,verticalTouchEdge} from '../dist/touch-v20.js';
const code=fs.readFileSync(new URL('../dist/game-v20.js',import.meta.url),'utf8');
const strike=code.slice(code.indexOf('function strike('),code.indexOf("window.addEventListener('keydown'"));
const event=code.slice(code.indexOf('function strikeChart('),code.indexOf('const gameSurface'));
const played=[],judged=[],flashes=[];
let handler;
const c=vm.createContext({chartTouch,nearestNote,mode:'play',horizontal:true,touchAssist:true,
 audio:()=>({currentTime:10}),notes:[],seconds:()=>1,heardSeconds:()=>1,offset:0,windowSize:()=>.18,
 runCasual:false,assistedRun:false,runPedal:false,isAssisted:n=>(c.assistedRun&&n.lane===5)||(c.runPedal&&n.lane===2),
 auto:false,announce:()=>{},flash:i=>flashes.push(i),sounds:Array.from({length:10},(_,i)=>'drum'+i),
 imported:new Map(),chart:{volume:{}},drumLevel:1,hitSound:true,confirmation:'confirm',judge:n=>{n.hit=true;judged.push(n.lane)},
 playBuffer:b=>played.push(b),canvas:{getBoundingClientRect:()=>({left:0,top:0,width:800,height:300}),addEventListener:(type,fn)=>{assert.equal(type,'pointerdown');handler=fn}}});
vm.runInContext(strike+'\n'+event,c);
const tap=(x,y)=>handler({clientX:x,clientY:y,timeStamp:1,pointerType:'touch',preventDefault(){}});
const x=horizontalTouchEdge(800),y=300-verticalTouchEdge(300);
tap(x,105); assert.deepEqual(played.splice(0),['drum3']); assert.equal(judged.length,0);
tap(800-x,105); assert.deepEqual(played.splice(0),['drum3']);
tap(400,105);assert.deepEqual(played.splice(0),['drum3']);assert.equal(judged.length,0);
c.notes=[{time:1,lane:3,sample:''}];tap(x,105);assert.deepEqual(played.splice(0),['confirm','drum3']);assert.deepEqual(judged,[3]);
c.notes=[];c.assistedRun=true;tap(x,165);assert.deepEqual(played.splice(0),['drum5']);assert.deepEqual(judged,[3]);
c.horizontal=false;tap(280,y);assert.deepEqual(played.splice(0),['drum3']);
tap(280,70);assert.deepEqual(played.splice(0),['drum3']);
// The middle of a vertical or horizontal lane has the same timing and scoring.
c.notes=[{time:1,lane:3,sample:''}];tap(280,150);assert.deepEqual(played.splice(0),['confirm','drum3']);assert.deepEqual(judged,[3,3]);
c.horizontal=true;c.notes=[{time:1,lane:3,sample:''}];tap(400,105);assert.deepEqual(played.splice(0),['confirm','drum3']);assert.deepEqual(judged,[3,3,3]);
c.notes=[{time:1.5,lane:3,sample:''}];tap(400,105);assert.deepEqual(played.splice(0),['drum3']);assert.deepEqual(judged,[3,3,3]);
c.notes=[{time:1,lane:4,sample:''}];tap(400,119);assert.deepEqual(played.splice(0),['confirm','drum4']);assert.deepEqual(judged,[3,3,3,4]);
tap(-1,105);assert.equal(played.length,0);
c.horizontal=false;c.mode='free';tap(280,y);assert.deepEqual(played.splice(0),['drum3']);
c.horizontal=true;tap(x,105);assert.deepEqual(played.splice(0),['drum3']);
c.mode='idle';tap(x,105);assert.equal(played.length,0);
console.log('Actual compiled pointer handler and sound/scoring logic passed in both layouts.');
