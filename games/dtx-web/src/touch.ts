// Touch-only spatial forgiveness, independent of scoring and input timing.
export function adjacentLane(i:number,fraction:number,rowSize=10):number|undefined {
 if(fraction<=.35&&i%rowSize>0)return i-1;
 if(fraction>=.65&&i%rowSize<rowSize-1&&i<9)return i+1;
}
export function horizontalTouchEdge(w:number){return Math.min(w*.25,Math.max(44,Math.min(90,w*.11)))}
export function verticalTouchEdge(h:number){return Math.min(h*.32,Math.max(54,Math.min(96,h*.16)))}
export function chartTouch(x:number,y:number,w:number,h:number,horizontal:boolean,assist:boolean){
 // The entire visible lane is playable; only timing and lane determine a hit.
 if(w<=0||h<=0||x<0||x>w||y<0||y>h)return;
 const value=Math.max(0,Math.min(9.999999,(horizontal?y/h:x/w)*10));
 const lane=Math.floor(value);
 return {lane,neighbor:assist?adjacentLane(lane,value-lane):undefined};
}
export function nearestNote<T extends {time:number;lane:number;hit?:boolean;miss?:boolean}>(notes:T[],lane:number,t:number,window:number,assisted:(n:T)=>boolean){
 let note:T|undefined,delta=Infinity;
 for(const n of notes){if(n.time>t+window)break;
  if(n.lane===lane&&!n.hit&&!n.miss&&!assisted(n)){
   const d=Math.abs(n.time-t);if(d<delta&&d<=window){note=n;delta=d}
  }
 }
 return {note,delta};
}
