// 楽しくするための5つの要素の中身(すべて手書き): 行ける場所 / 言葉の組み合わせ / 混ぜた出まかせ / 思い出のセリフ
// 動きは index.html の「遊びの追加」にある
'use strict';

/* ---------- 言葉で行ける場所 ----------
   words を言うと、その場所へ行く。g は重力(1 = 部屋)、fl はふわふわ浮く高さ、rug は敷物の3色(影・表・明るい所)、
   bg は背景、wear はさきちの身につけるもの(顔の中心が 0,0)、amb は舞うもの */
const reps=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const sky=(a,b,id)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><rect x="-900" y="-900" width="2140" height="1220" fill="url(#${id})"/>`;
const land=(a,b)=>`<rect x="-900" y="314" width="2140" height="900" fill="${a}"/><path d="M-900 372Q-300 356 170 366T1240 372V1214H-900z" fill="${b}"/>`;
const cloud=(x,y,s=1,c='#fff')=>`<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><circle cx="-28" cy="4" r="17"/><circle cx="0" cy="-8" r="25"/><circle cx="28" cy="2" r="19"/><rect x="-44" y="2" width="90" height="20" rx="10"/></g>`;
const fir=(x,y,s,c,snow='')=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="-16" width="12" height="18" fill="#7a5236"/>${[[0,46,56],[-34,38,46],[-64,28,38]].map(([t,w,h])=>`<path d="M${-w} ${t-10}L0 ${t-10-h}L${w} ${t-10}z" fill="${c}"/>${snow&&`<path d="M${-w*.42} ${t-10-h*.58}L0 ${t-10-h}L${w*.42} ${t-10-h*.58}q${-w*.21} 12 ${-w*.42} 2q${-w*.2} 11 ${-w*.42} -2z" fill="${snow}"/>`}`).join('')}</g>`;
const tree=(x,y,s,c,d)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-9 0L-6 -60H6L9 0z" fill="#8a5a3a"/><circle cy="-92" r="46" fill="${c}"/><circle cx="-32" cy="-70" r="28" fill="${c}"/><circle cx="32" cy="-68" r="30" fill="${c}"/><circle cx="-14" cy="-106" r="15" fill="${d}"/></g>`;
const fish=(x,y,s,c,d,t)=>`<g class="swim" style="animation-duration:${t}s"><g transform="translate(${x} ${y}) scale(${s})"><path d="M20 0L42 -15V15z" fill="${d}"/><ellipse rx="27" ry="17" fill="${c}"/><path d="M-3 -16q9 16 0 32" stroke="${d}" stroke-width="5" fill="none"/><circle cx="-14" cy="-4" r="4" fill="#1b1414"/></g></g>`;
const lamp=(x,y,c)=>`<path d="M${x} ${y-26}v8" stroke="#2a1a2e" stroke-width="3"/><rect x="${x-9}" y="${y-19}" width="18" height="5" fill="#2a1a2e"/><ellipse cx="${x}" cy="${y}" rx="17" ry="16" fill="${c}"/><path d="M${x-15} ${y-5}h30M${x-15} ${y+5}h30" stroke="#0002" stroke-width="2.5"/><rect x="${x-9}" y="${y+14}" width="18" height="5" fill="#2a1a2e"/>`;
const stall=(x,c,t)=>`<g transform="translate(${x} 0)"><rect x="-70" y="196" width="8" height="126" fill="#6b4230"/><rect x="62" y="196" width="8" height="126" fill="#6b4230"/><rect x="-62" y="206" width="124" height="60" fill="#ffe2a0"/><rect x="-74" y="262" width="148" height="62" fill="#8d5638"/><rect x="-74" y="258" width="148" height="10" fill="#b5764c"/>${reps(6,i=>`<path d="M${-80+i*26.7} 172h26.7v34a13.3 13.3 0 0 1 -26.7 0z" fill="${i%2?'#fffaf0':c}"/>`)}<text y="302" text-anchor="middle" font-size="24" fill="#ffe2a0">${t}</text></g>`;

