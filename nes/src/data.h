#ifndef DATA_H
#define DATA_H
/* build.py が生成。手で編集しない */
#include "types.h"
#define C_EMPTY 0
#define C_DECO1 1
#define C_DECO2 2
#define C_ROCK 3
#define C_ROCK2 4
#define C_GRASS 5
#define C_SOIL 6
#define C_PLAT 7
#define C_VINE 8
#define C_SPIKE 9
#define C_MUSH 10
#define C_VENT 11
#define C_STEAM 12
#define C_BELL 13
#define C_TREAT 14
#define C_LAMP 15
#define C_LAMPON 16
#define C_DOOR 17
#define C_ROOF 18
#define S_SCARF 18
#define S_BARK 19
#define S_HEART 20
#define S_HEART0 21
#define S_BELL8 22
#define S_BELL80 23
#define S_BONE8 24
#define S_DROP 25
#define S_ZZZ 26
#define S_STAR 27
#define S_HBOX 28
#define DIGIT 61
extern const u8 mt0[19];
extern const u8 mt1[19];
extern const u8 mt2[19];
extern const u8 mt3[19];
extern const u8 mpal[19];
extern const u8 mflag[19];
extern const u8 pug_t[24];
extern const u8 foe_t[16];
extern const u8 T_TITLE1[6];
extern const u8 T_TITLE2[8];
extern const u8 T_M0[10];
extern const u8 T_M1[10];
extern const u8 T_M2[7];
extern const u8 T_STAGE[3];
extern const u8 T_START[11];
extern const u8 T_HOW1[18];
extern const u8 T_HOW2[18];
extern const u8 T_HOW3[14];
extern const u8 T_N0[8];
extern const u8 T_N1[10];
extern const u8 T_N2[12];
extern const u8 T_G1[11];
extern const u8 T_G2[12];
extern const u8 T_H0[18];
extern const u8 T_H1[14];
extern const u8 T_H2[12];
extern const u8 T_CLR[11];
extern const u8 T_ALL[16];
extern const u8 T_MIN[3];
extern const u8 T_SEC[4];
extern const u8 T_TIME[4];
extern const u8 T_TRT[4];
extern const u8 T_OOPS[4];
extern const u8 T_OK[11];
extern const u8 B_TITLE1a[11];
extern const u8 B_TITLE1b[11];
extern const u8 B_TITLE2a[15];
extern const u8 B_TITLE2b[15];
extern const u8 map0[1664];
extern const u8 foes0[16];
extern const u8 map1[2496];
extern const u8 foes1[25];
extern const u8 map2[2496];
extern const u8 foes2[25];
extern const u8* const maps[3];
extern const u8* const foelist[3];
extern const u8 lv_w[3];
extern const u8 lv_h[3];
extern const u8 lv_sx[3];
extern const u8 lv_sy[3];
extern const u8 sin64[64];
extern const u8 perlo[64];
extern const u8 perhi[64];
#endif
