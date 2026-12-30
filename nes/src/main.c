/* さきちの地底おさんぽ ファミコン版（オリジナル作品） */
#include "physics.h"
#define POKE(a,v) (*(volatile u8*)(a)=(v))
#define PEEK(a) (*(volatile u8*)(a))
extern u8 oam[256],vbuf[100];
extern u8 nmi_ready,frame,ctrl,scrollx;
#pragma zpsym("nmi_ready")
#pragma zpsym("frame")
#pragma zpsym("ctrl")
#pragma zpsym("scrollx")
void wait_nmi(void); u8 __fastcall__ read_pad(void);

#pragma bss-name(push,"ZEROPAGE")
static u8 oi,sx8,sy8; static s16 d16; static u16 cam,cx,cy,bandtop;
#pragma bss-name(pop)
static const u8 modehp[3]={5,8,99}, modeinv[3]={120,200,0};
u8 mode,lv,hp,inv,squish,band,bells,treats,oops,tick,stat,pad,padold,padnew,showbox;
u8 ring,bright,secs,mins,fr,dooralert,vb;
u16 safex,safey,checkx,checky;
static u16 ringx,ringy;
#define NF 8
u8 fk[NF],fd[NF],fs[NF],ft[NF]; u16 fx[NF],fy[NF]; static u16 fox[NF],foy[NF]; u8 nf;
static u8 digx[3],digy[3],ndig;

/* ---------- 色 ---------- */
static const u8 palbg[4][16]={
 {0x0C,0x07,0x17,0x2A, 0x0C,0x07,0x27,0x37, 0x0C,0x2A,0x25,0x30, 0x0C,0x11,0x21,0x31},
 {0x0C,0x00,0x10,0x26, 0x0C,0x07,0x27,0x37, 0x0C,0x2A,0x25,0x30, 0x0C,0x10,0x3C,0x30},
 {0x0F,0x0C,0x01,0x11, 0x0F,0x07,0x17,0x27, 0x0F,0x0A,0x14,0x24, 0x0F,0x01,0x11,0x21},
 {0x0C,0x01,0x11,0x3C, 0x0C,0x07,0x27,0x37, 0x0C,0x2A,0x25,0x30, 0x0C,0x11,0x21,0x31}};
static const u8 palsp[16]={0x0F,0x07,0x27,0x37, 0x0F,0x2B,0x28,0x30, 0x0F,0x16,0x26,0x30, 0x0F,0x13,0x23,0x30};
static u8 curpal;
static void pal_direct(u8 n){
 u8 i; curpal=n; POKE(0x2006,0x3F);POKE(0x2006,0);
 for(i=0;i<16;++i) POKE(0x2007,palbg[n][i]);
 for(i=0;i<16;++i) POKE(0x2007,(i&3)?palsp[i]:palbg[n][0]);
 POKE(0x2006,0x3F);POKE(0x2006,0);POKE(0x2006,0);POKE(0x2006,0);
}
static void pal_queue(u8 n){
 u8 i; curpal=n; vbuf[0]=0x3F;vbuf[1]=0;vbuf[2]=16;
 for(i=0;i<16;++i) vbuf[3+i]=palbg[n][i];
 vbuf[19]=0;
}

/* ---------- 音 ---------- */
static const u8 mel[64]={40,0,43,0,45,0,43,40, 38,0,0,40,0,0,0,0, 36,0,40,0,43,0,45,48, 45,0,0,43,0,0,0,0,
 41,0,45,0,48,0,45,41, 43,0,0,40,0,0,36,0, 38,0,41,0,40,0,38,33, 36,0,0,0,0,0,31,33};