const PLACE=[
{id:'home',name:'おうち',c:'#7a5a7d',words:'うち おうち いえ へや おへや りびんぐ まいほーむ',lines:['ただいま! やっぱり おうち。','おうちの においだ!'],rug:['#2f9d89','#4fd1b5','#7ee0ca'],g:1,fl:0},

{id:'umi',name:'うみ',c:'#2f9fc2',words:'うみ うみべ すなはま はまべ びーち しま むじんとう みなと なみ なつやすみ かいすいよく うきわ おきなわ はわい やどかり なつ よっと',
 lines:['しょっぱい みずたまり、でっかい!','なみに ほえたら にげた!','すなはま ぜんぶ ほって いい?'],rug:['#c65a48','#ff8f7a','#ffc2b3'],g:1,fl:0,
 bg:sky('#58bce8','#cdf1f2','s1')+`<circle cx="300" cy="96" r="27" fill="#ffe07a"/>${cloud(80,120,.8)}${cloud(-190,90,1.1)}${cloud(500,120,1)}
 <rect x="-900" y="236" width="2140" height="90" fill="#2f9fc2"/><g class="sway"><path d="M-900 252H1240M-900 276H1240" stroke="#8fdcec" stroke-width="4" stroke-dasharray="46 60"/><path d="M-930 300H1270" stroke="#b9ecf4" stroke-width="5" stroke-dasharray="70 44"/></g>${land('#f4dca4','#e9c98a')}
 <path d="M-900 314H1240" stroke="#fff" stroke-width="7" opacity=".85"/>
 <path d="M8 336Q2 250 34 176l15 5Q22 256 30 336z" fill="#a8744a"/><g fill="#3f9d57" class="sway"><path d="M42 178q-50 -32 -76 14q42 -18 76 -4z"/><path d="M42 178q-36 -62 -72 -44q46 6 66 48z"/><path d="M42 178q12 -62 58 -56q-40 14 -50 60z"/><path d="M42 178q50 -34 74 14q-40 -20 -74 -4z"/></g><circle cx="36" cy="190" r="8" fill="#7a5236"/><circle cx="52" cy="191" r="8" fill="#8d6040"/>
 <g transform="translate(318 340)"><circle r="21" fill="#fff"/><path d="M0 -21A21 21 0 0 1 18 10L0 0zM0 0L18 10A21 21 0 0 1 -18 10z" fill="#ff7a5c"/><path d="M0 0L-18 10A21 21 0 0 1 0 -21z" fill="#ffc857"/></g>
 <g transform="translate(-190 344)"><path d="M0 0L18 -150" stroke="#fff4df" stroke-width="7"/><path d="M-72 -128Q18 -218 104 -98z" fill="#ff7a5c"/><path d="M-20 -143Q18 -210 52 -121z" fill="#fffaf0"/></g>`,
 wear:`<ellipse cy="-47" rx="74" ry="13" fill="#d9ab4a"/><path d="M-41 -49q3 -44 41 -44t41 44z" fill="#efc96a"/><path d="M-42 -50q42 13 84 0l-2 -12q-40 12 -80 0z" fill="#d8433a"/><ellipse cy="-50" rx="74" ry="9" fill="#efc96a" opacity=".45"/>`},

{id:'mori',name:'もり',c:'#4d9b52',words:'もり やま はやし じゃんぐる きゃんぷ たけやぶ さんちょう やまのぼり はいきんぐ のはら やまみち きのぼり てんと くさはら やまごや ちゃばたけ えんそく ぴくにっく おちば もみじ',
 lines:['やっほー! ……ぼくの こえだ!','きが いっぱい! えだも いっぱい!','どんぐりは たべちゃ だめ。しってる。'],rug:['#8a5522','#d98c3c','#f0b566'],g:1,fl:0,amb:'leaf',
 bg:sky('#86d0dc','#eaf6cf','s2')+`${cloud(250,96,.9)}${cloud(-220,120,1.2)}<path d="M-900 316L-420 120L-260 230L-40 96L110 232L260 130L420 250L620 90L1240 316z" fill="#7fb7a6"/><path d="M-76 128L-40 96L-6 126L-24 134L-40 122L-56 138zM590 114L620 90L654 116L636 124L620 114L606 126z" fill="#fff"/>
 ${tree(-250,330,1.3,'#4e9e4f','#7cc46a')}${tree(-96,322,1,'#63ad55','#8fd077')}${tree(10,326,1.12,'#4e9e4f','#7cc46a')}${tree(338,328,1.2,'#5aa650','#8fd077')}${tree(470,322,1,'#4e9e4f','#7cc46a')}${tree(610,332,1.3,'#63ad55','#8fd077')}${land('#8ccc66','#74b854')}
 <g transform="translate(24 366)"><rect x="-6" y="-14" width="12" height="16" rx="5" fill="#fff4df"/><path d="M-18 -11a18 15 0 0 1 36 0z" fill="#e2554a"/><circle cx="-6" cy="-17" r="3" fill="#fff"/><circle cx="7" cy="-15" r="2.5" fill="#fff"/></g>`,
 wear:`<g transform="translate(6 -58) rotate(-18)"><path d="M-30 4Q-4 -34 32 -8Q10 22 -30 4z" fill="#5aa650"/><path d="M-36 6Q0 0 30 -8" stroke="#3c7d3b" stroke-width="4" fill="none"/></g>`},

{id:'uchu',name:'うちゅう',c:'#1b1a4d',words:'うちゅう つき ほし ろけっと ちきゅう わくせい かせい どせい もくせい あまのがわ りゅうせい ながれぼし ぎんが えいせい すいせい ゆーふぉー むじゅうりょく まんげつ みかづき すぺーすしゃとる たいようけい',
 lines:['ふわふわ する…… ほねも ういてる!','つきに しっぽの あと、つけた。','ここなら ジャンプが とくい!'],rug:['#62668a','#a9adc6','#cbcee0'],g:.1,fl:12,amb:'star',
 bg:sky('#0c0e30','#3a2c74','s3')+`<g fill="#fff">${reps(90,i=>`<circle cx="${(i*197)%1500-660}" cy="${(i*83)%520-210}" r="${1+i%3*.8}" opacity="${.4+i%4*.2}"/>`)}</g>
 <g transform="translate(292 118)"><circle r="46" fill="#4aa8e0"/><path d="M-32 -24q22 -16 34 -4q-2 18 -20 18q-16 2 -14 -14zM2 6q26 -8 30 8q-6 24 -24 24q-12 -14 -6 -32zM-30 14q12 -2 14 10q-6 8 -10 2z" fill="#63c072"/><path d="M-46 0a46 46 0 0 0 46 46a60 60 0 0 1 -46 -46z" fill="#0003"/></g>
 <g transform="translate(22 150) rotate(-16)"><circle r="21" fill="#f0b566"/><ellipse rx="38" ry="9" fill="none" stroke="#ffe2a0" stroke-width="5"/><path d="M-21 0a21 21 0 0 1 42 0z" fill="#f7c67e"/></g>${land('#9a9dba','#8185a6')}
 ${[[20,340,26],[318,346,30],[-160,344,40],[480,350,44],[90,434,30]].map(([x,y,r])=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.3}" fill="#6a6e90"/><ellipse cx="${x}" cy="${y+2}" rx="${r*.86}" ry="${r*.22}" fill="#777b9d"/>`).join('')}`,
 wear:`<ellipse cy="8" rx="101" ry="93" fill="#dff3ff" opacity=".07"/><ellipse cy="8" rx="101" ry="93" fill="none" stroke="#f4f6ff" stroke-width="7"/><path d="M-78 -28Q-62 -62 -28 -72" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity=".8"/><path d="M52 -84l18 -24" stroke="#f4f6ff" stroke-width="6"/><circle cx="72" cy="-111" r="8" fill="#ff7a5c"/>`},

{id:'obake',name:'おばけやしき',c:'#2a1b3f',words:'おばけやしき おばけ ゆうれい ようかい まっくら よる やみ おはか どうくつ ほらあな きもだめし まじょ どらきゅら こうもり ろくろくび ひとだま のろい まよなか おに はか みいら',
 lines:['ててて、て つないで。て。','いま うしろ とおった?','ぼくは こわくない。あしが かってに。'],rug:['#3b1f4d','#74448f','#9464b0'],g:1,fl:0,amb:'wisp',dark:1,
 bg:sky('#2a1f45','#4a3360','s4')+`<g fill="#ffffff0a">${reps(14,i=>`<rect x="${-650+i*120}" y="-900" width="58" height="1220"/>`)}</g><g transform="translate(290 128)"><path d="M-46 74V-18a46 46 0 0 1 92 0v92z" fill="#1b1730"/><circle cx="8" cy="-6" r="26" fill="#ffe07a"/><path d="M0 -64V74M-46 10H46" stroke="#5e4478" stroke-width="7"/><path d="M-10 -6l12 -8l6 7l7 -7l12 8l-10 0l-9 8l-8 -8z" fill="#1b1730"/></g>
 <g transform="translate(28 144) rotate(-7)"><rect x="-34" y="-40" width="68" height="82" fill="#8a6a3a"/><rect x="-27" y="-33" width="54" height="68" fill="#3b2b4c"/><path d="M-18 34q0 -46 18 -48q18 2 18 48z" fill="#cbb8dd"/><circle cx="-7" cy="4" r="5" fill="#ffd34d"/><circle cx="8" cy="4" r="5" fill="#ffd34d"/><circle cx="-6" cy="5" r="2" fill="#1b1414"/><circle cx="9" cy="5" r="2" fill="#1b1414"/></g>
 <g stroke="#b9a5cc" stroke-width="2" fill="none" opacity=".7"><path d="M-20 56q30 40 86 44M-20 90q18 10 30 34M-20 20L40 96M-20 60L66 100M-20 110L14 126"/></g>
 <g class="fl"><g transform="translate(332 236)"><path d="M-27 40V-6a27 28 0 0 1 54 0v46l-9 -10l-9 10l-9 -10l-9 10l-9 -10z" fill="#f4f0ff"/><circle cx="-9" cy="-6" r="4.5" fill="#1b1414"/><circle cx="9" cy="-6" r="4.5" fill="#1b1414"/><ellipse cy="9" rx="6" ry="8" fill="#8a3b52"/></g></g>
 <g class="fl" style="animation-delay:-2s"><g transform="translate(-170 210) scale(1.3)"><path d="M-27 40V-6a27 28 0 0 1 54 0v46l-9 -10l-9 10l-9 -10l-9 10l-9 -10z" fill="#e6ddf8"/><circle cx="-9" cy="-6" r="4.5" fill="#1b1414"/><circle cx="9" cy="-6" r="4.5" fill="#1b1414"/></g></g>${land('#443050','#35243f')}`,
 wear:`<path d="M-62 -36Q0 -62 62 -36" stroke="#fff" stroke-width="8" fill="none"/><path d="M-22 -48L0 -90L22 -48Q0 -54 -22 -48z" fill="#fff"/>`},

{id:'yuki',name:'ゆきやま',c:'#7fb0d8',words:'ゆき ゆきだるま ゆきやま ふぶき すきー そり ほっかいどう なんきょく ほっきょく つらら ふゆ すけーと くりすます しろくま いぐるー こおり かまくら すのーぼーど さんた となかい',
 lines:['しろい! つめたい! しろい!','ゆき、たべても へらない!','あしあと つけるの ぼくが さいしょ!'],rug:['#9fc0da','#e3effa','#ffffff'],g:1,fl:0,amb:'snow',
 bg:sky('#7fb5e0','#e6f3fc','s5')+`<path d="M-900 316L-460 110L-300 240L-60 100L90 240L250 96L430 250L640 100L1240 316z" fill="#b8d3ea"/><path d="M-108 128L-60 100L-14 144L-40 154L-60 138L-84 158zM206 134L250 96L304 142L276 154L250 134L228 154zM-506 132L-460 110L-416 146L-460 150z" fill="#fff"/>
 ${fir(-230,330,1.5,'#3f7f74','#fff')}${fir(-70,322,1.1,'#4d9184','#fff')}${fir(14,328,1.25,'#3f7f74','#fff')}${fir(470,326,1.3,'#4d9184','#fff')}${fir(620,332,1.6,'#3f7f74','#fff')}${land('#f4f9fe','#e2edf7')}
 <g transform="translate(314 340)"><circle cy="-22" r="29" fill="#fff"/><circle cy="-66" r="21" fill="#fff"/><path d="M-29 -22a29 29 0 0 0 58 0a34 20 0 0 1 -58 0z" fill="#d5e4f2"/><rect x="-17" y="-103" width="34" height="22" rx="4" fill="#d8433a"/><rect x="-24" y="-86" width="48" height="7" rx="3" fill="#d8433a"/><circle cx="-7" cy="-69" r="3" fill="#1b1414"/><circle cx="7" cy="-69" r="3" fill="#1b1414"/><path d="M0 -64l-17 5l17 3z" fill="#f08a3c"/><path d="M-20 -48q20 10 40 0" stroke="#4fd1b5" stroke-width="8" fill="none" stroke-linecap="round"/></g>`,
 wear:`<path d="M-58 -40Q-50 -92 0 -92T58 -40Q0 -62 -58 -40z" fill="#d8433a"/><path d="M-62 -34Q0 -62 62 -34L58 -50Q0 -78 -58 -50z" fill="#fff4df"/><path d="M-36 -80q8 8 16 0q10 9 20 0q10 9 20 0q8 8 16 0" stroke="#fff4df" stroke-width="5" fill="none"/><circle cy="-98" r="14" fill="#fff4df"/>`},

{id:'sui',name:'うみの なか',c:'#0c5f8d',words:'かいてい くじら いるか たこ さめ まんぼう くらげ りゅうぐうじょう だいびんぐ にんぎょ みずうみ ひとで さんご えい ぷーる かめ さかな たつのおとしご うつぼ わかめ',
 lines:['ぶくぶく…… しゃべれる! なんで?','さかなと めが あった。','いぬかき、ほんものの でばん!'],rug:['#1d7a68','#3fae8a','#79d6ae'],g:.35,fl:9,amb:'bubble',
 bg:sky('#1287b4','#0a4a75','s6')+`<g fill="#ffffff12">${reps(7,i=>`<path d="M${-500+i*190} -900h70l110 1220h-150z"/>`)}</g>${fish(40,150,.85,'#ffb13d','#e2742c',7)}${fish(300,190,.7,'#ff8f9a','#d8506a',9)}${fish(-190,130,1.2,'#8fd3ff','#4b86d8',11)}${fish(500,150,1.1,'#ffe07a','#d9a52c',8)}
 <g class="sway" stroke-linecap="round" fill="none" stroke-width="13"><path d="M12 330q-20 -34 0 -66t-4 -62" stroke="#2f9d5e"/><path d="M36 332q18 -28 2 -54t6 -44" stroke="#45b86f"/><path d="M-140 332q-24 -44 0 -84t-4 -72M480 332q22 -40 2 -74t8 -64" stroke="#2f9d5e"/></g>
 <g stroke="#ff7f8f" stroke-width="13" stroke-linecap="round" fill="none"><path d="M318 334v-56M318 306l-20 -20v-16M318 296l20 -22v-14"/></g><g stroke="#c77ad8" stroke-width="12" stroke-linecap="round" fill="none"><path d="M-230 334v-70M-230 300l-26 -24M-230 290l24 -30"/></g>${land('#e3cc96','#cfb378')}
 <g transform="translate(60 378) rotate(14)"><path d="M0 -17L5 -5L17 -5L8 3L11 15L0 8L-11 15L-8 3L-17 -5L-5 -5z" fill="#ff9a4d"/></g>`,
 wear:`<path d="M-78 -28Q0 -62 78 -28" stroke="#1d2138" stroke-width="9" fill="none"/><rect x="-46" y="-76" width="92" height="38" rx="18" fill="#ffc857"/><rect x="-38" y="-69" width="76" height="24" rx="12" fill="#8fe0ff"/><path d="M-26 -52l14 -14M-14 -52l9 -9" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`},

{id:'matsuri',name:'おまつり',c:'#3b2358',words:'まつり おまつり なつまつり はなび ぼんおどり やたい おみくじ きんぎょすくい わたあめ りんごあめ おみこし たいこ ゆかた よみせ しゃてき ひょっとこ はなびたいかい わっしょい せんこうはなび うちあげはなび たこやき',
 lines:['わっしょい! わっしょい!','ドーンは こわい。でも きれい!','やたい、ぜんぶ よる。'],rug:['#a32626','#d8433a','#ef7566'],g:1,fl:0,amb:'fire',
 bg:sky('#181a45','#6a3a70','s7')+`<g fill="#fff" opacity=".7">${reps(40,i=>`<circle cx="${(i*211)%1500-660}" cy="${(i*67)%330-190}" r="${1+i%3*.5}"/>`)}</g>
 ${stall(20,'#e2554a','わたあめ')}${stall(330,'#3f8fd0','たこやき')}${stall(-160,'#4fae6a','くじ')}${stall(510,'#e59a2f','やきそば')}
 <path d="M-520 96Q-260 150 -20 96T360 96T900 96" stroke="#2a1a2e" stroke-width="4" fill="none"/>${[-440,-340,-240,-140,-60,20,85,265,320,400,480,560,640].map((x,i)=>lamp(x,138+Math.sin((x+20)/190*3.14)*(x<-20?-16:14),i%2?'#ff8a5c':'#ffc857')).join('')}${land('#7a5644','#694737')}`,
 wear:`<g transform="translate(0 -44)"><path d="M-68 10Q0 -26 68 10" stroke="#fff" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M-50 -6l8 13M-30 -13l7 13M-9 -16l5 13M13 -16l4 13M35 -12l3 13M54 -4l1 11" stroke="#3f8fd0" stroke-width="5"/><path d="M58 -2l20 -16M60 4l24 -2" stroke="#fff" stroke-width="11" stroke-linecap="round"/></g>`},

