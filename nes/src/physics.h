#ifndef PHYSICS_H
#define PHYSICS_H
#include "data.h"
/* 座標は 1/32 ドット単位 */
#define K_A 128
#define K_B 64
#define K_SEL 32
#define K_ST 16
#define K_UP 8
#define K_DOWN 4
#define K_LEFT 2
#define K_RIGHT 1
#define EV_JUMP 1
#define EV_BOUNCE 2
#define EV_SPIKE 4
#define EV_THUD 8
extern u16 px,py; extern s16 vx,vy;
extern u8 pfaceleft,ground,climb;
#ifdef __CC65__
#pragma zpsym("px")
#pragma zpsym("py")
#pragma zpsym("vx")
#pragma zpsym("vy")
#pragma zpsym("pfaceleft")
#pragma zpsym("ground")
#pragma zpsym("climb")
#endif
extern u8 coyote,jbuf,held,boost,drop,fall;
extern u8 got[312]; extern const u8* rowp[39]; extern const u8 bits[8];
u8 tile(u16 x,u16 y);
u8 move(u8 k);
void set_level(u8 n);
u8 tile_near(u8 n);          /* アイテム用: 体より広い4点 */
extern u16 nearx,neary;
#endif
