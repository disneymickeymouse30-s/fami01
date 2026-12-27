#!/usr/bin/env python3
"""ROMを組み立てる: python3 build.py  (必要: cc65, Pillow, fonts-misaki)
絵・マップ・文字・音程表を作り src/data.c/.h と build/chr.bin に書き出し、cc65でビルドする。"""
import os,subprocess,glob,math
from PIL import Image,ImageDraw,ImageFont
R=os.path.dirname(os.path.abspath(__file__));B=R+'/build';os.makedirs(B,exist_ok=True)
FONT=(glob.glob('/usr/share/fonts/**/misaki_gothic.ttf',recursive=True)+glob.glob('/usr/share/fonts/**/misaki*.ttf',recursive=True))[0]

# ---------- 絵 ----------
def new(w=16,h=16):
    im=Image.new('P',(w,h),0);return im,ImageDraw.Draw(im)
def tiles(im):
    out=[]
    for y in range(0,im.height,8):
        for x in range(0,im.width,8):
            a=[];b=[]
            for j in range(8):
                p=[im.getpixel((x+i,y+j)) for i in range(8)]
                a.append(sum((v&1)<<(7-i) for i,v in enumerate(p)));b.append(sum((v>>1&1)<<(7-i) for i,v in enumerate(p)))
            out.append(bytes(a+b))
    return out
def asc(s,w=None):
    rows=[r for r in s.strip('\n').split('\n')];w=w or max(map(len,rows));im=Image.new('P',(w,len(rows)),0)
    for y,r in enumerate(rows):
        for x,ch in enumerate(r):im.putpixel((x,y),{'.':0,'1':1,'2':2,'3':3}[ch])
    return im
bg=[bytes(16)];sp=[bytes(16)]
def add(bank,t,dedupe=True):
    if dedupe and t in bank:return bank.index(t)
    bank.append(t);assert len(bank)<=256,'CHR不足';return len(bank)-1

def m_empty(k=0):
    im,d=new()
    if k==1:d.point([(3,4),(4,4),(11,11)],1)
    if k==2:d.line([(8,9),(11,9)],1);d.point([(4,3)],1)
    return im
def m_rock(k=0,grass=False):
    im,d=new();d.rectangle((0,0,15,15),fill=1)
    if k==0:d.line([(2,5),(6,5)],2);d.point([(1,6),(11,12),(12,12)],2)
    else:d.ellipse((8,8,12,11),outline=2);d.line([(2,3),(4,3)],2)
    if grass:
        d.rectangle((0,0,15,2),fill=3);d.point([(1,3),(2,3),(6,3),(9,3),(10,3),(10,4),(14,3)],3);d.line([(3,3),(5,3)],2);d.line([(11,3),(13,3)],2)
    return im
def m_soil():
    im,d=new();d.rectangle((0,0,15,15),fill=2)
    for x,y in((2,3),(9,2),(13,7),(5,9),(10,12),(1,13)):d.rectangle((x,y,x+1,y+1),fill=1)
    for x,y in((5,4),(12,4),(2,8),(8,8),(14,12),(6,14)):d.point((x,y),3)
    return im
def m_plat():
    im,d=new();d.rectangle((0,0,15,4),fill=2);d.line([(0,0),(15,0)],3);d.line([(0,5),(15,5)],1);d.line([(7,1),(7,4)],1);d.line([(2,2),(4,2)],1);return im
def m_vine():
    im,d=new();d.line([(8,0),(7,5),(8,10),(8,15)],1)
    for x,y in((3,3),(9,10)):d.ellipse((x,y,x+4,y+2),fill=1)
    d.point([(4,3),(12,11)],3);return im
def m_spike():
    im,d=new()
    for x,h in((2,9),(8,14),(13,10)):
        d.polygon([(x-2,15),(x,16-h),(x+2,15)],fill=2);d.line([(x,17-h),(x-1,13)],3)
    return im
def m_mush():
    im,d=new();d.rectangle((6,9,9,15),fill=3);d.pieslice((0,2,15,15),180,360,fill=2)
    d.rectangle((4,5,5,6),fill=3);d.rectangle((10,4,11,5),fill=3);d.point((8,8),3);return im
def m_vent():
    im,d=new();d.ellipse((1,11,14,18),fill=1);d.line([(4,12),(11,12)],3)
    d.line([(5,2),(4,6),(6,9)],2);d.line([(10,1),(11,5),(9,9)],3);return im