{id:'sora',name:'そらの うえ',c:'#4aa3e3',words:'そら くも ひこうき ききゅう てんごく にじ ぱらしゅーと へりこぷたー つばさ たいよう こいのぼり たこあげ ほしぞら はね かみひこうき ぱいろっと てんし ゆうやけ あおぞら',
 lines:['くも、のれた! わたあめの あじ!','したは みない。ぜったい みない。','ぼくの しっぽ、プロペラかも。'],rug:['#9fcbea','#ffffff','#eaf6ff'],g:.6,fl:14,amb:'',
 bg:sky('#4aa3e3','#d6f1ff','s8')+`<g fill="none" stroke-width="13">${['#ff7f6e','#ffb65c','#ffe07a','#8fd98a','#7cc4f5','#b79be8'].map((c,i)=>`<path d="M${-60+i*13} 330A${230-i*13} ${230-i*13} 0 0 1 ${400-i*13} 330" stroke="${c}"/>`).join('')}</g>${cloud(18,170,.8)}${cloud(316,140,.9)}${cloud(-230,190,1.5)}${cloud(540,130,1.4)}${cloud(-430,90,1.2)}
 <g class="fl"><g transform="translate(-130 150)"><ellipse rx="42" ry="48" fill="#ff7a5c"/><ellipse rx="17" ry="48" fill="#ffe07a"/><path d="M-22 42L-12 72M22 42L12 72" stroke="#6d4a3a" stroke-width="3"/><rect x="-14" y="70" width="28" height="20" rx="4" fill="#a8744a"/></g></g>
 <rect x="-900" y="330" width="2140" height="900" fill="#eef8ff"/><g fill="#fff">${reps(22,i=>`<circle cx="${-640+i*76}" cy="${338+i%3*7}" r="${40+i%4*8}"/>`)}</g><g fill="#dceefb">${reps(12,i=>`<ellipse cx="${-600+i*140}" cy="${424+i%2*16}" rx="58" ry="12"/>`)}</g>`,
 wear:`<path d="M0 78Q70 20 92 -46M0 78Q90 40 122 -20" stroke="#fff" stroke-width="3" fill="none"/><ellipse cx="94" cy="-74" rx="24" ry="29" fill="#ff7a5c"/><ellipse cx="128" cy="-46" rx="22" ry="27" fill="#ffc857"/><ellipse cx="87" cy="-84" rx="6" ry="9" fill="#fff" opacity=".6"/><ellipse cx="122" cy="-55" rx="5" ry="8" fill="#fff" opacity=".7"/>`}
];
const placeOf=new Map();for(const p of PLACE)for(const w of p.words.split(' '))placeOf.set(w,p);

