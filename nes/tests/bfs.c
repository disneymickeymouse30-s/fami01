/* ROMと同じ physics.c をPCで動かし、鈴・扉への到達と「詰み」の有無を総当たりで調べる
   gcc -O2 -funsigned-char -Isrc tests/bfs.c src/physics.c src/data.c -o build/bfs && build/bfs */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "physics.h"
typedef struct{u16 px,py;s16 vx,vy;u8 l,g,c,co,j,h,b,d,f;}S;
#define M 3000000
static S n[M];static int nx[M][8];static char v[M],alive[M];static int tab[1<<23];static int cnt;
static void put(S*s){px=s->px;py=s->py;vx=s->vx;vy=s->vy;pfaceleft=s->l;ground=s->g;climb=s->c;coyote=s->co;jbuf=s->j;held=s->h;boost=s->b;drop=s->d;fall=s->f;}
static S get(void){S s={px,py,vx,vy,pfaceleft,ground,climb,coyote,jbuf,held,boost,drop,0};return s;}
static unsigned long key(S*s){unsigned long k=s->px>>7;k=k*300+(s->py>>7);k=k*16+((s->vx+80)>>4);k=k*16+((s->vy+224)>>5);return k*32+s->g+2*s->c+4*!!s->h+8*s->b+16*!!s->d;}
static int add(S s){unsigned long k=key(&s);unsigned h=(k*11400714819323198485ul)>>41;while(tab[h]){if(key(&n[tab[h]-1])==k)return tab[h]-1;h=(h+1)&((1<<23)-1);}if(cnt>=M){puts("状態数超過");exit(2);}n[cnt]=s;tab[h]=++cnt;return cnt-1;}
int main(void){static const u8 ks[8]={0,K_LEFT,K_RIGHT,K_A,K_LEFT|K_A,K_RIGHT|K_A,K_UP,K_DOWN};int bad=0;
 for(int L=0;L<3;L++){memset(tab,0,sizeof tab);cnt=0;memset(got,0,sizeof got);set_level(L);
  int gx[4],gy[4],ng=0;for(int y=0;y<lv_h[L];y++)for(int x=0;x<64;x++){u8 c=rowp[y][x];if(c==C_SOIL)got[y*8+x/8]|=bits[x&7];if(c==C_BELL){gx[ng]=x;gy[ng++]=y;}}
  for(int y=0;y<lv_h[L];y++)for(int x=0;x<64;x++)if(rowp[y][x]==C_DOOR){gx[3]=x;gy[3]=y;}
  S s={lv_sx[L]*512+64,lv_sy[L]*512+96};add(s);
  for(int i=0;i<cnt;i++)for(int k=0;k<8;k++){put(&n[i]);int dead=0;for(int f=0;f<5&&!dead;f++)dead=move(ks[k])&EV_SPIKE;nx[i][k]=dead?-1:add(get());}
  for(int g=0;g<4;g++){int hit=0;memset(v,0,cnt);
   for(int i=0;i<cnt;i++){put(&n[i]);if(g<3){for(int q=0;q<4;q++)if(tile_near(q)==C_BELL&&nearx>>4==gx[g]&&neary>>4==gy[g])v[i]=1;}else if(tile((px>>5)+6,(py>>5)+6)==C_DOOR)v[i]=1;hit+=v[i];}
   for(int ch=1;ch;){ch=0;for(int i=cnt-1;i>=0;i--)if(!v[i])for(int k=0;k<8;k++)if(nx[i][k]>=0&&v[nx[i][k]]){v[i]=ch=1;break;}}
   for(int i=0;i<cnt;i++)alive[i]=!v[i];
   for(int ch=1;ch;){ch=0;for(int i=0;i<cnt;i++)if(alive[i]){int a=0;for(int k=0;k<8;k++)if(nx[i][k]>=0&&alive[nx[i][k]])a=1;if(!a){alive[i]=0;ch=1;}}}
   int t=0,ex=0;for(int i=0;i<cnt;i++)if(alive[i]){t++;ex=i;}
   printf("%s %d面 %s%d 到達=%d 詰み=%d/%d",hit&&!t?"OK":"NG",L+1,g<3?"鈴":"扉",g<3?g+1:1,hit>0,t,cnt);if(t)printf(" 例(%d,%d)",n[ex].px>>9,n[ex].py>>9);puts("");if(!hit||t)bad=1;}
 }return bad;}