def m_steam():
    im,d=new()
    for x,y,r,c in((4,2,3,2),(10,6,3,3),(5,10,3,3),(11,14,2,2)):d.ellipse((x-r,y-r,x+r,y+r),outline=c);d.point((x-1,y-1),1)
    return im
def m_bell():
    im,d=new();d.ellipse((3,3,12,13),fill=2);d.rectangle((6,1,9,2),outline=3);d.line([(3,8),(12,8)],1);d.rectangle((7,10,8,12),fill=1);d.rectangle((5,5,6,6),fill=3);return im
def m_treat():
    im,d=new();d.rectangle((4,7,11,9),fill=3)
    for x in(2,11):d.rectangle((x,5,x+2,7),fill=3);d.rectangle((x,9,x+2,11),fill=3)
    d.line([(5,9),(10,9)],2);return im
def m_lamp(on):
    im,d=new();d.line([(2,15),(2,1)],2);d.line([(2,1),(9,1)],2);d.ellipse((5,3,13,12),fill=2 if on else 1,outline=3 if on else 2)
    d.line([(7,2),(11,2)],1);d.line([(7,13),(11,13)],1)
    if on:d.rectangle((8,6,10,9),fill=3)
    return im
def m_door():
    im,d=new();d.rectangle((0,0,15,15),fill=2);d.pieslice((3,2,12,16),180,360,fill=1);d.rectangle((3,9,12,15),fill=1);d.line([(0,4),(1,4)],1);d.line([(14,8),(15,8)],1);return im
def m_roof():
    im,d=new();d.polygon([(0,15),(7,5),(8,5),(15,15)],fill=2);d.line([(0,15),(7,5)],3);d.line([(8,5),(15,15)],3);d.rectangle((6,10,9,12),fill=3);return im
# code: (名前, 絵, パレット, 性質 1=固い 2=取れる)
META=[('EMPTY',m_empty(),0,0),('DECO1',m_empty(1),0,0),('DECO2',m_empty(2),0,0),('ROCK',m_rock(0),0,1),('ROCK2',m_rock(1),0,1),('GRASS',m_rock(0,True),0,1),
 ('SOIL',m_soil(),1,3),('PLAT',m_plat(),1,0),('VINE',m_vine(),2,0),('SPIKE',m_spike(),2,0),('MUSH',m_mush(),2,0),('VENT',m_vent(),3,0),('STEAM',m_steam(),3,0),
 ('BELL',m_bell(),1,2),('TREAT',m_treat(),1,2),('LAMP',m_lamp(0),1,2),('LAMPON',m_lamp(1),1,0),('DOOR',m_door(),1,0),('ROOF',m_roof(),1,0)]
C={m[0]:i for i,m in enumerate(META)}
mt=[[add(bg,t) for t in tiles(m[1])] for m in META]

# ---------- パグ（24x16、右向き。1=こげ茶 2=うす茶 3=クリーム） ----------
TOP='''
............11122222....
...........1112212212...
...........11122122122..
..22.......11223322332..
.2..2......12223122312..
.2.22.......2223111132..
..22..222222222211111111
...222222222222211111111
....2222222222222111111.
....222222222222223111..
....2222222233332222....
....222222233333222.....
....22222333333322......
'''
LEGS=['''
....22.22....22.22......
....22.22....22.22......
....33.33....33.33......
''','''
...222..22..222..22.....
..22.....22.22....22....
..33......3333.....33...
''','''
.....2222.....2222......
.....2.22.....22.2......
.....33.3.....3.33......
''']
pug=[asc(TOP.strip('\n')+'\n'+l.strip('\n')) for l in LEGS]
sq=Image.new('P',(24,16),0)
for y in range(9):
    for x in range(24):sq.putpixel((x,7+y),pug[0].getpixel((x,min(15,y*2))))