/* ---------- 言葉の組み合わせ ----------
   名前|動き|こちらの言葉|あちらの言葉|さきちのひとこと。@f などは種類まるごと。言った順は問わない */
const COMBO=`
たからもの|dig|ほね|すなば つち にわ うらにわ すな のはら はたけ あな すなはま しゃべる すこっぷ もぐら|ここに うめる。ひみつだよ。
ひなん くんれん|hide|そうじき ちゃいむ めざまし|@b|ひなん かんりょう!
いぬ たい ねこ|stare|いぬ こいぬ しばいぬ ぱぐ|ねこ こねこ のらねこ みけねこ くろねこ|さきに めを そらしたら まけ。
おつきみ|cheer|つき みかづき まんげつ すすき つきみ|だんご おだんご もち おもち うさぎ|つきより だんご!
おにたいじ|run|もも ももたろう きびだんご おに|さる いぬ きじ おに こいぬ|きびだんご くれたら いく!
さるかに がっせん|run|さる|かに かき くり はち うす おにぎり|ぼくは かきの みかた。
うさぎと かめ|run|うさぎ|かめ|ぼくは ゴールで ねてる。
ゆきの こいぬ|run|ゆき ゆきだるま ふゆ|いぬ こいぬ にわ|にわ かけまわる!
こたつの ねこ|stare|こたつ|ねこ こねこ のらねこ みけねこ くろねこ|ぼくの ばしょ、とられた……
どろぼうねこ|run|ねこ こねこ のらねこ みけねこ くろねこ|さかな まぐろ かつお かつおぶし さんま さけ あじ にぼし めだか きんぎょ いわし|まて まて まてー!
おべんとう|cheer|おにぎり おむすび おべんとう べんとう すいとう さんどいっち たまごやき おやつ|やま もり のはら そと うみ えんそく ぴくにっく ばす さんぽみち|おかずは はんぶんこ ね。
カレーの よかん|sniff|じゃがいも にく ぎゅうにく ぶたにく とりにく いも かれー|かれー かれーらいす らいす こめ りんご なす なべ|このにおい…… カレーだ!
あめでも さんぽ|cheer|あめ おおあめ つゆ みずたまり かえる|かさ ながぐつ かっぱ れいんこーと てるてるぼうず|ぬれても いく!
おへそ かくせ|hide|かみなり いなずま|おなか へそ おへそ たいこばら|とられる! おへそ とられる!
なげて なげて|run|ぼーる ふりすびー|いぬ こいぬ にわ やきゅう さっかー てにす ばっと こども そと|とってくる! かえさないけど!
おやすみなさい|sleep|ひつじ ゆめ よる ねごと いびき あくび ごろね|まくら もうふ べっど ねどこ ひざ|ひつじが いっぴ…… すや。
はな ちがい|sniff|はな ひまわり ちゅーりっぷ ばら たんぽぽ さくら あさがお|ちょうちょ はち みつばち てんとうむし ちょう におい|ぼくの はなは ぺちゃんこ。
つまみぐい|beg|つくえ てーぶる おさら さら れいぞうこ|@f|したで まってる。ずっと まってる。
かたっぽ どこ|sniff|くつした くつ すりっぱ てぶくろ|いぬ こいぬ ぬいぐるみ せんたくき せんたく ごみばこ そふぁ すきま|しらない。ぼくじゃ ない。
ついて きて|hide|おばけ ゆうれい ようかい おばけやしき|といれ おはか よる ろうか かがみ|ひとりじゃ いけない……
ひもか へびか|startle|へび|ひも ろーぷ ほーす けーぶる りーど なわ なわとび けいと|うごいた! いま うごいた!
つるっ|slip|ばなな|さる ごりら すべりだい くつ ろうか みち かわ|かわは だれが すてたの!
どっちが さき|tilt|たまご めだまやき|にわとり ひよこ とり ひな|かんがえたら おなか すいた。
ごろごろ テレビ|sleep|てれび ちゃんねる|そふぁ こたつ ぽてち ぽてとちっぷす おかし せんべい まくら|5ふんで ねた。
たなばた|cheer|ささ たんざく たなばた|ほし あまのがわ ねがい ねがいごと ぱんだ おりひめ|まいにち さんぽ できますように。
だれか きた|startle|ちゃいむ どあ べる|あしおと ともだち てがみ にもつ だんぼーる どろぼう まど|だれ! だれ! だれー!
はこの なか|hide|だんぼーる はこ ふくろ ばけつ|ねこ こねこ いぬ こいぬ すきま のらねこ|はいった。もう でない。
やきいも|sniff|いも さつまいも|おちば はっぱ もみじ たきび ひ あき|いしやーきいもー!
はみがきの じかん|startle|はみがき はぶらし|@f|たべた あと!? いま!?`
.trim().split('\n').map(l=>{const[name,act,a,b,line]=l.split('|');return{name,act,a:a.split(' '),b:b.split(' '),line}});

