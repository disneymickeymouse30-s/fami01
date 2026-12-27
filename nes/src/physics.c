/* パグの動き。ROMとPC上の到達テストで同じこのファイルを使う */
#ifdef __CC65__
#pragma bss-name(push,"ZEROPAGE")
#endif
#include "types.h"
u16 px,py; s16 vx,vy; u8 pfaceleft,ground,climb;
static u8 tx,ty,tc; static const u8* rp;
#ifdef __CC65__
#pragma bss-name(pop)
#endif
#include "physics.h"
u8 coyote,jbuf,held,boost,drop,fall;
u8 got[312]; const u8* rowp[39];
const u8 bits[8]={1,2,4,8,16,32,64,128};
u16 nearx,neary;

void set_level(u8 n){
 u8 i; const u8* p=maps[n];
 for(i=0;i<lv_h[n];++i){rowp[i]=p;p+=64;}
}
static u8 cell(void){
 rp=rowp[ty]; tc=rp[tx];
 if(mflag[tc]&2){
  if(got[((u16)ty<<3)+(tx>>3)]&bits[tx&7]) return tc==C_LAMP?C_LAMPON:C_EMPTY;
 }
 return tc;
}
u8 tile(u16 x,u16 y){ tx=x>>4; ty=y>>4; return cell(); }
static u8 hit(u16 x,u16 y){        /* 12x13 の体が壁に入るか */
 static u8 x0,x1,y0,y1;
 x0=x>>4; x1=(x+11)>>4; y0=y>>4; y1=(y+12)>>4;
 tx=x0;ty=y0; if(mflag[cell()]&1) return 1;
 if(y1!=y0){ty=y1; if(mflag[cell()]&1) return 1;}
 if(x1!=x0){tx=x1; if(mflag[cell()]&1) return 1; if(y1!=y0){ty=y0; if(mflag[cell()]&1) return 1;}}
 return 0;
}
u8 tile_near(u8 n){
 nearx=(px>>5)+((n&1)?15:65533u); neary=(py>>5)+((n&2)?12:0);
 return tile(nearx,neary);
}
u8 move(u8 k){
 static u8 ev,vine,below,press,center,old,i,c; static s16 want,acc; static u16 x,y,cx,ny,top,np;
 ev=0; x=px>>5; y=py>>5; cx=x+6;
 want=0;
 if(k&K_RIGHT){want=51;pfaceleft=0;} else if(k&K_LEFT){want=-51;pfaceleft=1;}
 press=(k&K_A)&&!held; held=k&K_A;
 if(press) jbuf=8; else if(jbuf) --jbuf;
 if(ground) coyote=8; else if(coyote) --coyote;
 if(drop) --drop;
 center=tile(cx,y+6);
 vine=(center==C_VINE)||tile(cx,y+12)==C_VINE;
 c=tile(cx,y+13); below=(c==C_VINE);
 if(press&&(k&K_DOWN)&&ground&&c==C_PLAT){drop=12;jbuf=0;coyote=0;}
 if(!climb){
  if(((k&K_UP)&&vine)||((k&K_DOWN)&&(below||(vine&&!ground)))){climb=1;vy=0;}
 }
 if(climb){
  if(!vine&&!below) climb=0;
  else{
   vx=want>>1; fall=0; vy=0;
   if(k&K_UP){if(vine) vy=-42;} else if(k&K_DOWN) vy=48;
   if(!want){i=cx&15; if(i<8) px+=32; else if(i>8) px-=32; x=px>>5;}
   if(jbuf){climb=0; vy=(k&K_DOWN)?0:-115; jbuf=0; ev=EV_JUMP;}
  }
 }
 if(!climb){
  acc=ground?8:6;
  if(vx<want){vx+=acc; if(vx>want) vx=want;} else if(vx>want){vx-=acc; if(vx<want) vx=want;}
  if(vy<0&&!held&&!boost) vy+=13; else vy+=7;
  if(vy>144) vy=144;
  if(vy>=0) boost=0;
  if(jbuf&&coyote){vy=-131;jbuf=0;coyote=0;ev|=EV_JUMP;}
  if(center==C_STEAM||center==C_VENT){vy-=16; if(vy<-96) vy=-96; boost=1; fall=0;}
 }
 if(vx){ np=px+vx; if(hit(np>>5,y)) vx=0; else {px=np; x=px>>5;} }
 old=y; ground=0; np=py+vy;
 if(vy<0){
  ny=np>>5;
  if(hit(x,ny)){                     /* 天井の角はするっとよける */
   if(!hit(x+2,ny)) px+=64; else if(!hit(x-2,ny)) px-=64;
   else if(!hit(x+4,ny)) px+=128; else if(!hit(x-4,ny)) px-=128;
   else {np=py; vy=0;}
   x=px>>5;
  }
 }else if(vy){
  ny=(np+31)>>5;
  if(hit(x,ny)){ np=((((ny+12)&0xFFF0)-13)<<5); ground=1; climb=0; }
  else if(!climb){
   top=(ny+12)&0xFFF0;
   if(y+13<=top) for(i=1;i<11;i+=9){
    c=tile(x+i,top);
    if((c==C_PLAT&&!drop)||(c==C_VINE&&tile(x+i,top-1)!=C_VINE)){np=(top-13)<<5;ground=1;break;}
   }
  }
 }
 py=np; y=py>>5;
 if(vy>0&&!climb&&!ground){ i=(u8)y-old; if(fall<240) fall+=i; }
 if(ground){ if(fall>144) ev|=EV_THUD; fall=0; vy=0; }
 cx=x+6;
 c=tile(cx,y+10);
 if(c==C_MUSH&&vy>=0&&!climb){vy=-195;boost=1;ground=0;coyote=0;fall=0;ev|=EV_BOUNCE;}
 if(c==C_SPIKE) ev|=EV_SPIKE;
 return ev;
}