pug.append(sq)
pugt=[[add(sp,t) for t in tiles(f)] for f in pug]
S8={
'SCARF':'11......\n1111....\n.11111..\n...1122.\n....2222\n....2222\n.....22.\n........',
'BARK':'..3.....\n...3..3.\n.3..3..3\n..3.3..3\n..3.3..3\n.3..3..3\n...3..3.\n..3.....',
'HEART':'.11.11..\n1331111.\n1311111.\n1111111.\n.11111..\n..111...\n...1....\n........',
'HEART0':'.33.33..\n3..3..3.\n3.....3.\n3.....3.\n.3...3..\n..3.3...\n...3....\n........',
'BELL8':'...3....\n..222...\n.23222..\n.22222..\n.33333..\n.22322..\n..222...\n........',
'BELL80':'...3....\n..3.3...\n.3...3..\n.3...3..\n.3...3..\n.3...3..\n..333...\n........',
'BONE8':'........\n33...33.\n333.333.\n.33333..\n333.333.\n33...33.\n........\n........',
'DROP':'...3....\n...3....\n..313...\n..313...\n.31113..\n.31113..\n..333...\n........',
'ZZZ':'........\n.33333..\n....3...\n...3....\n..3.....\n.33333..\n........\n........',
'STAR':'........\n...3....\n...3....\n.33333..\n...3....\n...3....\n........\n........',
'HBOX':'222222..\n222222..\n222222..\n222222..\n222222..\n222222..\n222222..\n........'}
S={k:add(sp,tiles(asc(v,8))[0],False) for k,v in S8.items()}
def beetle(k):
    im,d=new();d.pieslice((1,3,14,20),180,360,fill=2);d.line([(1,12),(14,12)],1);d.line([(7,4),(7,11)],1);d.rectangle((4,6,5,7),fill=3)
    d.ellipse((11,7,15,12),fill=1);d.rectangle((13,8,14,9),fill=3)
    for x in((3,8,12) if k else (2,7,11)):d.line([(x,13),(x,15)],1)
    return im
def bat(k):
    im,d=new()
    for s in(0,1):
        p=[(6,8),(0,3 if k else 12),(3,11 if k else 6)];d.polygon([(15-x if s else x,y) for x,y in p],fill=1)
    d.ellipse((4,4,11,12),fill=2);d.rectangle((5,2,5,4),fill=2);d.rectangle((10,2,10,4),fill=2)
    for x in(5,9):d.rectangle((x,6,x+1,7),fill=3);
    d.line([(7,10),(8,10)],1);return im
foet=[[add(sp,t) for t in tiles(f)] for f in(beetle(0),beetle(1),bat(0),bat(1))]

# ---------- 文字（美咲フォント） ----------
TEXT={
'TITLE1':'パグまるの','TITLE2':'ちていおさんぽ','M0':'ゆるめ    ♥5','M1':'ゆるゆる   ♥8','M2':'むてきさんぽ','STAGE':'めん','START':'スタートで はじめる',
'HOW1':'A ジャンプ   B ワン!/ほる','HOW2':'↑↓ ツタ   ↓+B したをほる','HOW3':'↓+A いたを すりぬける',
'N0':'ねっこのこみち','N1':'ゆけむりよこちょう','N2':'ほしくずすいしょうどう','G1':'すずを3つ あつめて','G2':'いぬごやへ かえろう!',
'H0':'キノコと ゆけむりで たかくとべる','H1':'こわいときは Bで ワン!','H2':'ワン!で あかるくなる',
'CLR':'おさんぽ せいこう!','ALL':'ぜんぶの どうくつを せいは!','MIN':'ふん','SEC':'びょう','TIME':'タイム','TRT':'おやつ','OOPS':'いてて','OK':'スタートを おしてね'}
font=ImageFont.truetype(FONT,8)
def glyph(ch):
    im=Image.new('1',(8,8),0);ImageDraw.Draw(im).text((0,0),ch,font=font,fill=1);o=Image.new('P',(8,8),0)
    for y in range(8):
        for x in range(8):
            if im.getpixel((x,y)):o.putpixel((x,y),3)
    return tiles(o)[0]
z=lambda s:''.join(chr(ord(c)+0xFEE0) if '!'<=c<='~' else c for c in s)
dig=[add(bg,glyph(c),False) for c in z('0123456789')][0]
enc=lambda s:[0 if c in' 　' else add(bg,glyph(z(c))) for c in s]
text={k:enc(v) for k,v in TEXT.items()}
# 題字は2倍に拡大
big={}
for k in('TITLE1','TITLE2'):
    im=Image.new('P',(8*len(TEXT[k]),8),0);d=Image.new('1',im.size,0);ImageDraw.Draw(d).text((0,0),TEXT[k],font=font,fill=1)
    for y in range(8):
        for x in range(im.width):
            if d.getpixel((x,y)):im.putpixel((x,y),3 if y<4 else 2)
    big[k]=[add(bg,t) for t in tiles(im.resize((im.width*2,16),Image.NEAREST))]

