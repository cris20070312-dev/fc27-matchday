export function league(ids,two=false,prefix='L'){
 const wheel=[...ids],games=[]
 if(wheel.length%2)wheel.push(null)
 const n=wheel.length
 for(let r=1;r<n;r++){
  for(let i=0;i<n/2;i++){
   let a=wheel[i],b=wheel[n-i-1]
   if(!a||!b)continue
   if((r+i)%2===0)[a,b]=[b,a]
   games.push({id:prefix+r+'-'+i,r,a,b,group:prefix})
  }
  wheel.splice(1,0,wheel.pop())
 }
 return two?games.concat(games.map(m=>({...m,r:m.r+n-1,id:'R'+m.id,a:m.b,b:m.a}))):games
}
export function rank(ids,games){
 const rows=ids.map((id,i)=>({id,i,w:0,d:0,l:0,gf:0,ga:0,pts:0,diff:0,form:[]}))
 const by=Object.fromEntries(rows.map(t=>[t.id,t]))
 for(const m of games)if(m.s){
  for(const [k,id] of [m.a,m.b].entries()){
   let t=by[id],x=m.s[k],y=m.s[1-k],v=x>y?'w':x===y?'d':'l'
   t[v]++;t.form.push(v);t.gf+=x;t.ga+=y;t.pts+=v==='w'?3:v==='d'?1:0;t.diff+=x-y
  }
 }
 return rows.sort((a,b)=>b.pts-a.pts||b.diff-a.diff||b.gf-a.gf||a.i-b.i)
}
export function compute(e){
 const ids=e.ids,groups=[],games=[],rounds=[]
 const add=m=>{let s=e.scores[m.id];if(s&&s.a===m.a&&s.b===m.b) m.s=s.score;games.push(m);return m}
 let seeds=ids,slots=[]
 if(e.mode!=='cup'){
  const count=e.mode==='mix'?(e.pools?.length||2):1
  for(let j=0;j<count;j++){
   const members=e.pools?.[j]||ids.filter((_,i)=>i%count===j),group=count===1?'L':'ABCD'[j]
   const matches=(e.fixtures?.[group]?.map(([a,b],i)=>({a,b,r:1+Math.floor(i/2),group,id:group+(1+Math.floor(i/2))+'-'+i%2}))||league(members,e.mode==='double',group)).map(add)
   groups.push({group,rows:rank(members,matches)})
  }
  games.sort((x,y)=>x.r-y.r)
  if(count===1)return {groups,games,rounds,winner:games.every(m=>m.s)?groups[0].rows[0].id:null,total:games.length}
  slots=count===4?['A1','B2','C1','D2','B1','A2','D1','C2']:['A1','B2','B1','A2']
  seeds=slots.map(([group,place])=>games.every(m=>m.group!==group||m.s)?groups.find(g=>g.group===group).rows[place-1].id:null)

 }
 const total=games.length+seeds.length-1
 let size=2**Math.ceil(Math.log2(seeds.length)),byes=size-seeds.length
 for(let r=1;size>=2;r++,size/=2){
  const next=[],matches=[],title=size===2?'决赛':size===4?'半决赛':size+' 强'
  for(let i=0;i<size/2;i++){
   let bye=r===1&&i<byes,j=2*i-(r===1?byes:0),a=bye?seeds[i]:seeds[j],b=bye?null:seeds[j+1]
   const m={id:'K'+r+'-'+i,r,a,b,bye,title,slotA:r===1?slots[j]:null,slotB:r===1?slots[j+1]:null}
   if(!bye)add(m)
   const s=m.s
   m.winner=bye?a:!s?null:s[0]===s[1]?s[2]:s[0]>s[1]?a:b
   next.push(m.winner);matches.push(m)
  }
  rounds.push({title,matches});seeds=next
 }
 return {groups,games,rounds,winner:seeds[0],total}
}
export function record(e,id,score){
 const m=compute(e).games.find(x=>x.id===id)
 if(!m?.a||!m.b)throw Error('该场对阵尚未确定')
 if(score){
  if(score.length<2||!score.slice(0,2).every(x=>Number.isInteger(x)&&x>=0&&x<=99))throw Error('比分应为 0 到 99 的整数')
  if(m.title&&score[0]===score[1]&&![m.a,m.b].includes(score[2]))throw Error('请选择点球大战胜者')
  e.scores[id]={a:m.a,b:m.b,score}
 }else delete e.scores[id]
 for(const g of compute(e).games)if(!g.s)delete e.scores[g.id]
}
