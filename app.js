import {compute,record} from './engine.js?v=3'
const $=s=>document.querySelector(s),root=$('#root'),dlg=$('dialog'),repo='cris20070312-dev/fc27-matchday',api='https://api.github.com/repos/'+repo+'/contents/data.json'
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const modes={single:'单循环联赛',double:'双循环联赛',cup:'单败淘汰赛',mix:'小组赛 + 淘汰赛'}
const demo={name:'周末冠军联赛',mode:'single',id:'demo',ids:['243','241','10','21','9','73','1','45'],scores:{},players:{}}
compute(demo).games.slice(0,12).forEach((m,i)=>record(demo,m.id,[[3,1],[1,2],[3,2],[0,0],[2,3],[1,1],[2,0],[1,0],[2,2],[1,0],[3,1],[0,2]][i]))
let db,teams,lookup,token='',admin=false,sha='',draft=null,page=0,filter=0,selected=location.hash.slice(1),e,model,timer,worker,baseRev=0,dirty=false
const packs={},names=['赛事总览','赛程对阵','球队库','赛制说明','新闻'],short={'Premier League':'英超','LALIGA EA SPORTS':'西甲','Serie A Enilive':'意甲','Bundesliga':'德甲',"Ligue 1 McDonald's":'法甲',CSL:'中超',Unknown:'其他俱乐部',MLS:'美职联'}
function notify(x){clearTimeout(timer);$('#toast').textContent=x;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3200)}
function modal(title,body){
 dlg.innerHTML='<div class="line"><h2>'+esc(title)+'</h2><button class="close" aria-label="关闭">×</button></div>'+body+'<p id="err" role="alert"></p>'
 $('.close').onclick=()=>dlg.close();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;badges()
}
const error=x=>{if(dlg.open)$('#err').textContent=x;else notify(x)}
function team(id){return lookup[id]||{name:e?.custom?.[id]||'待定'}}
const name=id=>team(id).cn||team(id).name
function club(id,full=false,slot){
 if(!id&&slot)return '<span class="club">'+slot[0]+' 组第 '+slot[1]+' 名</span>'
 const t=team(id),detail=full?(short[t.league]||t.league||'')+(t.cn?' · '+t.name:''):(e?.players?.[id]||'')
 return '<span class="club"><span class="badge" data-b="'+esc(id)+'">'+esc(id?name(id)[0]:'?')+'</span><span>'+esc(name(id))+(detail?'<small>'+esc(detail)+'</small>':'')+'</span></span>'
}
const observer=new IntersectionObserver(entries=>{for(const a of entries)if(a.isIntersecting){
 const el=a.target,id=el.dataset.b,k=team(id).pack;observer.unobserve(el);if(k==null)continue
 ;(packs[k]??=fetch('clubs'+k+'.json').then(r=>r.json())).then(b=>{if(b[id]&&el.isConnected){el.textContent='';el.style.backgroundImage='url('+b[id]+')'}}).catch(()=>delete packs[k])
}},{rootMargin:'100px'})
function badges(){document.querySelectorAll('[data-b]:not([data-ready])').forEach(el=>{el.dataset.ready='1';observer.observe(el)})}
function match(m){
 const editable=admin&&e.id!=='demo'&&m.a&&m.b,s=m.s
 return '<div class="match '+(editable?'edit':'')+'" '+(editable?'role="button" tabindex="0" data-match="'+m.id+'"':'')+'>'+club(m.a,false,m.slotA)+'<div class="result '+(s?'':'pending')+'">'+(s?s[0]+' : '+s[1]+(s[2]?'<small>点胜 '+esc(name(s[2]))+'</small>':''):m.bye?'轮空':!m.a||!m.b?'待定':editable?'录比分':'VS')+'</div>'+(m.bye?'<span></span>':club(m.b,false,m.slotB))+'</div>'
}
function table(g){return '<section id="pool-'+g.group+'" class="panel standings"><div class="head line"><h2>'+(g.group==='L'?'积分榜':g.group+' 组积分榜')+'</h2><small>胜 3　平 1　负 0</small></div><table><thead><tr><th>#</th><th>球队</th><th>场</th><th>胜</th><th>平</th><th>负</th><th>进/失</th><th>净胜球</th><th class="formcol">近五场</th><th>积分</th></tr></thead><tbody>'+g.rows.map((t,i)=>'<tr class="'+(i<(e.mode==='mix'?2:1)?'lead':'')+'"><td>'+(i+1)+'</td><td>'+club(t.id)+'</td><td>'+t.form.length+'</td><td>'+t.w+'</td><td>'+t.d+'</td><td>'+t.l+'</td><td>'+t.gf+'/'+t.ga+'</td><td>'+(t.diff>0?'+':'')+t.diff+'</td><td class="formcol"><div class="form">'+t.form.slice(-5).map(v=>'<b class="'+v+'">'+({w:'胜',l:'负',d:'平'})[v]+'</b>').join('')+'</div></td><td><strong>'+t.pts+'</strong></td></tr>').join('')+'</tbody></table><div class="note">排名依次比较积分、净胜球、进球数和报名顺序。'+(e.mode==='mix'?'前两名出线。':'')+'</div></section>'}
function bracket(){return !model.rounds.length?'':'<section class="panel"><div class="head line"><h2>淘汰赛对阵</h2><small>胜者自动晋级</small></div><div class="bracket">'+model.rounds.map(r=>'<div class="stage"><h3>'+r.title+'</h3>'+r.matches.map(m=>'<div>'+match(m)+'</div>').join('')+'</div>').join('')+'</div></section>'}
function list(games){let prev='';return games.map(m=>{let label=m.title||('第 '+m.r+' 轮'+(m.group==='L'?'':' · '+m.group+' 组')),h=prev===label?'':'<div class="sub">'+label+'</div>';prev=label;return h+match(m)}).join('')||'<p class="note">暂无符合条件的比赛</p>'}
let stories=null,newsError=false,loadingNews=false
const inNews=()=>/^#news(\/|$)/.test(location.hash)
const newsLink=s=>'#news/'+encodeURIComponent(s.id)
const dateLabel=s=>new Date(s.published).toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',timeZone:'Asia/Shanghai'})
function photo(p){
 if(!p || !/^news\/[a-zA-Z0-9_-]+\.(webp|jpg|png|jpeg)$/i.test(p.src))return ''
 return '<img loading="lazy" src="'+p.src+'" alt="'+esc(p.alt)+'">'
}
function storyCard(s){
 const img=s.blocks.find(p=>p.src),intro=s.summary||s.blocks.find(p=>p.text)?.text||''
 return '<a class="story" href="'+newsLink(s)+'">'+photo(img)+'<div><small>'+esc(s.category||'赛后报道')+'　 /　'+dateLabel(s)+'</small><h2>'+esc(s.title)+'</h2><p>'+esc(intro)+'</p></div></a>'
}
function newsroom(){
 const id=location.hash.split('/')[1]
 const s=stories?.find(v=>encodeURIComponent(v.id)===id)
 const back='<a href="#news">← 全部新闻</a>'
 if(s){
  document.title=s.title+' · Matchday 27'
  return '<article class="report"><div class="line">'+back+'<button id="copyNews">分享报道 ↗</button></div><h1>'+esc(s.title)+'</h1><small>'+dateLabel(s)+'　'+esc(s.author||'')+'</small>'+s.blocks.map(p=>p.src?'<figure>'+photo(p)+(p.caption?'<figcaption>'+esc(p.caption)+'</figcaption>':'')+'</figure>':p.heading?'<h2>'+esc(p.heading)+'</h2>':'<p>'+esc(p.text)+'</p>').join('')+'</article>'
 }
 return '<div class="press"><small>MATCHDAY 27　 /　 NEWS</small><h1>赛事新闻</h1></div>'+
 (!stories?'<div class="blank">'+(newsError?'新闻加载失败，正在重试。':'正在加载新闻…')+'</div>':id?'<div class="blank">未找到这篇报道。　'+back+'</div>':stories.length?'<div class="stories">'+stories.map(storyCard).join('')+'</div>':'<div class="blank"><h2>暂无报道</h2><p>赛后战报和现场照片将在这里发布。</p><a href="#'+encodeURIComponent(e.id)+'">查看赛事总览 →</a></div>')
}
function paintNews(){
 document.title='赛事新闻 · Matchday 27'
 root.innerHTML=newsroom()
 if($('#copyNews'))$('#copyNews').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);notify('报道链接已复制')}catch{prompt('复制报道链接',location.href)}}
}
async function syncNews(){
 if(loadingNews||document.hidden||!db)return
 loadingNews=true
 try{
  const items=await read('news.json?t='+Date.now())
  if(!Array.isArray(items))throw Error()
  items.sort((a,b)=>Date.parse(b.published)-Date.parse(a.published))
  if(JSON.stringify(items)===JSON.stringify(stories))return
  stories=items
  if(page===4)paintNews()
  if(page===0&&$('#headline'))$('#headline').innerHTML=stories.length?'<h2>最新报道</h2>'+storyCard(stories[0]):''
 }catch{if(!stories&&page===4){newsError=true;paintNews()}}finally{loadingNews=false}
}
if(inNews())page=4
setInterval(syncNews,20000)
document.addEventListener('visibilitychange',syncNews)