static const u8 bas[16]={12,19,16,19, 9,16,12,16, 5,12,9,12, 7,14,12,7};
static const u8 J_BELL[]={52,55,60,64,0}, J_LAMP[]={43,43,50,50,0}, J_CLR[]={36,36,40,40,43,43,48,48,48,52,52,55,55,60,60,60,0}, J_DOOR[]={38,38,33,33,0};
static const u8* jing; static u8 jt,mt,ms,quiet;
static void sfx(u8 v,u8 sw,u8 lo,u8 hi){POKE(0x4000,v);POKE(0x4001,sw);POKE(0x4002,lo);POKE(0x4003,hi);}
static void noise(u8 p){POKE(0x400C,0x05);POKE(0x400E,p);POKE(0x400F,0x18);}
static void jingle(const u8* p){jing=p;jt=0;}
static void sound(void){
 u8 n;
 if(jing){ if(!jt){ n=*jing; if(!n) jing=0; else{++jing;jt=4;sfx(0x86,0x08,perlo[n],perhi[n]|0x18);} } else --jt; }
 if(quiet){POKE(0x4008,0x80);return;}
 if(!mt){ mt=9;
  n=mel[ms&63]; if(n){POKE(0x4004,0x43);POKE(0x4005,0x08);POKE(0x4006,perlo[n]);POKE(0x4007,perhi[n]|0x18);}
  if(!(ms&3)){n=bas[(ms>>2)&15];POKE(0x4008,0x18);POKE(0x400A,perlo[n]);POKE(0x400B,perhi[n]|0x18);}
  ++ms;
 } else --mt;
}

/* ---------- 画面の土台 ---------- */
static void hide_from(void){ while(oi){oam[oi]=0xF8;oi+=4;} }
static void step(void){ sound(); wait_nmi(); padold=pad; pad=read_pad(); padnew=pad&~padold; ++tick; }
static void off(void){
 u8 i=0; oi=0; do{oam[i]=0xF8;i+=4;}while(i); vbuf[0]=0; wait_nmi();
 POKE(0x2001,0); ctrl=0x88; scrollx=0;
}
static void on(void){ vbuf[0]=0; wait_nmi(); POKE(0x2001,0x1E); }
static void cls(void){
 u16 i; POKE(0x2006,0x20);POKE(0x2006,0); for(i=0;i<0x800;++i) POKE(0x2007,0);
}
static void puts(u8 r,u8 c,const u8* s){
 u16 a=0x2000+((u16)r<<5)+c; POKE(0x2006,a>>8);POKE(0x2006,(u8)a); while(*s!=255){POKE(0x2007,*s);++s;}
}
static void num(u8 r,u8 c,u8 n){
 static u8 b[4]; b[0]=n>99?DIGIT+n/100:0; n%=100; b[1]=DIGIT+n/10; b[2]=DIGIT+n%10; b[3]=255; puts(r,c,b);
}
static void meta(u8 r,u8 c,u8 m){  /* 題画面用。属性は後で書く */
 static u8 b[3]; b[2]=255; b[0]=mt0[m];b[1]=mt1[m];puts(r,c,b);b[0]=mt2[m];b[1]=mt3[m];puts(r+1,c,b);
}
static void attr(u8 lo,u8 n,u8 v){POKE(0x2006,0x23);POKE(0x2006,lo);while(n){POKE(0x2007,v);--n;}}
#define spr(X,Y,T,A) (oam[oi]=(u8)((Y)-1),oam[oi+1]=(T),oam[oi+2]=(A),oam[oi+3]=(X),oi+=4)