/* 組み合わせに出るが、辞書や種類分けに無い言葉 */
const MORE={a:'ももたろう おりひめ みつばち',t:'たんざく',q:'おへそ ねがいごと'};

/* ---------- 混ぜた出まかせ: 前の言葉{A}の種類 × 後ろの言葉{B}の種類で文を作る ---------- */
const MIX_A={f:['{A}の あじが する','{A}を たべて そだった'],a:['{A}が のってる','{A}に そっくりな'],o:['{A}に おちてた','{A}まで とんでく'],t:['{A}が ついてる','{A}に へんしん する'],b:['{A}で ねてる','{A}くらい ふかふかの'],s:['{A}より こわい','{A}から にげてきた'],q:['なんとなく {A}っぽい','{A}の とくいな']};
const MIX_B={f:['ひとくち ちょうだい。','おかわり あるよ。','のこしたら ぼくが たべる。'],a:['しっぽ みえた?','ともだちに なりたい。','よるに なると うたう。'],o:['こんど いこう。','ほって いい?','ちずには のってない。'],t:['かじって いい?','もう ぼくの。','でんちは べつうり。'],
b:['ぼくの せき。','5ふんで ねちゃう。','だれにも おしえない。'],s:['みちゃ だめ。','さきに にげて。','よんだら くる。'],q:['ぼくも よく しらない。','テストに でるよ。','いま きめた。']};

/* ---------- 思い出のセリフ ---------- */
const HELLO={first:'はじめまして。ぼく、さきち。',again:['もう いっかい? いいよ!','つぎは まけない!','さっきのは れんしゅう。'],today:['また きた! うれしい!','まってた! ずっと まってた!'],yesterday:'きのうも きたね! おぼえてるよ。',
 morning:'おはよう! さんぽ まだ?',night:'よふかし? ぼくも!'};
const GIGGLE=['こちょ','ふひっ','わひゃ','うひひ','むふっ'];
