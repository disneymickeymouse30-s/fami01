// ROMをエミュレータ(jsnes)で動かして検査: node tests/rom.js [スクショ保存先]   (必要: npm の jsnes@1.2.1, pngjs)
const fs=require('fs'),path=require('path'),{NES}=require('jsnes'),{PNG}=require('pngjs');
const R=path.join(__dirname,'..'),out=process.argv[2];let fb,bad=0;
const nes=new NES({onFrame:b=>fb=b,onAudioSample(){}});nes.loadROM(fs.readFileSync(R+'/sakichi.nes','latin1'));
const sym={};for(const l of fs.readFileSync(R+'/build/labels.txt','utf8').split('\n')){const m=l.match(/^al (\w+) \._(\w+)$/);if(m)sym[m[2]]=parseInt(m[1],16)}
const m=nes.cpu.mem,rd=(n,i=0)=>m[sym[n]+i],wr=(n,v,i=0)=>m[sym[n]+i]=v,r16=n=>rd(n)|rd(n,1)<<8,w16=(n,v,i=0)=>{wr(n,v&255,i);wr(n,v>>8,i+1)};
const B={a:0,b:1,sel:2,st:3,up:4,down:5,left:6,right:7},run=(n,...k)=>{k.forEach(x=>nes.buttonDown(1,B[x]));for(let i=0;i<n;i++)nes.frame();k.forEach(x=>nes.buttonUp(1,B[x]))};
const ok=(c,t)=>{console.log((c?'OK ':'NG ')+t);if(!c)bad=1};
const shot=n=>{if(!out)return;const p=new PNG({width:512,height:480});for(let y=0;y<480;y++)for(let x=0;x<512;x++){const c=fb[(y>>1)*256+(x>>1)],i=(y*512+x)*4;p.data[i]=c&255;p.data[i+1]=c>>8&255;p.data[i+2]=c>>16&255;p.data[i+3]=255}fs.writeFileSync(out+'/'+n+'.png',PNG.sync.write(p))};
const pos=(x,y)=>{w16('px',x*512+64);w16('py',y*512+96);w16('vx',0);w16('vy',0);wr('climb',0);wr('ground',0);wr('fall',0)},X=()=>r16('px')/512,Y=()=>r16('py')/512;
const nofoe=()=>wr('nf',0);
run(60);ok(rd('stat')===0,'題画面');shot('n0');run(3,'st');run(40);shot('n1');run(3,'st');run(40);ok(rd('stat')===1&&rd('lv')===0,'1面開始');
let x0=X();run(60,'right');ok(X()>x0+3,'歩ける');shot('n2');
let y0=Y();pos(5,5);run(20);y0=Y();run(12,'a');ok(Y()<y0-1,'ジャンプ');run(40);
nofoe();wr('hp',5);wr('inv',0);pos(16,5);run(40);ok(rd('hp')===4&&Math.abs(X()-16)>.9,'とげ: ハート-1で足場へ');
pos(5,5);run(20);wr('hp',5);wr('inv',0);
const foe=(dx,dy)=>{wr('nf',1);wr('fk',0);wr('fs',0);w16('fx',(r16('px')>>5)+6+dx);w16('fy',(r16('py')>>5)+7+dy)};
foe(9,0);run(1);ok(rd('hp')===5,'9ドット離れた虫は当たらない');foe(0,0);run(2);ok(rd('hp')===4,'重なると当たる');foe(0,0);run(50);ok(rd('hp')===4,'無敵時間');
foe(30,4);run(3,'b');ok(rd('fs')>200,'ほえると眠る');
nofoe();wr('hp',1);wr('inv',0);wr('bells',2);foe(0,0);run(2);ok(rd('hp')===5&&rd('bells')===2&&rd('stat')===1,'ハート0でも再開・鈴はそのまま');nofoe();
pos(32,11);run(90);shot('n3');run(4,'right');run(20,'right');run(3,'b');ok(rd('got',8*11+4)&4&&rd('got',8*10+4)&4,'土をほる');run(5);shot('n4');
pos(3,11);run(20);run(40,'down');run(60,'down');ok(rd('band')===1&&Y()>13,'ツタで下の段へ切りかえ');run(90);shot('n5');
run(170,'up');ok(rd('band')===0,'ツタで上の段へ戻る');
wr('band',0);pos(26,3);run(40);{const y=Y();run(4,'down','a');run(40);ok(Y()>y+1,'↓+Aで床をすりぬける')}
// 処理落ち: 走り続けて NMI 回数とゲーム側の回数を比べる
const lag=(l)=>{const t=rd('tick');run(200,'right');return 200-((rd('tick')-t)&255)};
pos(3,1.0);run(10);console.log('   処理落ち(200フレーム中) 1面:',lag());
wr('bells',3);pos(44,21);wr('band',1);run(30);shot('n6');run(4,'st');run(40);run(3,'st');run(60);ok(rd('lv')===1&&rd('stat')===1,'クリアして2面へ');
run(60);shot('n7');console.log('   処理落ち 2面:',lag());pos(38,22);wr('band',1);run(100);shot('n8');
wr('bells',3);pos(44,10);wr('band',0);run(60);run(4,'st');run(40);run(3,'st');run(60);ok(rd('lv')===2,'2面をクリアして3面へ');run(40);shot('n9');
run(3,'b');run(10);shot('n10');{const n=lag();console.log('   処理落ち 3面:',n);ok(n<=6,'処理落ちはわずか')};
wr('nf',0);wr('hp',5);wr('inv',0);pos(45,13);wr('band',1);let sq=0;for(let i=0;i<130;i++){run(1);sq=Math.max(sq,rd('squish'))}ok(rd('hp')===5&&sq>0,'高い所から落ちてもダメージなし');
run(3,'st');run(5);let t=X();run(30,'right');ok(X()===t,'ポーズ');run(3,'st');run(30,'left');ok(X()!==t,'ポーズ解除');
wr('bells',3);pos(52,36);wr('band',2);run(60);shot('n11');run(4,'st');run(40);ok(rd('stat')===0,'全面クリアで題画面へ');
process.exit(bad);