# ---------- マップ（横64タイルで格納、縦13段ごとに1画面） ----------
F=lambda c,*r:(c,)+r
LEVELS=[
dict(w=48,h=26,start=(3,5),carve=[(1,1,46,5),(16,6,2,1),(44,6,1,2),(1,8,46,4),(3,12,1,1),(1,13,46,9)],
 fill=[F('ROCK',10,5,2,1),F('SPIKE',16,6,2,1),F('PLAT',24,4,4,1),F('PLAT',29,2,4,1),F('VINE',44,6,1,6),F('SOIL',34,8,2,4),F('MUSH',20,11,1,1),F('PLAT',13,9,5,1),
  F('VINE',3,12,1,10),F('ROCK',15,18,6,4),F('VENT',12,21,1,1),F('MUSH',22,21,1,1),F('PLAT',26,20,3,1),F('PLAT',30,18,5,1)],
 bells=[(31,1),(14,8),(32,17)],treats=[(10,4),(13,5),(25,3),(38,5),(40,11),(26,11),(16,8),(8,21),(17,17),(27,19),(40,21)],lamps=[(30,11),(7,21)],door=(44,21),
 foes=[(0,36,5),(0,24,11),(0,38,21),(1,27,9),(2,24,13)]),
dict(w=48,h=39,start=(3,31),carve=[(1,27,46,5),(12,32,2,1),(20,32,2,1),(37,33,7,2),(44,23,3,4),(1,18,46,5),(17,23,2,1),(3,11,1,7),(1,6,46,5),(12,11,8,2),(33,5,3,1),(24,1,12,4)],
 fill=[F('SPIKE',12,32,2,1),F('SPIKE',20,32,2,1),F('SOIL',34,27,2,5),F('SOIL',40,32,2,1),F('VINE',41,33,1,2),F('VENT',45,31,1,1),F('PLAT',44,23,1,1),F('MUSH',30,22,1,1),
  F('PLAT',25,19,4,1),F('SPIKE',17,23,2,1),F('SOIL',8,18,2,5),F('VINE',3,11,1,12),F('SPIKE',12,12,8,1),F('PLAT',15,11,2,1),F('ROCK',28,10,3,1),F('ROCK',29,9,1,1),F('VENT',34,10,1,1)],
 bells=[(37,34),(26,18),(25,4)],treats=[(8,31),(17,31),(26,31),(43,34),(36,22),(27,18),(13,22),(6,22),(15,9),(29,8),(30,4),(40,10)],lamps=[(31,31),(38,22),(7,10)],door=(44,10),
 foes=[(0,26,31),(0,34,22),(0,23,22),(0,39,10),(1,28,28),(1,24,7),(2,16,27),(2,12,18)]),
dict(w=56,h=39,start=(3,6),carve=[(1,2,54,5),(10,7,2,1),(18,7,8,2),(50,7,1,6),(20,13,35,12),(1,20,19,5),(3,25,1,6),(1,31,54,6),(12,37,2,1),(20,37,2,1)],
 fill=[F('SPIKE',10,7,2,1),F('SPIKE',18,8,8,1),F('PLAT',21,7,2,1),F('MUSH',32,6,1,1),F('PLAT',34,3,4,1),F('VINE',50,7,1,8),F('PLAT',49,15,4,1),F('PLAT',46,17,3,1),F('PLAT',42,19,3,1),
  F('PLAT',38,21,3,1),F('PLAT',34,23,3,1),F('SPIKE',46,24,9,1),F('ROCK',20,16,5,1),F('VENT',27,24,1,1),F('SOIL',18,20,2,5),F('VINE',3,25,1,12),F('SPIKE',12,37,2,1),F('SPIKE',20,37,2,1),
  F('ROCK',28,33,6,4),F('VENT',26,36,1,1),F('MUSH',35,36,1,1),F('PLAT',38,35,2,1),F('PLAT',41,33,3,1)],
 bells=[(36,2),(22,15),(42,32)],treats=[(7,6),(14,6),(21,5),(35,2),(44,6),(47,16),(39,20),(24,15),(10,24),(8,36),(17,36),(30,32),(47,36)],lamps=[(28,6),(31,24),(15,24),(6,36)],door=(52,36),
 foes=[(0,41,6),(0,10,24),(0,17,36),(0,47,36),(1,15,3),(1,33,14),(1,24,32),(2,9,31)])]