/* マップの1列(16ドット幅)を vbuf に積む */
static void build_col(u8 c){
 static u8 r,m,n,a,b,left,c0; static u16 y; static const u8* q;
 n=c&31; a=0x20; if(n&16) a=0x24; b=(n&15)<<1;
 vbuf[0]=a|0x80; vbuf[1]=0x80+b; vbuf[2]=26; vbuf[29]=a|0x80; vbuf[30]=0x81+b; vbuf[31]=26;
 r=(u8)(band*13); left=3;
 q=rowp[r]+c; y=(u16)r<<4;
 for(n=0;n<13;++n){
  m=*q; if(mflag[m]&2) m=tile((u16)c<<4,y); q+=64; y+=16;
  vbuf[left]=mt0[m]; vbuf[left+29]=mt1[m]; ++left; vbuf[left]=mt2[m]; vbuf[left+29]=mt3[m]; ++left;
 }
 vb=58; c0=c&0xFE; b=0xC8+((c&15)>>1); a|=3;
 q=rowp[r]+c0;   /* 取った後もパレットは同じ */
 vbuf[58]=a;vbuf[59]=b;vbuf[60]=1; vb=62;
 m=mpal[q[0]]|(mpal[q[1]]<<2); q+=64; vbuf[61]=m|(mpal[q[0]]<<4)|(mpal[q[1]]<<6);
 for(n=1;n<7;++n){
  q+=64; b+=8; m=mpal[q[0]]|(mpal[q[1]]<<2);
  if(n<6){ q+=64; m|=(mpal[q[0]]<<4)|(mpal[q[1]]<<6); }
  vbuf[vb]=a;vbuf[vb+1]=b;vbuf[vb+2]=1;vbuf[vb+3]=m; vb+=4;
 }
 vbuf[vb]=0;
}
static void flush_direct(void){
 static u8 i,n; i=0;
 while(vbuf[i]){ POKE(0x2000,(vbuf[i]&0x80)?0x04:0); POKE(0x2006,vbuf[i]&0x3F);POKE(0x2006,vbuf[i+1]); n=vbuf[i+2]; i+=3; while(n){POKE(0x2007,vbuf[i]);++i;--n;} }
 vbuf[0]=0;
}
static void set_cam(void){ scrollx=(u8)cam; ctrl=0x88|((u8)(cam>>8)&1); }
static u16 cam_goal(void){
 static u16 m; d16=(s16)(px>>5)+(pfaceleft?-140:-104); if(d16<0) d16=0; m=((u16)lv_w[lv]<<4)-256; if((u16)d16>m) d16=m; return d16;
}
static void redraw(void){           /* 段の切りかえ: 画面を消して描き直す */
 u8 c,n; off(); cam=cam_goal(); bandtop=(u16)band*208;
 POKE(0x2000,0);
 c=cam>>4; if(c) --c; for(n=0;n<19&&c<64;++n,++c){build_col(c);flush_direct();}
 pal_direct(lv==2&&bright?3:lv); ndig=0; set_cam(); POKE(0x2000,0x88); on();
}

