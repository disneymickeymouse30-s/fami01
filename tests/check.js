// 使い方: node tests/check.js [スクショ保存先]
// 実際の物理関数で到達可能性を総当たりし、鈴・扉・詰みなしを確認する。
// 詰み = ゴールへ行けず、とげで足場へ戻されることもなく留まり続けられる状態。
const {chromium}=require('playwright'),path=require('path');
(async()=>{
 const b=await chromium.launch(),pg=await b.newPage({viewport:{width:1100,height:680}}),errs=[];let bad=0;
 const ok=(c,m)=>{console.log((c?'OK  ':'NG  ')+m);if(!c)bad++};
 pg.on('pageerror',e=>errs.push(e.message));
 await pg.goto('file://'+path.resolve(__dirname,'../index.html'));
 for(let i=0;i<3;i++){
  const r=await pg.evaluate(i=>{
   state='test';load(i);for(const r of W.g)r.forEach((c,x)=>{if(c==='s')r[x]='.'});
   const ks=[{},{left:1},{right:1},{jump:1},{left:1,jump:1},{right:1,jump:1},{up:1},{down:1}];
   const id=q=>[q.x/4|0,q.y/4|0,Math.round(q.vx),Math.round(q.vy),+q.ground,+q.climb,+q.held,+!!q.boost].join();
   const s=newPlayer(...W.L.start),seen=new Map([[id(s),0]]),nodes=[s],rev=[[]],fwd=[];
   const goals=[...W.L.bells,W.L.door].map(g=>({x:g[0]*T+8,y:g[1]*T+8,n:[]}));
   for(let n=0;n<nodes.length&&n<400000;n++){const a=nodes[n];fwd[n]=[];
    goals.forEach((g,j)=>{const r=j<3?15:12;if(Math.abs(g.x-a.x-6)<r&&Math.abs(g.y-a.y-7)<r)g.n.push(n)});
    for(const k of ks){const q={...a};let dead=false;for(let f=0;f<5&&!dead;f++)dead=!!movePlayer(q,k).spike;if(dead)continue;
     const d=id(q);let m=seen.get(d);if(m===undefined){m=nodes.length;seen.set(d,m);nodes.push(q);rev.push([])}rev[m].push(n);fwd[n].push(m)}}
   return{name:W.L.name,n:nodes.length,goals:goals.map(g=>{const v=new Uint8Array(nodes.length),st=[...g.n];st.forEach(x=>v[x]=1);while(st.length)for(const y of rev[st.pop()])if(!v[y]){v[y]=1;st.push(y)}
     const left=new Set(nodes.keys());for(const j of [...left])if(v[j])left.delete(j);
     for(let ch=true;ch;){ch=false;for(const j of [...left])if(!fwd[j].some(m=>left.has(m))){left.delete(j);ch=true}}
     const stuck=[...left].map(j=>nodes[j]);return{hit:g.n.length,stuck:stuck.length,ex:stuck.slice(0,3).map(q=>[q.x/T|0,q.y/T|0])}})};
  },i);
  r.goals.forEach((g,j)=>ok(g.hit&&!g.stuck,`${r.name} ${j<3?'鈴'+(j+1):'扉'} 到達=${g.hit>0} 詰み=${g.stuck}/${r.n} ${JSON.stringify(g.ex)}`));
 }
 const t=await pg.evaluate(()=>{const o={};
  const calm=()=>{state='test';mode='easy';load(2);W.foes=[];W.drips=[];for(const k in key)key[k]=0};
  calm();p.x=45*T;p.y=10*T;W.g[24].fill('.',44,54);let sq=0;for(let i=0;i<200;i++){update();sq=Math.max(sq,p.squish)}o.fall=p.hp===5&&p.y>20*T&&sq>0;
  calm();p.x=10*T+4;p.y=6*T;for(let i=0;i<30;i++)update();o.spike=p.hp===4&&at(p.x+6,p.y+9)!=='^';
  calm();W.foes=[{k:'beetle',x:p.x+16,y:p.y+7,d:0,sleep:0}];update();o.near=p.hp===5;W.foes[0].x=p.x+6;update();o.hit=p.hp===4;for(let i=0;i<60;i++)update();o.inv=p.hp===4;
  key.act=1;update();for(let i=0;i<5;i++)update();o.bark=W.foes[0].sleep>0;
  calm();p.x=35*T;p.y=2*T+3;for(let i=0;i<20;i++)update();{const y=p.y;key.down=key.jump=1;for(let i=0;i<40;i++)update();o.drop=p.y>y+T}
  calm();p.hp=1;hurt();o.zero=p.hp===5&&state==='test';
  calm();p.x=20*T+4;p.y=24*T+3;p.dir=-1;key.act=1;update();o.dig=W.g[24][19]==='.'&&W.g[23][19]==='.';
  calm();W.bells.forEach(b=>b.got=true);p.x=52*T;p.y=36*T;update();o.clear=state==='clear';
  localStorage.clear();mode='easy';title();return o});
 for(const k in t)ok(t[k],'動作 '+k);
 const out=process.argv[2];
 await pg.click('[data-go="0"]');await pg.keyboard.down('ArrowRight');await pg.waitForTimeout(700);await pg.keyboard.up('ArrowRight');
 ok(await pg.evaluate(()=>state==='play'&&p.x>5*T),'キーボードで歩ける');
 if(out){await pg.screenshot({path:out+'/l1.png'});
  await pg.evaluate(()=>{load(1);p.x=41*T;p.y=22*T;cam.x=p.x;cam.y=p.y;showBox=true});await pg.waitForTimeout(400);await pg.screenshot({path:out+'/l2.png'});
  await pg.evaluate(()=>{load(2);showBox=false;p.x=25*T;p.y=24*T;cam.x=p.x;cam.y=p.y});await pg.waitForTimeout(400);await pg.screenshot({path:out+'/l3.png'})}
 const m=await b.newPage({viewport:{width:390,height:760},hasTouch:true,isMobile:true});m.on('pageerror',e=>errs.push(e.message));
 await m.goto(pg.url());if(out)await m.screenshot({path:out+'/m0.png'});await m.tap('[data-go="0"]');
 const x0=await m.evaluate(()=>p.x);await m.dispatchEvent('[data-k=right]','pointerdown',{pointerId:1});await m.waitForTimeout(600);await m.dispatchEvent('[data-k=right]','pointerup',{pointerId:1});
 ok(await m.evaluate(()=>p.x)>x0+20,'タッチボタンで歩ける');if(out)await m.screenshot({path:out+'/m1.png'});
 ok(!errs.length,'JSエラーなし '+errs.join());await b.close();process.exit(bad?1:0);
})();
