; 起動処理とNMI（画面更新）。NROM-256 / 垂直ミラーリング
.import _main,zerobss,copydata
.importzp sp
.export __STARTUP__:absolute=1
.exportzp _nmi_ready,_frame,_ctrl,_scrollx
.export _oam,_vbuf,_wait_nmi,_read_pad
.segment "HEADER"
 .byte "NES",$1A,2,1,$01,$00,0,0,0,0,0,0,0,0
.segment "ZEROPAGE"
_nmi_ready: .res 1
_frame:     .res 1
_ctrl:      .res 1
_scrollx:   .res 1
pad:        .res 1
.segment "BSS"
_vbuf: .res 100
_oam=$0200
.segment "STARTUP"
reset:
 sei
 cld
 ldx #$40
 stx $4017
 ldx #$FF
 txs
 inx
 stx $2000
 stx $2001
 stx $4010
 bit $2002
:bit $2002
 bpl :-
 txa
:sta $00,x
 sta $0100,x
 sta $0300,x
 sta $0400,x
 sta $0500,x
 sta $0600,x
 sta $0700,x
 inx
 bne :-
 lda #$F8
:sta $0200,x
 inx
 bne :-
:bit $2002
 bpl :-
 lda #<$0800
 sta sp
 lda #>$0800
 sta sp+1
 jsr zerobss
 jsr copydata
 lda #$0F
 sta $4015
 jmp _main
nmi:
 pha
 txa
 pha
 tya
 pha
 lda _nmi_ready
 beq @out
 lda #0
 sta $2003
 lda #2
 sta $4014
 ldx #0
@next:
 lda _vbuf,x        ; 上位(bit7=縦書き込み), 下位, 個数, データ…  0で終わり
 beq @done
 tay
 lda _ctrl
 and #$FB
 cpy #$80
 bcc :+
 ora #$04
:sta $2000
 tya
 and #$3F
 sta $2006
 lda _vbuf+1,x
 sta $2006
 ldy _vbuf+2,x
:lda _vbuf+3,x
 sta $2007
 inx
 dey
 bne :-
 inx
 inx
 inx
 bne @next
@done:
 sta _vbuf
 bit $2002
 lda _scrollx
 sta $2005
 lda #0
 sta $2005
 lda _ctrl
 sta $2000
 lda #0
 sta _nmi_ready
@out:
 inc _frame
 pla
 tay
 pla
 tax
 pla
irq:
 rti
.segment "CODE"
_wait_nmi:
 lda #1
 sta _nmi_ready
:lda _nmi_ready
 bne :-
 rts
; 戻り値: A,B,Select,Start,上,下,左,右 (bit7..0)
_read_pad:
 lda #1
 sta $4016
 sta pad
 lsr a
 sta $4016
:lda $4016
 and #3
 cmp #1
 rol pad
 bcc :-
 lda pad
 ldx #0
 rts
.segment "VECTORS"
 .word nmi,reset,irq
.segment "CHARS"
 .incbin "build/chr.bin"
