// 使い方: node shiritori/tests/check.js          … 動作の検査(約30秒)
//        node shiritori/tests/check.js 保存先   … 画面の撮影だけ。検査と同時に走らせてよい
// 言葉のデータの決まりと、画面を実際に操作したときの流れを確かめる。
const {chromium}=require('playwright'),path=require('path');
const url='file://'+path.resolve(__dirname,'../index.html'),out=process.argv[2];
let bad=0;const ok=(c,m,x='')=>{console.log((c?'OK  ':'NG  ')+m+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
(async()=>{
 const b=await chromium.launch(),errs=[];
 const open=async(o={},seed=1,speed=20)=>{
  const p=await b.newPage({viewport:{width:390,height:760},...o});p.on('pageerror',e=>errs.push(e.message));p.on('requestfailed',r=>errs.push('読めない '+r.url()));p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errs.push('外部通信 '+r.url())});
  await p.addInitScript(s=>{Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},seed);
  await p.goto(url+'?speed='+speed);await p.evaluate(()=>document.fonts.ready);return p};
 const until=(p,...ph)=>p.waitForFunction(a=>a.includes(G.phase)&&(G.phase==='me'||!document.getElementById('sheet').hidden),ph,{timeout:12000}).then(()=>p.evaluate(()=>G.phase),async()=>{throw Error('止まった: '+errs+await p.evaluate(()=>JSON.stringify([G.phase,G.c,G.m,G.hold,G.log,$('next').textContent,$('bub').textContent,$('sheet').hidden,$('sheet').textContent,$('word').value,tws.length])))});
 const begin=async p=>{await p.click('#c0');await until(p,'me')};
 const put=async(p,o)=>p.evaluate(o=>{const{combo,...v}=o;Object.assign(G,v);if(!combo)G.done=new Set(COMBO.map(c=>c.name));V.n=G.m;meter();sayNext()},o);
 const type=async(p,w)=>{await p.fill('#word',w);await p.press('#word','Enter')};


 // 1. データと 2. 流れ
 const data=async()=>{let p=await open();
 const d=await p.evaluate(()=>{
  const kana=/^[ぁ-ゖー]+$/,all='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ'.split(''),r={};
  r['さきちの言葉はすべてひらがな・「ん」で終わらない']=own.filter(o=>!kana.test(o.w)||tail(o.w)==='ん'||!CAT[o.cat]||!o.say).map(o=>o.w);
  r['出まかせも「ん」で終わらず、実在の言葉でない']=fibs.filter(o=>!kana.test(o.w)||tail(o.w)==='ん'||common.has(o.w)||!'faotbs'.includes(o.cat)).map(o=>o.w);
  r['さきちの言葉に重複なし']=own.map(o=>o.w).concat(fibs.map(o=>o.w)).filter((w,i,a)=>a.indexOf(w)!==i);
  r['どの字でも、さきちが2語以上言える']=all.filter(c=>own.filter(o=>head(o.w)===c).length+fibs.filter(o=>head(o.w)===c).length<2);
  const m={};for(const k in HAND)for(const w of HAND[k].split(/\s+/))(m[w]??=[]).push(k);
  r['種類分けに重複なし']=Object.entries(m).filter(([,k])=>k.length>1);r['種類分けはすべてひらがな']=Object.keys(m).filter(w=>!kana.test(w));
  r['さきちの言葉の種類が辞書と同じ']=own.filter(o=>cats.get(o.w)!==o.cat).map(o=>[o.w,o.cat,cats.get(o.w)]);
  r['場所の言葉は言えて「ん」で終わらず、重複なし']=PLACE.flatMap(p=>p.words.split(' ')).filter((w,i,a)=>!kana.test(w)||tail(w)==='ん'||NG.test(w)||a.indexOf(w)!==i||!catOf(w));
  r['場所は8か所。どこもセリフ・色・背景がある']=PLACE.length===9?PLACE.slice(1).filter(p=>!p.bg||!p.lines.length||p.rug.length!==3).map(p=>p.id):['数'];
  r['組み合わせの言葉は実在して言える']=COMBO.flatMap(c=>[...c.a,...c.b].filter(w=>w[0]==='@'?!CAT[w[1]]:!kana.test(w)||tail(w)==='ん'||!catOf(w)).map(w=>c.name+':'+w));
  r['組み合わせに名前の重複なし・動きがある']=COMBO.filter((c,i)=>COMBO.findIndex(x=>x.name===c.name)!==i||!ACT[c.act]||!c.line).map(c=>c.name);
  r['危ない食べ物は食べない']=[...dame].filter(w=>catOf(w)!=='dame');
  const probe='りんご いちご ささみ ほね さんぽ そうじき こたつ ソファ ボール ねこ いぬ とり じてんしゃ でんしゃ ぬいぐるみ びょういん おふろ かみなり ゆき うみ こうえん つめきり まくら ふとん ポテト リード スマホ どんぐり たまご ごりら らっぱ くるま ざぶとん'.split(' '),want=[...'ffffosbbtaaaootsssooosbbfttofatob'];
  r['身近な33語の種類']=probe.map((w,i)=>[w,catOf(hira(w)),want[i]]).filter(a=>a[1]!==a[2]);
  r['むずかしい言葉は首かしげ']=['けいざい','みんしゅしゅぎ','てつがく'].filter(w=>catOf(w)!=='q');
  const T=[['らーめん','ん'],['りーだー','た'],['きんぎょ','よ'],['りんご','こ'],['はなぢ','し'],['みかづき','き'],['こおろぎ','き'],['そふぁ','あ'],['らっぱ','は'],['あっ','つ'],['しゃつ','つ'],['かなづち','ち']];
  r['最後の字の決まり']=T.filter(([w,c])=>tail(w)!==c).map(([w])=>[w,tail(w)]);
  r['入力の読み取り']=[['ﾘﾝｺﾞ','り','りんご'],['リンゴ','り','りんご'],['林檎','り','りんご'],['犬','い','いぬ'],[' ねこ。','ね','ねこ'],['電車','て','でんしゃ'],['骨','ほ','ほね'],['ゴリラ','こ','ごりら']].filter(([t,c,w])=>read(t,c).w!==w).map(([t,c])=>[t,read(t,c)]);
  r['断る入力']=[['','あ'],['ー','あ'],['apple','あ'],['いぬ','ね']].filter(([t,c])=>!read(t,c).err);
  return r});
 for(const k in d)ok(!d[k].length,k,d[k]);
 console.log('    ',await p.evaluate(()=>`さきち ${own.length}語 / 出まかせ ${fibs.length} / 種類分け ${cats.size}語 / 一般語 ${common.size}語 / 漢字 ${kanji.size}`));

 // 2. 流れ
 await begin(p);ok(await p.evaluate(()=>G.m===10&&G.used.size===1&&!!G.c),'さきちから始まる');
 await put(p,{c:'ほ',cat:'',love:'f',m:10,gap:-9});await type(p,'ねこ');ok(await p.evaluate(()=>G.phase==='me'&&$('next').className==='bad'&&G.m===10),'字が合わないと言い直し');
 await type(p,'ぽてと');await until(p,'me');ok(await p.evaluate(()=>G.m===30&&head(G.log[2]?hira(G.log[2]):'')==='と'),'大好きな種類は+20、さきちが続ける',await p.evaluate(()=>[G.m,G.log]));
 await put(p,{c:'り',gap:-9});await type(p,'林檎');await until(p,'me');ok(await p.evaluate(()=>G.m===40&&blocks.some(b=>b.ch==='ん')),'同じ種類は半分・「ん」は食べ残す',await p.evaluate(()=>[G.m,blocks.map(b=>b.ch)]));
 await put(p,{c:'り',gap:-9});await type(p,'りんご');ok(await p.evaluate(()=>$('next').textContent.includes('さっき')&&G.m===40),'同じ言葉は言い直し');
 await put(p,{c:'そ',gap:-9});await type(p,'掃除機');await until(p,'me');ok(await p.evaluate(()=>G.m===30),'こわい言葉は−10',await p.evaluate(()=>G.m));
 await put(p,{c:'け',gap:-9});await type(p,'けいざい');await until(p,'me');ok(await p.evaluate(()=>G.m===34),'むずかしい言葉は+4',await p.evaluate(()=>G.m));
 await put(p,{c:'く',gap:99});await p.evaluate(()=>{own.forEach(o=>{if(head(o.w)==='る')G.used.add(o.w)})});
 await put(p,{c:'さ'});await type(p,'さる');ok(await until(p,'judge')==='judge','困ると出まかせを言う');
 const f=await p.evaluate(()=>[G.m,$('sheet').textContent]);await p.click('#c1');await until(p,'me');ok(await p.evaluate(m=>G.m===m-5&&G.no.size===1&&!store.dict.length,f[0]),'ナシは−5、辞書に載らない',await p.evaluate(()=>[G.m,G.no.size]));
 await put(p,{c:'あ',gap:99,cat:'q'});await type(p,'あひる');await until(p,'judge');const m0=await p.evaluate(()=>G.m);await p.click('#c0');await until(p,'me');
 ok(await p.evaluate(m=>G.m===m+15&&store.dict.length===1&&JSON.parse(localStorage.sakichi).dict.length===1,m0),'アリは+15、辞書に残る',await p.evaluate(()=>[G.m,store]));
 await put(p,{c:'も',gap:-9});await type(p,'もちょぽぬ');await p.waitForSelector('#btns.many button');await p.click('#c7');await until(p,'me');ok(await p.evaluate(()=>$('word').value==='もちょぽぬ'&&!G.used.has('もちょぽぬ')),'知らない言葉は「いいなおす」で戻れる');
 await p.press('#word','Enter');await p.waitForSelector('#btns.many button');await p.click('#c1');await until(p,'me');ok(await p.evaluate(()=>catOf('もちょぽぬ')==='a'&&store.dict.length===2),'教えた言葉を覚える');
 ok(await p.evaluate(()=>{G.used.clear();for(let i=0;i<60;i++)if(chooseOwn('も').w==='もちょぽぬ')return true}),'教えた言葉をさきちも使う');
 await put(p,{c:'た',m:75,cat:'',love:'a',gap:-9});await type(p,'たいやき');await until(p,'me');ok(await p.evaluate(()=>G.m===87&&!G.hold&&$('num').textContent==='87'&&$('rest').textContent==='うずうず! あと 2'),'87ではまだ。表示は「87」「あと 2」',await p.evaluate(()=>G.m));
 await put(p,{c:'か',gap:-9});await type(p,'かえる');await until(p,'me');ok(await p.evaluate(()=>G.hold&&G.m===89&&$('num').textContent==='89'&&$('full').hidden&&$('stage').classList.contains('hold')),'89でがまん開始');
 await put(p,{c:'て'});await type(p,'てつがく');await until(p,'me');ok(await p.evaluate(()=>!G.hold&&G.m===70&&$('num').textContent==='70'),'がまん中のむずかしい言葉は70へ',await p.evaluate(()=>[G.hold,G.m]));
 await put(p,{c:'つ',m:89,hold:true,cat:'a'});await type(p,'つばめ');await until(p,'me');ok(await p.evaluate(()=>G.hold),'同じ種類ではとどめにならない');
 await put(p,{c:'つ'});await type(p,'つみれ');ok(await until(p,'over')==='over','とどめで「わん!」');ok(await p.evaluate(()=>$('sheet').textContent.includes('さきちの まけ')&&store.best>0&&store.plays===1),'勝ちの画面と記録');
 await p.click('#c0');await until(p,'me');ok(await p.evaluate(()=>G.m===10&&G.turns===0&&G.used.size===1&&$('wan').hidden),'もう一回で最初から');
 await put(p,{c:'う'});await type(p,'うどん');await until(p,'over');ok(await p.evaluate(()=>$('sheet').textContent.includes('さきちの かち')),'「ん」で負け');
  await p.close()};

 // 2b. 5つの追加
 const extra=async()=>{let p=await open({},11);await begin(p);
  ok(await p.evaluate(()=>PLACE.slice(1).every(x=>placeOf.get(x.words.split(' ')[0])===x)),'最初の言葉で各場所へ行ける');
  await put(p,{c:'う',cat:'',m:10,love:'a',gap:-9});await type(p,'うみ');await until(p,'me');
  ok(await p.evaluate(()=>SC.id==='umi'&&store.places.umi===1&&G.m===22&&$('homeA').style.display==='none'&&$('scene').innerHTML.length>500&&$('wear').innerHTML.length>50&&$('trip').hidden),'「うみ」で砂浜へ。点数は同じ',await p.evaluate(()=>[SC.id,G.m]));
  await put(p,{c:'う',cat:'',gap:-9});await type(p,'宇宙');await until(p,'me');ok(await p.evaluate(()=>SC.id==='uchu'&&SC.g<.2&&blocks.every(b=>b.y>VB.y-60&&b.y<420)),'「宇宙」で無重力。つみきは画面の中');
  await put(p,{c:'お',cat:'',gap:-9});await type(p,'おばけやしき');await until(p,'me');ok(await p.evaluate(()=>SC.id==='obake'&&$('veil').getAttribute('display')===''),'「おばけやしき」で暗くなる');
  await put(p,{c:'い',cat:'',gap:-9});await type(p,'いえ');await until(p,'me');ok(await p.evaluate(()=>SC.id==='home'&&$('homeA').style.display===''&&$('scene').innerHTML===''),'「いえ」で部屋に戻る');
  // 組み合わせ
  const non=n=>p.evaluate(n=>{G.done=new Set(COMBO.map(c=>c.name).filter(x=>x!==n));G.used=new Set},n);
  await put(p,{c:'ほ',cat:'',m:10,love:'a',gap:-9});await type(p,'ほね');await until(p,'me');await p.evaluate(()=>{G.used=new Set(['ほね']);G.done=new Set(COMBO.map(c=>c.name).filter(x=>x!=='たからもの'))});
  await put(p,{c:'す',cat:'',m:20,combo:1});await type(p,'すなば');await until(p,'me');ok(await p.evaluate(()=>G.m===42&&store.combos['たからもの'].join()==='ほね,すなば'&&G.done.size===COMBO.length),'ほね+すなばで組み合わせ。+10',await p.evaluate(()=>[G.m,store.combos]));
  ok(await p.evaluate(()=>{G.done=new Set;const t=(a,b)=>comboFor(b,[a])?.c.name;return t('こたつ','そうじき')==='ひなん くんれん'&&t('そうじき','こたつ')==='ひなん くんれん'&&t('つくえ','けーき')==='つまみぐい'&&!t('りんご','ごりら')&&!t('つくえ','ちょこ')}),'どちらの順でも成立・種類まるごとも成立・関係ない言葉は不成立');
  const acts=await p.evaluate(async()=>{const bad=[];for(const n of Object.keys(ACT)){const t=setTimeout(()=>bad.push(n+' 終わらない'),9000);await ACT[n]();clearTimeout(t);await calm();if(Math.abs(P.x-170)+Math.abs(P.y-222)+Math.abs(P.rot)+P.rug>.1)bad.push(n)}return bad});ok(!acts.length,'組み合わせの動き12種はどれも元の姿勢に戻る',acts);
  // 混ぜた出まかせ
  const mx=await p.evaluate(()=>{const bad=[],out=[];Object.assign(G,{mine:['りんご','ごりら','そうじき','けいざい','ぽてと'],mixed:new Set,used:new Set(['りんご']),no:new Set});for(const c of 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ')for(let i=0;i<30;i++){const m=mix(c);if(!m){bad.push(c+' なし');continue}out.push(m);
    const n=[...m.w].length;if(!fits(m.w,c)||tail(m.w)==='ん'||n>9||n<4||common.has(m.w)||cats.has(m.w)||NG.test(m.w)||!CAT[m.cat]||/[{}]|undefined/.test(m.say)||!m.w.endsWith(m.from[1]))bad.push(m)}return{bad:bad.slice(0,5),n:out.length,eg:[3,250,480,700,1000,1240].map(i=>out[i]&&out[i].w+'…'+out[i].say)}});
  ok(!mx.bad.length,`混ぜた出まかせ ${mx.n}個: 続く字・「ん」・長さ・実在しない、を守る`,mx.bad);console.log('     '+mx.eg.join('\n     '));
  // くすぐり
  await put(p,{c:'つ',m:89,hold:true,cat:'a',tk:0});await p.evaluate(()=>{window.poke=setInterval(()=>{if(G.phase==='rush'&&G.tk<12){const r=$('rush').getBoundingClientRect();$('rush').dispatchEvent(new PointerEvent('pointerdown',{clientX:r.width/2,clientY:300,bubbles:true,cancelable:true}))}},1)});
  await type(p,'つみれ');await until(p,'over');ok(await p.evaluate(()=>G.tk===12&&G.wan===5&&$('wan').textContent==='わわわわわん!!'&&store.wan===5&&$('sheet').textContent.includes('くすぐり 12かい')&&$('rush').hidden),'くすぐり12回で「わ」が5つ・記録',await p.evaluate(()=>[G.tk,G.wan,$('wan').textContent]));
  // ずかん・思い出
  await p.click('#c1');await p.waitForSelector('.book');const z=await p.evaluate(()=>$('sheet').textContent);ok(z.includes('たからもの')&&z.includes('ばしょ3/8')&&z.includes('わわわわわん'),'ずかんに場所・組み合わせ・記録が出る',z.slice(0,300));
  await p.click('#c0');await p.waitForFunction(()=>!$('sheet').className);ok(await p.evaluate(()=>$('sheet').textContent.includes('もう いっかい')),'ずかんから結果に戻る');
  await p.click('#c0');await until(p,'me');ok(await p.evaluate(()=>SC.id==='home'&&G.tk===0&&!G.mine.length),'もう一回で部屋に戻る');
  await p.evaluate(()=>{store.mem['すなば']=[2,today()-1];store.day=today()-1;store.dict.push({w:'るなねこ',cat:'a',say:'',by:'sakichi',d:today()-1});save()});
  ok(await p.evaluate(()=>recall('すなば')==='「すなば」 3かいめ! すきなの?'&&recall('ほね').includes('さっきも')&&recall('いす')===''&&(store.mem['x']=[1,today()-1],recall('x').includes('きのう いってたね'))),'前に言った言葉を覚えている',await p.evaluate(()=>[recall('すなば'),recall('ほね')]));
  await p.evaluate(()=>{delete store.mem.x;save()});await p.reload();await p.evaluate(()=>document.fonts.ready);ok(await p.evaluate(()=>hello())===await p.evaluate(()=>HELLO.yesterday),'次の日に開くと「きのうも きたね」');
  await p.evaluate(()=>{store.day=today()-9});ok((await p.evaluate(()=>hello())).startsWith('9にちぶり'),'久しぶりのあいさつ');
  await p.click('#c1');await p.waitForSelector('.book');await p.click('#c1');await p.click('#c1');await until(p,'title').catch(()=>{});await p.waitForFunction(()=>$('sheet').className==='');ok(await p.evaluate(()=>!Object.keys(store.mem).length&&!store.dict.length&&!store.plays&&JSON.parse(localStorage.sakichi).plays===0&&hello()===HELLO.first),'「わすれて もらう」で全部消える');
  // 古い保存
  await p.evaluate(()=>localStorage.setItem('sakichi',JSON.stringify({best:7,plays:3,dict:[{w:'どすこいぬ',cat:'a',say:'すもうを とる いぬ。',by:'sakichi',day:'2026/12/30'}]})));await p.reload();await begin(p);ok(await p.evaluate(()=>store.best===7&&store.dict[0].w==='どすこいぬ'&&Object.keys(store.places).length===0&&ago(store.dict[0].d)==='まえに'),'前の版の記録も読める');
  await p.evaluate(()=>{G.used=new Set(['ほね']);G.done=new Set;G.c='す';G.hint=0;hint()});ok((await p.evaluate(()=>$('bub').textContent)).includes('「ほね」に あう「す」'),'待っていると組み合わせのヒント');
  await p.close()};

 // 3. 通しで遊ぶ。思いつく言葉を順に言う遊び手
 const turns=[],fun=[];let stuck=0;
 const round=async s=>{
  const p=await open({},s,60);await begin(p);let i=0;
  for(;i<60;i++){
   const w=await p.evaluate(()=>{const a=Object.values(HAND).join(' ').split(' ').filter(w=>fits(w,G.c)&&!G.used.has(w)&&tail(w)!=='ん'&&[...w].length<6),c=[...common].filter(w=>fits(w,G.c)&&!G.used.has(w)&&tail(w)!=='ん');return Math.random()<.8&&a.length?pick(a):pick(c)});
   if(!w){stuck++;break}await type(p,w);let ph=await until(p,'me','judge','over');if(ph==='judge'){await p.click(await p.evaluate(()=>Math.random()<.75?'#c0':'#c1'));ph=await until(p,'me','over')}if(ph==='over')break}
  turns.push(await p.evaluate(()=>G.turns));fun.push(await p.evaluate(()=>[Object.keys(store.combos).length,G.mixed.size,Object.keys(store.places).filter(x=>x!=='home').length]));if(i>=60)stuck++;await p.close()};
 const rounds=async()=>{await Promise.all([1,5,9].map(async a=>{for(let s=a;s<a+4;s++)await round(s)}));
 turns.sort((a,b)=>a-b);ok(!stuck,`12回とも決着。自分の番 ${turns.join(',')}`,stuck);
 console.log('     1回あたり 組み合わせ・混ぜた出まかせ・場所: '+[0,1,2].map(i=>(fun.reduce((a,f)=>a+f[i],0)/fun.length).toFixed(1)).join(' / '));
 ok(turns[6]>=6&&turns[6]<=16,'決着までの長さがほどよい',turns)};

 // 4. 画面
 const views=()=>Promise.all([['スマホ',{width:360,height:640}],['キーボード表示中',{width:390,height:400}],['小さい画面でキーボード',{width:375,height:310}],['横向き',{width:740,height:360}],['PC',{width:1280,height:720}]].map(async([n,v])=>{
  const p=await open({viewport:v},3);await begin(p);
  const r=await p.evaluate(()=>{const q=i=>$(i).getBoundingClientRect(),h=document.getElementById('head').getBoundingClientRect(),b=q('bub'),w=q('word');return{side:document.documentElement.scrollWidth<=innerWidth,input:w.bottom<=innerHeight&&w.width>150,head:h.top>=b.bottom-14&&h.bottom<q('panel').top,h:[h.top,h.bottom,b.bottom,q('panel').top]}});
  if(!out)ok(r.side&&r.input&&r.head,n+'で入力欄と顔が見える',r);if(out)await p.screenshot({path:path.join(out,`view-${v.width}x${v.height}.png`)});await p.close()}));
 const looks=async()=>{if(!out)return;                // 5. 見た目の確認用
  const p=await open({deviceScaleFactor:1},5,1);await p.waitForTimeout(700);await p.screenshot({path:path.join(out,'0-title.png')});await begin(p);
  const snap=async(n,o,w,ms)=>{await put(p,{gap:-9,...o});await type(p,w);if(n[0]==='1')await p.waitForSelector('.plus').then(()=>p.waitForTimeout(250)).then(()=>p.screenshot({path:path.join(out,'1-plus.png')}));let t=0;for(const m of ms){await p.waitForTimeout(m-t);t=m;await p.screenshot({path:path.join(out,`${n}-${m}.png`)})}await until(p,'me')};
  await snap('1-eat',{c:'り',cat:'',m:40},'りんご',[700,1500]);await snap('2-hide',{c:'そ',cat:''},'そうじき',[1500]);await snap('3-tilt',{c:'み',cat:''},'みんしゅしゅぎ',[1500,2100]);
  await snap('4-toy',{c:'ぬ',cat:''},'ぬいぐるみ',[1700]);await snap('5-run',{c:'う',cat:''},'うみ',[1300]);await snap('6-nest',{c:'こ',cat:''},'こたつ',[2300]);
await p.close()};
 // 動きを減らす設定でも最後まで遊べる
 const calm=async()=>{const p=await open({reducedMotion:'reduce'},8);await begin(p);await put(p,{c:'う',cat:'',gap:-9});await type(p,'うみ');await until(p,'me');await put(p,{c:'つ',cat:'a',hold:true,m:89});await type(p,'つみれ');ok(await until(p,'over')==='over'&&await p.evaluate(()=>SC.id==='umi'&&G.wan===1&&$('wan').textContent==='わん!!'),'動きを減らす設定で遊べる。くすぐらなくても「わん!!」');await p.close()};
 const wide=()=>Promise.all([['pc',{width:1280,height:720},'matsuri'],['land',{width:740,height:360},'yuki'],['kb',{width:375,height:310},'sora']].map(async([n,v,id])=>{const p=await open({viewport:v},3,1);await begin(p);await p.evaluate(id=>{dress(PLACE.find(x=>x.id===id));fibs.length=0;G.used=new Set(['ほね']);G.done=new Set},id);const sh=k=>p.screenshot({path:path.join(out,`w-${n}-${k}.png`)});
  await put(p,{c:'つ',cat:'',m:30,combo:1,gap:-9});await type(p,'つち');await p.waitForFunction(()=>!$('combo').hidden,null,{timeout:20000});await p.waitForTimeout(600);await sh(1);await until(p,'me');
  await put(p,{c:'つ',cat:'a',hold:true,m:89,tk:0});await type(p,'つみれ');await p.waitForFunction(()=>G.phase==='rush',null,{timeout:20000});for(let i=0;i<40;i++){await p.keyboard.press('Space');await p.waitForTimeout(25)}await sh(2);await p.waitForFunction(()=>$('wan').textContent.endsWith('ん!!')&&!$('wan').hidden,null,{timeout:20000});await p.waitForTimeout(300);await sh(3);await p.close()}));
 const looks4=ids=>async()=>{if(!out)return;const p=await open({},4,1);await begin(p);
  for(const id of ids){await p.evaluate(id=>{const x=PLACE.find(p=>p.id===id);hush();dress(x);V.n=G.m=45;meter();talk('',x.lines[0])},id);await p.waitForTimeout(id==='matsuri'||id==='yuki'||id==='sui'?2600:900);await p.screenshot({path:path.join(out,'p-'+id+'.png')})}await p.close()};
 const looks5=async()=>{if(!out)return;const p=await open({},9,1);await begin(p);const sh=n=>p.screenshot({path:path.join(out,n+'.png')});
  await put(p,{c:'う',cat:'',m:30,gap:-9});await type(p,'うみ');await p.waitForFunction(()=>!$('trip').hidden);await p.waitForTimeout(480);await sh('q1-trip');await until(p,'me');
  await p.evaluate(()=>{G.used=new Set(['ほね']);G.done=new Set});await put(p,{c:'す',cat:'',m:40,combo:1,gap:-9});await type(p,'すなば');await p.waitForFunction(()=>!$('combo').hidden,null,{timeout:20000});await p.waitForTimeout(750);await sh('q2-combo');await until(p,'me');
  await put(p,{c:'こ',cat:'',gap:99,mine:['そうじき'],m:20});await p.evaluate(()=>{fibs.length=0});await type(p,'ごりら');await p.waitForSelector('.plus.note',{timeout:20000});await p.waitForTimeout(400);await sh('q3-mix');await p.waitForFunction(()=>G.phase==='judge'&&!$('sheet').hidden,null,{timeout:20000});await p.waitForTimeout(300);await sh('q4-mixed');await p.click('#c0');await until(p,'me');
  await put(p,{c:'つ',cat:'a',hold:true,m:89,tk:0});await type(p,'つみれ');await p.waitForFunction(()=>G.phase==='rush',null,{timeout:20000});for(let i=0;i<24;i++){await p.mouse.click(120+i%5*40,260+i%4*40);await p.waitForTimeout(45);if(i===15)await sh('q5-rush')}
  await p.waitForFunction(()=>$('wan').textContent.endsWith('ん!!')&&!$('wan').hidden,null,{timeout:20000});await p.waitForTimeout(350);await sh('q6-long');await until(p,'over');await p.waitForTimeout(200);await sh('q7-end');await p.click('#c1');await p.waitForTimeout(300);await sh('q8-zukan');await p.close()};
 const looks3=async()=>{if(!out)return;
  const f=await open({},7,1);await begin(f);await put(f,{c:'こ',cat:'',m:80,gap:-9});await type(f,'こたつ');await f.waitForFunction(()=>!$('full').hidden,null,{timeout:20000});await f.waitForTimeout(400);await f.screenshot({path:path.join(out,'11-full.png')});await until(f,'me');await f.waitForTimeout(200);await f.screenshot({path:path.join(out,'12-hold.png')});await f.close()};
 const looks2=async()=>{if(!out)return;
  const p=await open({},6,1);await begin(p);
  await put(p,{c:'か',cat:'',gap:99,m:30});await type(p,'かえる');await p.waitForFunction(()=>G.phase==='judge'&&!$('sheet').hidden,null,{timeout:20000});await p.waitForTimeout(300);await p.screenshot({path:path.join(out,'7-judge.png')});await p.click('#c0');await until(p,'me');
  await put(p,{c:'つ',cat:'a',hold:true,m:89});await p.waitForTimeout(200);await type(p,'つみれ');await p.waitForFunction(()=>!$('wan').hidden,null,{timeout:20000});await p.waitForTimeout(420);await p.screenshot({path:path.join(out,'8-wan.png')});await until(p,'over');await p.waitForTimeout(300);await p.screenshot({path:path.join(out,'9-win.png')});
  await p.click('#c0');await until(p,'me');await put(p,{c:'う'});await type(p,'うどん');await until(p,'over');await p.waitForTimeout(300);await p.screenshot({path:path.join(out,'10-lose.png')});await p.close()};
 if(!out)await Promise.all([data(),extra(),rounds(),views(),calm()]);else await Promise.all([views(),wide(),looks(),looks2(),looks3(),looks5(),looks4(['umi','mori','uchu','obake'])(),looks4(['yuki','sui','matsuri','sora'])()]);
 ok(!errs.length,'エラーと外部通信なし',errs.slice(0,5));await b.close();console.log(bad?`NG ${bad}件`:'すべてOK');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