def level(L):
    g=[['ROCK']*64 for _ in range(L['h'])]
    def put(c,x,y,w=1,h=1):
        for j in range(y,y+h):
            for i in range(x,x+w):g[j][i]=c
    for r in L['carve']:put('EMPTY',*r)
    for f in L['fill']:put(*f)
    for k,c in(('bells','BELL'),('treats','TREAT'),('lamps','LAMP')):
        for x,y in L[k]:assert g[y][x]=='EMPTY',(c,x,y,g[y][x]);put(c,x,y)
    x,y=L['door'];put('DOOR',x,y);put('ROOF',x,y-1)
    out=[r[:] for r in g];hard=lambda c:c in('ROCK','SOIL')
    for y in range(L['h']):
        for x in range(64):
            c=g[y][x];n=(x*73+y*151+x*y*7)%17
            if c=='VENT':
                for k in range(1,9):
                    if hard(g[y-k][x]):break
                    assert g[y-k][x]=='EMPTY';out[y-k][x]='STEAM'
            elif c=='ROCK':out[y][x]='GRASS' if y and not hard(g[y-1][x]) else 'ROCK2' if n<4 else 'ROCK'
            elif c=='EMPTY' and out[y][x]=='EMPTY':out[y][x]='DECO1' if n==0 else 'DECO2' if n==1 else 'EMPTY'
    return [C[c] for r in out for c in r]

# ---------- 書き出し ----------
h=['/* build.py が生成。手で編集しない */','#include "types.h"'];c=['#include "data.h"']
def arr(n,v,t='u8'):
    h.append(f'extern const {t} {n}[{len(v)}];');c.append(f'const {t} {n}[{len(v)}]={{{",".join(map(str,v))}}};')
for k,v in C.items():h.append(f'#define C_{k} {v}')
for k,v in S.items():h.append(f'#define S_{k} {v}')
h.append(f'#define DIGIT {dig}')
for i in range(4):arr(f'mt{i}',[m[i] for m in mt])
arr('mpal',[m[2] for m in META]);arr('mflag',[m[3] for m in META])
arr('pug_t',sum(pugt,[]));arr('foe_t',sum(foet,[]))
for k,v in text.items():arr('T_'+k,v+[255])
for k,v in big.items():n=len(v)//2;arr('B_'+k+'a',v[:n]+[255]);arr('B_'+k+'b',v[n:]+[255])
for i,L in enumerate(LEVELS):
    arr(f'map{i}',level(L));arr(f'foes{i}',[q for f in L['foes'] for q in f]+[255])
h.append('extern const u8* const maps[3];');c.append('const u8* const maps[3]={map0,map1,map2};')
h.append('extern const u8* const foelist[3];');c.append('const u8* const foelist[3]={foes0,foes1,foes2};')
arr('lv_w',[L['w'] for L in LEVELS]);arr('lv_h',[L['h'] for L in LEVELS]);arr('lv_sx',[L['start'][0] for L in LEVELS]);arr('lv_sy',[L['start'][1] for L in LEVELS])
arr('sin64',[round(127*math.sin(i*math.pi/32))&255 for i in range(64)])
per=[max(8,min(2047,round(1789773/(16*440*2**((n-69)/12))-1))) for n in range(33,97)]
arr('perlo',[p&255 for p in per]);arr('perhi',[p>>8 for p in per])
open(R+'/src/data.h','w').write('#ifndef DATA_H\n#define DATA_H\n'+'\n'.join(h)+'\n#endif\n');open(R+'/src/data.c','w').write('\n'.join(c)+'\n')
open(B+'/chr.bin','wb').write(b''.join(bg).ljust(4096,b'\0')+b''.join(sp).ljust(4096,b'\0'))
print(f'背景タイル {len(bg)}/256  スプライト {len(sp)}/256')
def run(*a):subprocess.run(a,check=True,cwd=R)
for f in('data','physics','main'):
    run('cc65','-t','none','-Oirs','-Cl','-o',f'build/{f}.s',f'src/{f}.c');run('ca65','-o',f'build/{f}.o',f'build/{f}.s')
run('ca65','-I','.','-o','build/crt0.o','src/crt0.s')
run('ld65','-C','src/nrom.cfg','-o','pugmaru.nes','-Ln','build/labels.txt','-m','build/map.txt','build/crt0.o','build/main.o','build/physics.o','build/data.o','none.lib')
print('pugmaru.nes',os.path.getsize(R+'/pugmaru.nes'),'bytes')