function render(){
 let events=draft?.events||db.events;if(!events.length)events=[demo]
 e=events.find(t=>t.id===selected)||events[0];selected=e.id;model=compute(e)
 if(e.pools&&(model.groups.length!==e.pools.length||model.games.filter(m=>m.s).length!==Object.keys(e.scores).length)){
 root.innerHTML='<p>赛程和比分版本不一致，请重新加载。</p><button id="reload">重新加载</button>'
 $('#reload').onclick=()=>location.replace('./?refresh='+Date.now()+'#'+encodeURIComponent(e.id))
 return
 }
 const order=new Map(Object.keys(e.scores).map((id,i)=>[id,i])),done=model.games.filter(m=>m.s).sort((x,y)=>order.get(x.id)-order.get(y.id)),next=model.games.filter(m=>!m.s&&m.a&&m.b).sort((x,y)=>Number(!!x.title)-Number(!!y.title)),isDemo=e.id==='demo',ended=!!model.winner
 $('nav').innerHTML=names.map((n,i)=>'<button data-page="'+i+'" class="'+(page===i?'active':'')+'">'+n+'</button>').join('')
 $('#login').textContent=admin?'管理工作台':'管理员入口'
 if(page===4){paintNews();return}
 document.title='Matchday 27 · 好友赛事中心'
 let top='<div class="tools"><select id="event" aria-label="选择赛事">'+events.map(t=>'<option value="'+esc(t.id)+'" '+(t.id===selected?'selected':'')+'>'+esc(t.name)+(isDemo?' · 示例':'')+'</option>').join('')+'</select><div class="row">'+(admin?'<button class="dark" id="new">＋ 新建赛事</button>':'<button id="share">分享赛事 ↗</button>')+'</div></div>'
 if(admin&&draft)top+='<div class="draft line"><span>草稿尚未公示</span><button id="publish" class="dark">发布更新</button></div>'
 if(admin&&!isDemo)top+='<div class="row tabs"><button id="meta">编辑赛事</button><button id="upload" class="dark">截图录入</button><small>也可以点选对阵录入或更正</small></div>'
 const hero='<section class="hero"><div class="eyebrow">FC 27　 /　 MATCHDAY</div><h1>'+esc(e.name)+'</h1><div class="meta"><b class="tag">'+(isDemo?'示例赛事':ended?'已完赛':done.length?'进行中':'未开赛')+'</b><span>'+modes[e.mode]+'</span><span>'+e.ids.length+' 支球队</span><span>'+model.total+' 场比赛</span></div><div class="progress"><div class="line"><span>'+(ended?'冠军 · '+esc(name(model.winner)):'赛事进度')+'</span><b>'+done.length+' / '+model.total+'</b></div><div class="track"><div style="width:'+done.length/model.total*100+'%"></div></div></div>'+(admin&&isDemo?'<button data-create class="primary">创建自己的赛事 →</button>':'')+'</section>'
 const poolBar=model.groups.length>1?'<div class="poolbar">'+model.groups.map(g=>{
 const ms=model.games.filter(m=>m.group===g.group)
 return '<button data-pool="'+g.group+'">'+g.group+' 组<small>'+ms.filter(m=>m.s).length+' / '+ms.length+' 场</small></button>'
 }).join('')+'</div>':''
 if(page===0)root.innerHTML=top+hero+poolBar+(e.mode==='cup'?'<div class="tabs">'+bracket()+'</div>':'')+'<div class="split"><div>'+model.groups.map(table).join('')+(e.mode==='mix'?bracket():'')+(e.mode==='cup'?'<section class="panel"><div class="head"><h2>参赛阵容</h2><div class="grid">'+e.ids.map(id=>club(id)).join('')+'</div></div></section>':'')+'</div><div><section class="panel"><div class="line head"><h2>'+(ended?(model.rounds.length?'决赛结果':'最后一场'):'接下来')+'</h2><button class="link" data-page="1">全部赛程 →</button></div>'+list(ended?done.slice(-1):next.slice(0,4))+'</section><section class="panel"><div class="line head"><h2>最近赛果</h2><small>已完成 '+done.length+' 场</small></div>'+list(done.slice(-4).reverse())+'</section></div></div>'
 if(page===1)root.innerHTML=top+'<div class="line head"><h2>'+esc(e.name)+'</h2><small>'+done.length+' / '+model.total+'</small></div>'+bracket()+'<div class="row tabs">'+['全部','待赛','已结束'].map((x,i)=>'<button data-filter="'+i+'" class="'+(filter===i?'on':'')+'">'+x+'</button>').join('')+'</div><section class="panel">'+list([model.games,next,done][filter])+'</section>'
 if(page===2){root.innerHTML='<div class="head line"><h2>球队库</h2><small>'+teams.length+' 支球队</small></div>'+searchUI();bindSearch(root)}
 if(page===3)root.innerHTML='<div class="tabs panel copy"><h2>赛制说明</h2><p>每项赛事可报名 2 至 32 支不同球队。管理员可为每支球队标注玩家昵称。报名次序决定初始对阵。</p><h3>单循环与双循环</h3><p>单循环每两队交手一次，双循环交换主客再赛一次。奇数队每轮一支轮空。胜 3 分、平 1 分、负 0 分。同分依次比较净胜球、进球数，仍相同按报名顺序。</p><h3>单败淘汰</h3><p>报名顺序靠前的球队优先轮空至最接近的二次幂签位。单场决胜，含加时的比分打平时单独选择点球胜者。</p><h3>小组赛 + 淘汰赛</h3><p>圣诞杯分 A、B、C、D 四组，组内单循环，前两名出线。八强上半区为 A1 对 B2、C1 对 D2，下半区为 B1 对 A2、D1 对 C2。各半区胜者会师决赛。其他新建赛事默认分两组，按报名顺序交替入组，A1 对 B2，B1 对 A2。</p><h3>赛果与公开范围</h3><p>管理员确认后发布的赛事、昵称与比分公开可见。截图仅在浏览器内处理。页面自动检查更新，GitHub 构建或缓存可能导致延迟。未发布赛事时展示示例。</p><h3>球队资料</h3><p>俱乐部参考 FUTZIP，国家队参考 FIFPlay 并使用国旗。常用球队可用中文搜索，其他可用英文。队标归各权利人所有。本站为好友自办赛事，与 EA 无隶属关系。</p></div>'
 if(page===0)$('.hero').insertAdjacentHTML('afterend','<section id="headline">'+(stories?.length?'<h2>最新报道</h2>'+storyCard(stories[0]):'')+'</section>')
 if($('#event'))$('#event').onchange=x=>{selected=x.target.value;location.hash=selected;filter=0;render()}
 if($('#share'))$('#share').onclick=async()=>{let url=location.href.split('#')[0]+'#'+e.id;try{await navigator.clipboard.writeText(url);notify('赛事链接已复制')}catch{prompt('复制赛事链接',url)}}
 if($('#new'))$('#new').onclick=()=>create()
 if($('#meta'))$('#meta').onclick=()=>create(e)
 if($('#publish'))$('#publish').onclick=publish
 if($('#upload'))$('#upload').onclick=()=>scoreDialog()
 badges()
}
function searchUI(){return '<div class="row"><input type="search" placeholder="搜索球队、简称或英文名" aria-label="搜索球队"><select aria-label="筛选联赛"><option value="">全部联赛</option>'+[...new Set(teams.map(t=>t.league))].map(l=>'<option value="'+esc(l)+'">'+esc(short[l]||l)+'</option>').join('')+'</select></div><div class="grid"></div>'}
function bindSearch(el,pick,ids=[]){
 const input=el.querySelector('[type=search]'),league=el.querySelector('[aria-label=筛选联赛]'),grid=el.querySelector('.grid')
 function show(){
 const q=input.value.trim().toLowerCase()
 const filtered=teams.filter(t=>(!league.value||t.league===league.value)&&[t.name,t.cn,t.alias,t.league,short[t.league]].join(' ').toLowerCase().includes(q))
 grid.innerHTML=filtered.map(t=>'<'+(pick?'button':'div')+' class="tile '+(ids.includes(t.id)?'chosen':'')+'" data-id="'+t.id+'">'+club(t.id,true)+'</'+(pick?'button':'div')+'>').join('')||'<p>未找到球队</p>';badges()
 }
 input.oninput=league.onchange=show
 if(pick)grid.onclick=x=>{const b=x.target.closest('button');if(b){pick(b.dataset.id);b.classList.toggle('chosen',ids.includes(b.dataset.id))}}
 show()
}
document.onclick=x=>{
 const b=x.target.closest('button,[data-match]');if(!b)return
 if(b.dataset.page!=null){if(b.dataset.page==='4'){location.hash='news';return}
 if(inNews())history.pushState(null,'','#'+selected)
 page=+b.dataset.page;filter=0;render();scrollTo(0,0)}
 if(b.dataset.filter!=null){filter=+b.dataset.filter;render()}
 if(b.dataset.pool)$('#pool-'+b.dataset.pool).scrollIntoView({behavior:'smooth'})
 if(b.dataset.match)scoreDialog(b.dataset.match)
 if(b.hasAttribute('data-create'))create()
}
document.onkeydown=x=>{if(x.key==='Enter'&&x.target.dataset.match)x.target.click()}
function save(t){
 if(!draft){baseRev=db.revision;draft=structuredClone(db);draft.revision++}
 const i=draft.events.findIndex(x=>x.id===t.id)
 if(i<0)draft.events.unshift(t);else draft.events[i]=t
 selected=t.id;location.hash=selected;dlg.close();render()
}
function create(old){
 const t=old?structuredClone(old):{id:crypto.randomUUID(),name:'',mode:'single',ids:[],custom:{},players:{},scores:{}}
 const locked=!!t.pools||Object.keys(t.scores).length>0
 modal(old?'编辑赛事':'新建赛事','<label>赛事名称</label><input maxlength="38" id="title" placeholder="例如 周五夜冠军杯" value="'+esc(t.name)+'"><label>赛制</label><select id="mode" '+(locked?'disabled':'')+'>'+Object.entries(modes).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select><label id="count"></label><div class="chips"></div>'+(locked?'<p>当前阵容和赛制已锁定。</p>':searchUI()+'<button id="custom">＋ 自定义球队</button>')+'<div class="actions"><button id="save" class="dark">保存草稿</button></div>')
 $('#mode').value=t.mode
 function chips(){
 $('#count').textContent='报名球队 · '+t.ids.length+' / 32'
 $('.chips').innerHTML=t.ids.map(id=>'<div><button data-del="'+id+'" '+(locked?'disabled':'')+'>'+esc(t.custom?.[id]||name(id))+(locked?'':' ×')+'</button><input data-nick="'+id+'" placeholder="公开昵称" maxlength="20" value="'+esc(t.players[id])+'"></div>').join('')
 $('.chips').scrollTop=$('.chips').scrollHeight
 }
 function pick(id){
 if(t.ids.includes(id))t.ids.splice(t.ids.indexOf(id),1)
 else if(t.ids.length<32)t.ids.push(id);else return error('最多 32 支球队')
 chips()
 }
 $('.chips').oninput=x=>t.players[x.target.dataset.nick]=x.target.value.trim()
 $('.chips').onclick=x=>{const id=x.target.dataset.del;if(id&&!locked){pick(id);dlg.querySelector('[data-id="'+id+'"]')?.classList.remove('chosen')}}
 chips()
 if(!locked){
 bindSearch(dlg,pick,t.ids)
 $('#custom').onclick=()=>{const n=prompt('输入球队名称')?.trim().slice(0,28);if(n){const id=crypto.randomUUID();t.custom??={};t.custom[id]=n;pick(id)}}
 }
 $('#save').onclick=()=>{
 t.name=$('#title').value.trim();t.mode=$('#mode').value
 if(!t.name||t.ids.length<(t.mode==='mix'?4:2))return error('请填写名称并选择至少 '+(t.mode==='mix'?4:2)+' 支球队')
 for(let obj of [t.players,t.custom||{}])for(let k of Object.keys(obj))if(!t.ids.includes(k))delete obj[k]
 page=filter=0;save(t)
 }
}
async function recognize(file){
 const url=p=>new URL(p,location.href).href
 if(!worker)worker=await Tesseract.createWorker('eng',1,{workerPath:url('worker.min.js'),corePath:url('tesseract-core-lstm.wasm.js'),langPath:url('.').slice(0,-1),workerBlobURL:false})
 await worker.setParameters({tessedit_pageseg_mode:'11'})
 return (await worker.recognize(file)).data.text
}
function scoreDialog(id){
 const games=model.games.filter(m=>m.a&&m.b)
 modal('录入赛果','<input id="file" type="file" accept="image/*"><p id="hint">可选截图辅助填分，首次加载识别模型需稍候。请核对左右顺序。</p><img class="preview"><label>比赛场次</label><select id="game">'+games.map(m=>'<option value="'+m.id+'">'+(m.title||'第 '+m.r+' 轮')+' · '+esc(name(m.a))+' vs '+esc(name(m.b))+(m.s?'（已录）':'')+'</option>').join('')+'</select><div class="vs"></div><div class="score"><input type="number" min="0" max="99" id="a"> : <input type="number" min="0" max="99" id="b"></div><select id="pen"></select><div class="actions"><button id="clear" class="danger">清除赛果</button><button id="scoreSave" class="dark">确认并存入草稿</button></div>')
 const sel=$('#game'),a=$('#a'),b=$('#b'),pen=$('#pen'),hint=$('#hint'),file=$('#file')
 let m
 sel.value=id||games.find(x=>!x.s)?.id||games[0].id
 function tie(){pen.hidden=!m.title||!a.value||!b.value||+a.value!==+b.value}
 function change(){
 m=games.find(x=>x.id===sel.value)
 $('.vs').innerHTML=club(m.a)+club(m.b);badges()
 a.value=m.s?.[0]??'';b.value=m.s?.[1]??''
 pen.innerHTML='<option value="">请选择点球胜方</option>'+[m.a,m.b].map(i=>'<option value="'+i+'">'+esc(name(i))+'</option>').join('')
 pen.value=m.s?.[2]||'';$('#clear').hidden=!m.s;tie()
 }
 change();sel.onchange=change;a.oninput=b.oninput=tie
 file.onchange=async()=>{
 const f=file.files[0];if(!f)return
 const img=$('.preview');img.src=URL.createObjectURL(f);img.onload=()=>URL.revokeObjectURL(img.src)
 hint.textContent='正在本机识别…';file.disabled=true
 try{
 let txt=(await recognize(f)).toLowerCase()
 if(!file.isConnected)return
 const result=txt.match(/(?:^|\s)(\d{1,2})\s*[-:–—]\s*(\d{1,2})(?=\s|$)/m)
 const pos=i=>txt.indexOf(team(i).name.toLowerCase())
 const found=games.filter(g=>!g.s&&pos(g.a)>=0&&pos(g.b)>=0)
 if(!id&&found.length===1){sel.value=found[0].id;change()}
 if(!result)throw Error()
 let values=result.slice(1)
 const both=pos(m.a)>=0&&pos(m.b)>=0
 if(both&&pos(m.a)>pos(m.b))values.reverse()
 a.value=values[0];b.value=values[1];pen.value='';tie()
 hint.textContent=(both?'识别到两支球队。':'未确定双方，请手选场次。')+'请核对比分后再保存。'
 }catch{hint.textContent='未能可靠识别，请参照图片手动填写。'}finally{file.disabled=false}
 }
 function apply(s){
 try{
 const t=structuredClone(e);record(t,m.id,s)
 if(m.s&&!confirm('更改赛果将重算排名，并清除晋级球队改变的后续赛果。继续？'))return
 save(t)
 }catch(x){error(x.message)}
 }
 $('#clear').onclick=()=>apply(null)
 $('#scoreSave').onclick=()=>{if(!a.value||!b.value)return error('请填全比分');apply([+a.value,+b.value,...(pen.hidden?[]:[pen.value])])}
}
const read=async path=>{let r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(path.startsWith('https:')?4000:20000)});if(!r.ok)throw Error('读取失败');return r.json()}
const headers=k=>({Authorization:'Bearer '+k,Accept:'application/vnd.github+json'})
async function latest(k){
 if(!k){
  const results=await Promise.allSettled(['data.json','https://raw.githubusercontent.com/'+repo+'/main/data.json'].map(path=>read(path+'?t='+Date.now()).then(data=>({data,sha:''}))))
  const newest=results.filter(r=>r.status==='fulfilled').map(r=>r.value).sort((a,b)=>b.data.revision-a.data.revision)[0]
  if(!newest)throw Error('无法获取最新赛事')
  return db&&db.revision>newest.data.revision?{data:db,sha:''}:newest
 }
 const r=await fetch(api+'?ref=main&t='+Date.now(),{headers:k?headers(k):{},cache:'no-store'})
 if(!r.ok)throw Error('GitHub 读取失败，请检查网络与授权。')
 const f=await r.json()
 return {data:JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content),c=>c.charCodeAt(0)))),sha:f.sha}
}
$('#login').onclick=()=>{
 if(!db)return
 if(admin){
 modal('管理工作台','<p>'+ (token?'已连接 GitHub':'网页提交模式 · 需 GitHub 仓库写入权限才能公示')+'</p><div class="actions"><button id="exit">退出并丢弃草稿</button><button class="dark" id="addEvent">新建赛事</button></div>')
 $('#addEvent').onclick=()=>create()
 $('#exit').onclick=()=>{if(draft&&!confirm('确定丢弃未发布更改？'))return;admin=false;draft=null;token='';dlg.close();render();poll()}
 return
 }
 modal('管理员入口','<p>公开浏览无需登录。只有仓库管理者能提交正式赛果。</p><button id="manual">用 GitHub 网页提交</button><p>也可使用<a class="link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">细粒度令牌</a>直接发布。仅选择 fc27-matchday，授予 Contents 读写权限。令牌只在当前页面内存中使用，切勿发到聊天。</p><input id="key" type="password" autocomplete="off" placeholder="GitHub fine-grained token"><div class="actions"><button id="connect" class="dark">连接 GitHub</button></div>')
 const key=$('#key')
 async function start(k){
 try{
 if(k){
 const r=await fetch('https://api.github.com/repos/'+repo,{headers:headers(k)})
 if(!r.ok||!(await r.json()).permissions?.push)throw Error('请使用有仓库写入权限的账号')
 }
 const f=await latest(k).catch(err=>{if(k)throw err;return {data:db,sha:''}})
 if(!dlg.open||!key.isConnected)return
 db=f.data;sha=f.sha;token=k;admin=true;key.value='';dlg.close();page=0;render()
 }catch(x){error(x.message)}
 }
 $('#manual').onclick=()=>start('')
 $('#connect').onclick=()=>key.value.trim()?start(key.value.trim()):error('请填写令牌')
}
async function publish(){
 const button=$('#publish');button.disabled=true
 const current=draft
 try{
 const f=await latest(token).catch(err=>{if(token)throw err;return {data:db,sha}})
 if(f.data.revision!==baseRev||(sha&&sha!==f.sha))throw Error('线上版本已更新，请刷新后重新编辑，避免覆盖他人修改。')
 if(current!==draft||!admin||dlg.open)return
 const json=JSON.stringify(current,null,2)+'\n'
 if(!token){
 modal('通过 GitHub 网页发布','<p>复制全部内容，打开 GitHub，确认现有 revision 为 '+baseRev+'，全选替换文件并点 Commit changes 提交到 main。提交后刷新本页。</p><textarea rows="8" readonly></textarea><div class="actions"><button id="copy">复制全部</button><a class="link" target="_blank" rel="noopener" href="https://github.com/'+repo+'/edit/main/data.json">打开 GitHub 编辑页 ↗</a></div>')
 $('textarea').value=json
 $('#copy').onclick=async()=>{$('textarea').select();try{await navigator.clipboard.writeText(json);$('#copy').textContent='已复制'}catch{error('请手动复制选中内容')}}
 return
 }
 if(!confirm('公开发布当前所有草稿中的赛事、昵称和赛果？'))return
 let content=btoa(Array.from(new TextEncoder().encode(json),n=>String.fromCharCode(n)).join(''))
 modal('正在发布','<p>正在提交到 GitHub…</p>');$('.close').disabled=true;dlg.oncancel=x=>x.preventDefault()
 const r=await fetch(api,{method:'PUT',headers:{...headers(token),'Content-Type':'application/json'},body:JSON.stringify({message:'Update matchday results',content,sha:f.sha,branch:'main'})})
 if(!r.ok)throw Error('提交失败 '+r.status+'，请检查写入权限或版本冲突。草稿已保留。')
 sha=(await r.json()).content.sha;db=current;draft=null;dlg.close();render();notify('已提交，公示页将自动更新')
 }catch(x){error(x.message)}finally{button.disabled=false;dlg.oncancel=null;if($('.close'))$('.close').disabled=false}
}
let tick=0
async function poll(){
 if(document.hidden||dlg.open||draft)return
 try{
 let f
 if(!token||tick++%6===0)try{f=await latest(token)}catch{}
 const d=f?.data||await read('data.json?t='+Date.now())
 if(d.minClient>3&&!draft&&!dlg.open){
 const u=new URL(location.href)
 if(u.searchParams.get('client')!==String(d.minClient)){u.searchParams.set('client',d.minClient);location.replace(u.href)}
 return
 }
 if(d.revision>db.revision&&!draft&&!dlg.open){db=d;if(f)sha=f.sha;else sha='';if(page!==2)render();notify('赛事已更新')}
 $('#sync').className='ok';$('#sync').textContent='自动同步 · '+new Date().toLocaleTimeString('zh-CN')
 }catch{$('#sync').textContent='同步失败，将自动重试'}
}
window.onbeforeunload=x=>{if(draft){x.preventDefault();x.returnValue=true}}
window.onhashchange=()=>{
 if(inNews()){page=4;render();syncNews();scrollTo(0,0);return}
 selected=location.hash.slice(1);page=0;render();scrollTo(0,0)
}
Promise.all([read('teams.json'),read('data.json?t='+Date.now())]).then(([t,d])=>{
 teams=t;lookup=Object.fromEntries(t.map(x=>[x.id,x]));db=d;render();syncNews();poll();setInterval(poll,15000)
}).catch(()=>root.innerHTML='<p>赛事加载失败，请检查网络并刷新。</p>')