/* ---------- 遊び ---------- */
static void hurt(u8 back){
 if(back){px=safex;py=safey;vx=vy=0;climb=0;fall=0;ground=0;}
 if(inv) return;
 if(mode==2){ if(back) inv=40; return; }
 --hp; inv=modeinv[mode]; if(oops<255) ++oops; sfx(0x84,0x8B,0x80,0x19);
 if(!hp){px=checkx;py=checky;safex=px;safey=py;vx=vy=0;climb=0;fall=0;hp=modehp[mode];jingle(J_DOOR);}
}
static void mark(u8 x,u8 y){ got[((u16)y<<3)+(x>>3)]|=bits[x&7]; digx[ndig]=x;digy[ndig]=y;++ndig; }
static u8 trydig(u16 x,u16 y){
 if(ndig<3&&tile(x,y)==C_SOIL){mark(x>>4,y>>4);return 1;} return 0;
}
static void action(void){
 u8 d,i; u16 x=px>>5,y=py>>5;
 if(pad&K_DOWN){ d=trydig(x+1,y+15); d|=trydig(x+6,y+15); d|=trydig(x+10,y+15); }
 else { cx=pfaceleft?x-6:x+17; d=trydig(cx,y+7); if(y>16) d|=trydig(cx,y-9); }
 if(d){noise(0x0B);return;}
 ring=20; ringx=x;ringy=y; bright=200; noise(0x07); sfx(0x44,0x8A,0x20,0x1A);
 for(i=0;i<nf;++i) if(fk[i]<2){
  d16=fx[i]-x-6; if(d16<0) d16=-d16; if(d16<72){ d16=fy[i]-y-6; if(d16<0) d16=-d16; if(d16<56) fs[i]=255; }
 }
}
static void items(void){
 static u8 i,c,x,y;
 for(i=tick&1;i<4;i+=2){
  c=tile_near(i); if(c<C_BELL||c>C_LAMP||ndig>2) continue;
  x=nearx>>4;y=neary>>4; mark(x,y);
  if(c==C_BELL){++bells;jingle(J_BELL);}
  else if(c==C_TREAT){++treats;if(mode!=2&&hp<modehp[mode])++hp;sfx(0x85,0x08,0x70,0x18);}
  else {checkx=((u16)x<<9)+64;checky=((u16)y<<9)+96;hp=modehp[mode];jingle(J_LAMP);}
 }
}
static u8 onscreen(u16 x){ d16=x-cam; return d16>-24&&d16<280; }
static void foes(void){
 static u8 i,t; static u16 x,y,mx,my;
 mx=(px>>5)+6; my=(py>>5)+7;
 for(i=0;i<nf;++i){
  if(fs[i]){--fs[i];continue;}
  y=fy[i]; if(y<bandtop||y>=bandtop+208) if(fk[i]!=1) continue;
  x=fox[i]; if(fk[i]==0) x=fx[i]; if(!onscreen(x)) continue;
  if(fk[i]==0){
   if((tick^i)&1){
    if(fd[i]) ++x; else --x;
    t=tile(fd[i]?x+7:x-7,y); 
    if((mflag[t]&1)||t==C_MUSH||!(mflag[tile(fd[i]?x+5:x-5,y+8)]&1)) fd[i]^=1; else fx[i]=x;
   }
  }else if(fk[i]==1){
   if(!(tick&1)) ++ft[i];
   t=ft[i]; 
   x=fox[i]+((s8)sin64[(t>>1)&63]>>2)+((s8)sin64[(t>>1)&63]>>4); y=foy[i]+((s8)sin64[t&63]>>4);
   fx[i]=x;fy[i]=y;
  }else{
   if(ft[i]<90){++ft[i];continue;}
   y+=2; if(mflag[tile(x,y)]&1&&y>foy[i]+4){y=foy[i];ft[i]=0;} fy[i]=y;
  }
  /* 当たり判定は 6x7 だけ */
  d16=x-mx; if(d16<6&&d16>-6){ d16=y-my; if(d16<7&&d16>-7){ if(fk[i]==2){fy[i]=foy[i];ft[i]=0;} hurt(0); } }
 }
}
static u8 vis(u16 wx,u16 wy){        /* 画面内なら sx8,sy8 に変換 */
 d16=wx-cam; if(d16<0||d16>248) return 0; sx8=d16;
 d16=wy-bandtop; if(d16<-8||d16>208) return 0; sy8=(u8)d16+32; return 1;
}
static void wspr(u16 x,u16 y,u8 t,u8 a){ if(vis(x,y)) spr(sx8,sy8,t,a); }
static void draw_pug(void){
 static u8 f,i,t,a; static u16 x,y;
 if(inv&&(tick&4)) return;
 x=px>>5;y=(py>>5)-3;
 f=0; if(squish) f=18; else if(climb){ if(vy&&(tick&8)) f=6; } else if(!ground) f=6; else if(vx>12||vx<-12) f=(tick&8)?6:12;
 if(ring>8){ if(pfaceleft) wspr(x-15,y+2,S_BARK,0x41); else wspr(x+19,y+2,S_BARK,1); }
 if(!squish){ if(pfaceleft) wspr(x-2,y+8,S_SCARF,0x41); else wspr(x+6,y+8,S_SCARF,1); }
 a=pfaceleft?0x40:0; sx8=(u8)(x-cam)+(pfaceleft?9:251); sy8=(u8)(y-bandtop)+32;   /* パグは必ず画面内 */
 for(i=0;i<6;++i){ t=pug_t[f+i]; if(t) spr(sx8,sy8,t,a); if(i==2){sy8+=8; if(pfaceleft) sx8+=16; else sx8-=16;} else if(pfaceleft) sx8-=8; else sx8+=8; }
}
static void draw(void){
 static u8 i,n,a,t; static u16 x,y;
 oi=0;
 if(mode!=2){ n=modehp[mode]; t=16; for(i=0;i<n;++i){spr(t,14,i<hp?S_HEART:S_HEART0,2);t+=9;} }
 t=200; for(i=0;i<3;++i){spr(t,14,(i<bells||(dooralert&4))?S_BELL8:S_BELL80,1);t+=10;}
 if(showbox){ wspr((px>>5)+3,(py>>5)+3,S_HBOX,2); }
 draw_pug();
 for(i=0;i<nf;++i){
  x=fx[i];y=fy[i];
  if(fk[i]==2){ if(ft[i]>50&&onscreen(x)) wspr(x-3,y,S_DROP,3); continue; }
  if(y<bandtop||y>=bandtop+208||!onscreen(x)) continue;
  if(fs[i]) {if(tick&16) wspr(x+4,y-16,S_ZZZ,1); n=fk[i]?8:0;}
  else n=(fk[i]?8:0)+((tick&8)?4:0);
  a=3; x-=8; y-=fk[i]?8:11; if(!fk[i]&&!fd[i]) a=0x43;
  d16=x-cam; if(d16<-7||d16>255) continue;
  sy8=(u8)(y-bandtop)+32; sx8=d16; t=(a&0x40)?1:0;
  if(d16>=0){spr(sx8,sy8,foe_t[n+t],a);spr(sx8,sy8+8,foe_t[n+2+t],a);}
  if(d16<240){sx8+=8;t^=1;spr(sx8,sy8,foe_t[n+t],a);spr(sx8,sy8+8,foe_t[n+2+t],a);}
 }
 hide_from();
}
static void queue_tiles(void){       /* 掘った土・取った物の書きかえ */
 static u8 i,n,m; static u16 a;
 i=0;
 while(ndig){ --ndig; n=digx[ndig]&31; m=digy[ndig]-(u8)(band*13);
  if(m>12) continue;
  a=((n&16)?0x2480:0x2080)+((u16)m<<6)+((n&15)<<1); m=tile((u16)digx[ndig]<<4,(u16)digy[ndig]<<4);
  vbuf[i]=a>>8;vbuf[i+1]=a;vbuf[i+2]=2;vbuf[i+3]=mt0[m];vbuf[i+4]=mt1[m]; a+=32;
  vbuf[i+5]=a>>8;vbuf[i+6]=a;vbuf[i+7]=2;vbuf[i+8]=mt2[m];vbuf[i+9]=mt3[m]; i+=10;
 }
 vbuf[i]=0;
}
static void load(void){
 u16 i; const u8* p; for(i=0;i<312;++i) got[i]=0;
 set_level(lv); bells=treats=oops=inv=squish=ring=bright=secs=mins=fr=dooralert=0; hp=modehp[mode];
 px=((u16)lv_sx[lv]<<9)+64; py=((u16)lv_sy[lv]<<9)+96; vx=vy=0; pfaceleft=climb=ground=fall=jbuf=boost=drop=0; held=K_A;
 safex=checkx=px;safey=checky=py; band=lv_sy[lv]/13;
 nf=0; p=foelist[lv];
 while(*p!=255){ fk[nf]=*p++; fx[nf]=((u16)*p++<<4)+8; fy[nf]=(u16)*p++<<4; if(fk[nf]==0) fy[nf]+=11; else if(fk[nf]==1) fy[nf]+=8;
  fox[nf]=fx[nf];foy[nf]=fy[nf];fd[nf]=0;fs[nf]=0;ft[nf]=nf*20;++nf; }
}
static void pause(void){
 u8 i=0; POKE(0x2001,0x1F); quiet=1; POKE(0x4004,0x30);
 for(;;){ step();
  if(padnew&K_ST) break;
  if(padnew&K_B){showbox^=1;draw();}
  if(padnew&K_SEL){px=checkx;py=checky;vx=vy=0;climb=0;fall=0;break;}
 }
 quiet=i; POKE(0x2001,0x1E);
}
static void play(void){
 static u8 ev,o,c; static u16 g;
 load(); redraw(); stat=1;
 for(;;){
  step();
  if(padnew&K_ST){pause();continue;}
  if(++fr==60){fr=0;if(++secs==60){secs=0;if(mins<99)++mins;}}
  if(padnew&K_B) action();
  ev=move(pad);
  if(ev&EV_JUMP) sfx(0x84,0x8C,0xD0,0x19);
  if(ev&EV_BOUNCE) sfx(0x87,0x9B,0x80,0x1A);
  if(ev&EV_THUD){squish=30;noise(0x0D);}
  if(squish)--squish; if(inv)--inv; if(ring)--ring; if(bright)--bright; if(dooralert)--dooralert;
  if(ev&EV_SPIKE) hurt(1);
  else if(ground&&!(tick&7)){ cx=px>>5;cy=(py>>5)+13; if((mflag[tile(cx,cy)]&1)&&(mflag[tile(cx+11,cy)]&1)){safex=px;safey=py;} }
  items(); foes();
  cx=(px>>5)+6; cy=(py>>5)+6;
  if(tile(cx,cy)==C_DOOR){ if(bells==3) return; if(!dooralert){dooralert=60;jingle(J_DOOR);} }
  /* 縦は13段ごとに画面切りかえ（境目で行き来しないよう4ドットの遊び） */
  if(cy+4<bandtop){--band;redraw();continue;}
  if(cy>=bandtop+212){++band;redraw();continue;}
  g=cam_goal(); o=cam>>4;
  if(g>cam){g=(g-cam+7)>>3; if(g>4)g=4; cam+=g;} else if(g<cam){g=(cam-g+7)>>3; if(g>4)g=4; cam-=g;}
  c=cam>>4;
  if(c>o) build_col(c+17); else if(c<o){ if(c) build_col(c-1); }
  else if(ndig) queue_tiles();
  else if(lv==2&&curpal!=(bright?3:2)) pal_queue(bright?3:2);
  else if(!(tick&7)){ o=(tick>>3)%3; vbuf[0]=0x3F;vbuf[1]=0x0D+o;vbuf[2]=1;vbuf[3]=palbg[curpal][0x0D+((tick>>5)+o)%3];vbuf[4]=0; }
  if(((px>>5)+20<cam)||((px>>5)>cam+250)) redraw();   /* ちょうちんへ戻った時など */
  set_cam(); draw();
 }
}
static void wait_start(u16 max){ while(max){ step(); if(padnew&(K_ST|K_A)) return; --max; } }
static u8 dg[2]={0,255};
static void intro(void){
 static const u8* const nm[3]={T_N0,T_N1,T_N2}; static const u8* const hn[3]={T_H0,T_H1,T_H2};
 off();cls(); dg[0]=DIGIT+lv+1; puts(9,6,dg); puts(9,7,T_STAGE); puts(9,11,nm[lv]); puts(13,10,T_G1); puts(15,10,T_G2); puts(20,8,hn[lv]);
 attr(0xC0,64,0xAA); pal_direct(0); POKE(0x2000,0x88); on(); wait_start(240);
}
static void clear(void){
 off();cls(); jingle(J_CLR);
 puts(8,8,lv==2?T_ALL:T_CLR); puts(12,9,T_TIME);num(12,14,mins);puts(12,17,T_MIN);num(12,19,secs);puts(12,22,T_SEC); puts(14,9,T_TRT);num(14,14,treats); puts(16,9,T_OOPS);num(16,14,oops); puts(22,8,T_OK);
 attr(0xC0,64,0xAA); pal_direct(0);POKE(0x2000,0x88);on();
 do{step();}while(!(padnew&(K_ST|K_A)));
}
static void title(void){
 u8 i,x=0,f; off();cls(); stat=0;
 puts(5,4,B_TITLE1a);puts(6,4,B_TITLE1b);puts(8,10,B_TITLE2a);puts(9,10,B_TITLE2b);
 puts(12,11,T_M0);puts(14,11,T_M1);puts(16,11,T_M2);puts(18,11,T_STAGE);
 puts(20,3,T_HOW1);puts(21,3,T_HOW2);puts(22,3,T_HOW3);
 for(i=0;i<32;i+=2){meta(26,i,C_GRASS);meta(28,i,C_ROCK2);}
 meta(24,26,C_DOOR);meta(22,26,C_ROOF);meta(24,4,C_MUSH);meta(24,20,C_LAMPON);
 attr(0xC8,16,0x55); attr(0xD8,24,0xAA); attr(0xF0,16,0); attr(0xF1,1,0x02); attr(0xF5,1,0x01); attr(0xEE,1,0x6A); attr(0xF6,1,0x04);
 pal_direct(0);POKE(0x2000,0x88);on(); f=1;
 for(;;){
  step();
  if((padnew&K_DOWN)&&mode<2)++mode; if((padnew&K_UP)&&mode)--mode;
  if((padnew&K_SEL)) mode=mode==2?0:mode+1;
  if((padnew&K_RIGHT)&&lv<2){++lv;f=1;} if((padnew&K_LEFT)&&lv){--lv;f=1;}
  if(f){vbuf[0]=0x22;vbuf[1]=0x4F;vbuf[2]=1;vbuf[3]=DIGIT+lv+1;vbuf[4]=0;f=0;}
  oi=0; ++x; spr(72,96+(mode<<4),S_BONE8,1);
  for(i=0;i<6;++i){ u8 t=pug_t[((x&8)?6:12)+i]; if(t) spr(x+((i%3)<<3),192+(i>2?8:0),t,0); } spr(x+11,200,S_SCARF,1);
  hide_from();
  if(padnew&(K_ST|K_A)){jingle(J_BELL);return;}
 }
}
void main(void){
 ctrl=0x88; POKE(0x2000,0x88); POKE(0x4015,0x0F); lv=0;mode=0;
 off();
 for(;;){
  title();
  for(;;){ intro(); play(); clear(); if(lv==2){lv=0;break;} ++lv; }
 }
}
