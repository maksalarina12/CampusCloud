#!/usr/bin/env python3
"""CampusCloud product film. Deterministic motion, actual UI, original synth audio.

Requirements: Python 3.11+, Pillow, numpy, FFmpeg with libx264.
Run capture.mjs first, then --preview for boards or --render for the final MP4.
No cloud calls, stock assets, credentials, voice cloning, or model-generated UI.
"""

from __future__ import annotations

import argparse
from functools import lru_cache
import json
import math
from pathlib import Path
import shutil
import subprocess
import time
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'assets'
OUTPUT = ROOT / 'output'
W, H, FPS, DURATION = 1920, 1080, 30, 64
NAVY = '#102844'
BLUE = '#2563EB'
CANVAS = '#F5F7FA'
INK = '#142033'
MUTED = '#5B687B'
PALE = '#A8C7FA'
BORDER = '#DEE5EE'
GREEN = '#15803D'
SCENES = [(0, 6, 'Ouverture'), (6, 12, 'Satu workspace'), (12, 24, 'Reservasi'),
          (24, 33, 'Kehadiran'), (33, 42, 'Fasilitas'), (42, 52, 'Monitoring'),
          (52, 58, 'Mobile dan kegiatan'), (58, 64, 'CampusCloud')]
BOARDS = [3.6, 9.0, 15.2, 21.0, 28.3, 37.0, 47.2, 55.4, 61.5]
TEXT_OVERFLOWS: set[str] = set()


def clamp(x, lo=0., hi=1.):
    return min(hi, max(lo, x))


def ease(x):
    return 1 - (1 - clamp(x)) ** 4


def smooth(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def rgb(color):
    return tuple(int(color[i:i+2], 16) for i in (1, 3, 5))


def mix(a, b, p):
    return tuple(round(x + (y-x)*clamp(p)) for x, y in zip(rgb(a) if isinstance(a, str) else a, rgb(b) if isinstance(b, str) else b))


@lru_cache(maxsize=96)
def font(size, weight='regular'):
    candidates = {
        'regular': ['/usr/share/fonts/truetype/noto/NotoSansDisplay-Regular.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'],
        'medium': ['/usr/share/fonts/truetype/noto/NotoSansDisplay-Medium.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'],
        'bold': ['/usr/share/fonts/truetype/noto/NotoSansDisplay-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'],
        'black': ['/usr/share/fonts/truetype/noto/NotoSansDisplay-ExtraBold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'],
        'mono': ['/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'],
    }
    for path in candidates[weight]:
        if Path(path).is_file():
            return ImageFont.truetype(path, round(size))
    raise RuntimeError('Install Noto Sans Display or DejaVu fonts before rendering.')


def txt(im, value, x, y, size=32, color=INK, weight='regular', opacity=1., bg=CANVAS, right=False):
    if opacity <= .002:
        return
    draw = ImageDraw.Draw(im)
    f = font(size, weight)
    width = draw.textlength(value, font=f)
    if right:
        x -= width
    box = draw.textbbox((round(x), round(y)), value, font=f, anchor='lt')
    if box[0] < 0 or box[1] < 0 or box[2] > W or box[3] > H:
        TEXT_OVERFLOWS.add(value)
    draw.text((round(x), round(y)), value, fill=mix(bg, color, opacity), font=f, anchor='lt')


def paragraph(im, value, x, y, width, size=28, color=MUTED, bg=CANVAS, opacity=1., line=1.48):
    draw = ImageDraw.Draw(im)
    lines = ['']
    for word in value.split():
        trial = f'{lines[-1]} {word}'.strip()
        if draw.textlength(trial, font=font(size)) > width and lines[-1]:
            lines.append(word)
        else:
            lines[-1] = trial
    for i, content in enumerate(lines):
        txt(im, content, x, y+i*size*line, size, color, opacity=opacity, bg=bg)


def heading(im, lines, x, y, local, size=88, bg=CANVAS, color=INK, accent=None, delay=.12, leading=1.12):
    for i, value in enumerate(lines):
        p = ease((local-delay-i*.12)/.85)
        txt(im, value, x, y+i*size*leading+(1-p)*42, size,
            accent if accent and i == len(lines)-1 else color,
            'bold', p, bg)


def rule(im, start, end, color, width=2, progress=1.):
    end = (start[0]+(end[0]-start[0])*progress, start[1]+(end[1]-start[1])*progress)
    ImageDraw.Draw(im).line([start, end], fill=color, width=width)


def logo(im, x, y, size=48, alpha=1., bg=CANVAS):
    # Original CampusCloud mortarboard mark, in the app's blue/navy system.
    draw = ImageDraw.Draw(im)
    s = size / 64
    draw.rounded_rectangle((x, y, x+size, y+size), radius=round(size*.22), fill=mix(bg, BLUE, alpha))
    def pts(coords):
        return [(round(x+a*s), round(y+b*s)) for a,b in coords]
    white = mix(bg, '#FFFFFF', alpha)
    draw.line(pts([(11,27),(32,17),(53,27),(32,37),(11,27)]), fill=white, width=max(2,round(3*s)), joint='curve')
    draw.line(pts([(20,33),(20,44),(32,49),(44,44),(44,33)]), fill=white, width=max(2,round(3*s)), joint='curve')
    draw.line(pts([(53,27),(53,42)]), fill=white, width=max(2,round(3*s)))


def chrome(im, global_t, dark=False):
    bg = NAVY if dark else CANVAS
    color = '#FFFFFF' if dark else INK
    muted = PALE if dark else MUTED
    logo(im, 96, 56, 43, bg=bg)
    txt(im, 'CampusCloud', 153, 60, 32, color, 'bold', bg=bg)
    txt(im, 'PRODUCT FILM / 01:04', 1824, 69, 19, muted, 'mono', bg=bg, right=True)
    rule(im, (96,994), (1824,994), '#28415C' if dark else BORDER, 2)
    rule(im, (96,994), (1824,994), BLUE, 4, clamp(global_t / DURATION))
    txt(im, 'DEMO LOKAL  /  DATA SINTETIS', 96, 1021, 18, muted, 'mono', bg=bg)
    txt(im, 'SMART CAMPUS SERVICE', 1824, 1021, 18, muted, 'mono', bg=bg, right=True)


def kicker(im, value, local, dark=False):
    bg = NAVY if dark else CANVAS
    txt(im, value, 96, 173, 20, PALE if dark else BLUE, 'mono', ease(local/.7), bg)


@lru_cache(maxsize=16)
def source(name):
    return Image.open(ASSETS/f'{name}.png').convert('RGB')


@lru_cache(maxsize=96)
def screenshot(name, width, height, crop, pan_tick=0):
    image = source(name)
    scale = image.width / (390 if name.startswith('mobile-') else 1440)
    if crop:
        image = image.crop(tuple(round(v*scale) for v in crop))
    # Slow camera drift inside a fixed viewport preserves readable screenshot geometry.
    image = ImageOps.fit(image, (width+18, height+18), method=Image.Resampling.LANCZOS, centering=(.5,.12))
    offset = round(clamp(pan_tick/100) * 18)
    return image.crop((offset, offset, offset+width, offset+height))


@lru_cache(maxsize=12)
def shadow(width, height, radius):
    layer = Image.new('RGBA', (width+96,height+96))
    ImageDraw.Draw(layer).rounded_rectangle((42,42,width+54,height+54), radius=radius, fill=(7,22,40,55))
    return layer.filter(ImageFilter.GaussianBlur(23))


@lru_cache(maxsize=12)
def mask(width, height, radius):
    layer = Image.new('L', (width,height), 0)
    ImageDraw.Draw(layer).rounded_rectangle((0,0,width-1,height-1), radius=radius, fill=255)
    return layer


def screen(im, name, x, y, width, height, local, crop=None, delay=.25, phone=False):
    p = ease((local-delay)/1.)
    if p <= .001:
        return
    y = round(y+(1-p)*90)
    x, width, height = round(x), round(width), round(height)
    r = 32 if phone else 16
    im.paste(shadow(width,height,r), (x-48,y-28), shadow(width,height,r))
    image = screenshot(name,width,height,crop,round(clamp(local/12)*100))
    if phone:
        ImageDraw.Draw(im).rounded_rectangle((x-9,y-9,x+width+9,y+height+9), radius=r+8, fill=NAVY)
    im.paste(image, (x,y), mask(width,height,r))
    ImageDraw.Draw(im).rounded_rectangle((x,y,x+width-1,y+height-1), radius=r, outline='#C5D1E0',width=1)


def blueprint(im, x, y, width, height, local):
    draw = ImageDraw.Draw(im)
    p = ease((local-.5)/1.5)
    linecolor = mix(NAVY, '#6B96C4', .65*p)
    for n in range(0, int(width), 36):
        rule(im,(x+n,y),(x+n,y+height),'#183452',1, p)
    for n in range(0,int(height),36):
        rule(im,(x,y+n),(x+width,y+n),'#183452',1,p)
    outline = [(x+46,y+60),(x+width-35,y+60),(x+width-35,y+height-60),(x+440,y+height-60)]
    for a,b in zip(outline,outline[1:]):
        rule(im,a,b,linecolor,3,p)
    rule(im,(x+46,y+60),(x+46,y+height-60),linecolor,3,p)
    rule(im,(x+46,y+height-60),(x+340,y+height-60),linecolor,3,p)
    for row in range(3):
        for col in range(4):
            q=ease((local-.8-(row*4+col)*.055)/.65)
            cx=x+130+col*138; cy=y+165+row*87
            if q>.01:
                draw.rounded_rectangle((cx-35*q,cy-18*q,cx+35*q,cy+18*q),radius=5,outline=mix(NAVY,'#8EB3DE',q),width=2)
                rule(im,(cx-18,cy+28),(cx+18,cy+28),mix(NAVY,'#537DA8',q),3)
    draw.arc((x+339,y+height-107,x+430,y+height-16),180,270,fill=linecolor,width=2)
    txt(im,'TK / 201',x+45,y+height+6,24,PALE,'mono',p,NAVY)
    txt(im,'ILUSTRASI RUANG',x+width-30,y+height+6,17,'#8BA8C7','mono',p,NAVY,True)
    # A selected time segment ties the plan to the booking workflow.
    for i in range(4):
        a=ease((local-2.2-i*.12)/.7)
        xx=x+45+i*150
        draw.rounded_rectangle((xx,y+height+70,xx+134,y+height+110),radius=5,fill=mix(NAVY,BLUE if i==2 else '#234461',a))
    txt(im,'09:00',x+45,y+height+128,17,PALE,'mono',p,NAVY)
    txt(im,'11:00 WIB',x+width-60,y+height+128,17,PALE,'mono',p,NAVY,True)


def status(im,label,x,y,width,local,success=False):
    p=ease(local/.7)
    fg='#97E3B3' if success else '#F4D49A'
    bg='#173D38' if success else '#3E3B38'
    ImageDraw.Draw(im).rounded_rectangle((x,y,x+width,y+60),radius=8,fill=mix(NAVY,bg,p))
    txt(im,label,x+20,y+19,21,fg,'mono',p,bg)


def qr_illustration(im,x,y,size,local):
    draw=ImageDraw.Draw(im)
    draw.rounded_rectangle((x,y,x+size,y+size),radius=14,fill='#FFFFFF')
    cell=(size-40)/25
    rng=np.random.default_rng(104)
    bits=rng.integers(0,2,(25,25))
    for r,c in [(0,0),(0,18),(18,0)]:
        bits[r:r+7,c:c+7]=1
        bits[r+1:r+6,c+1:c+6]=0
        bits[r+2:r+5,c+2:c+5]=1
    for r in range(25):
        for c in range(25):
            if bits[r,c]:
                xx=x+20+c*cell; yy=y+20+r*cell
                draw.rectangle((round(xx),round(yy),round(xx+cell),round(yy+cell)),fill=NAVY)
    yy=y+20+((local*.27)%1)*(size-40)
    draw.rectangle((x+13,round(yy),x+size-13,round(yy)+3),fill=BLUE)
    txt(im,'ILUSTRASI QR',x,y+size+18,17,PALE,'mono',bg=NAVY)
    txt(im,'TIDAK AKTIF',x,y+size+44,17,PALE,'mono',bg=NAVY)


def booking(local, approved=False):
    bg=NAVY if approved else CANVAS
    im=Image.new('RGB',(W,H),bg)
    kicker(im,'01 / RESERVASI RUANG',local,dark=approved)
    if not approved:
        heading(im,['Cari ruang.','Pilih waktunya.'],96,272,local,size=82)
        paragraph(im,'Kapasitas, fasilitas, dan jadwal dalam satu tampilan.',96,500,590,30,opacity=ease((local-.4)/.9))
        screen(im,'booking-form',760,240,1064,652,local,crop=(245,132,1424,1000))
        for i,label in enumerate(['Pilih ruangan','Tentukan waktu','Kirim permintaan']):
            p=ease((local-1-i*.22)/.7)
            yy=675+i*72
            ImageDraw.Draw(im).ellipse((96,yy,133,yy+37),fill=mix(CANVAS,BLUE,p))
            txt(im,str(i+1),108,yy+8,19,'#FFFFFF','bold',p,BLUE)
            txt(im,label,151,yy+4,28,INK,opacity=p)
    else:
        heading(im,['Dari permintaan','ke persetujuan.'],96,272,local,size=78,bg=NAVY,color='#FFFFFF',accent=PALE)
        paragraph(im,'Mahasiswa mengajukan. Admin memeriksa dan menyetujui.',96,500,585,29,PALE,NAVY,ease((local-.4)/.8))
        status(im,'PENDING',96,650,178,local-.6)
        rule(im,(294,680),(342,680),PALE,2,ease((local-1.0)/.7))
        status(im,'APPROVED',363,650,198,local-1.2,True)
        screen(im,'booking-approved',760,265,1064,540,local,crop=(245,132,1424,730))
        paragraph(im,'Slot terlindungi dari bentrok setelah persetujuan.',96,766,580,30,'#FFFFFF',NAVY,ease((local-1.6)/.8))
        txt(im,'HASIL PERSETUJUAN DARI SERVER LOKAL',795,849,19,PALE,'mono',ease((local-1)/.8),NAVY)
    return im


def scene(index,local):
    dark=index in (0,3,5,7) or (index==2 and local>=6)
    bg=NAVY if dark else CANVAS
    im=Image.new('RGB',(W,H),bg)
    if index==0:
        kicker(im,'SMART CAMPUS / PRODUCT DEMO',local,True)
        heading(im,['Ruang untuk','ide besar.'],96,300,local,size=129,bg=NAVY,color='#FFFFFF',accent=PALE,delay=.18)
        paragraph(im,'Aktivitas kampus, dalam satu alur yang terhubung.',96,654,720,33,PALE,NAVY,ease((local-.8)/1.))
        blueprint(im,1045,269,700,407,local)
        txt(im,'RESERVASI  /  KEHADIRAN  /  FASILITAS  /  IoT',96,897,21,PALE,'mono',ease((local-1.4)/.8),NAVY)
    elif index==1:
        kicker(im,'SATU WORKSPACE / TIGA PERAN',local)
        heading(im,['Satu kampus.','Satu alur.'],96,275,local,size=90)
        screen(im,'dashboard',700,233,1124,676,local,crop=(0,0,1440,1000))
        for i,(initial,label,detail) in enumerate([('M','Mahasiswa','Temukan dan ajukan'),('D','Dosen','Kelola sesi dan kehadiran'),('A','Admin','Tinjau dan tindak lanjuti')]):
            p=ease((local-.6-i*.18)/.8)
            yy=583+i*102
            ImageDraw.Draw(im).rounded_rectangle((96,yy,145,yy+49),radius=10,fill=mix(CANVAS,'#E1EAFE',p))
            txt(im,initial,113,yy+12,24,BLUE,'bold',p)
            txt(im,label,166,yy-2,29,INK,'bold',p)
            txt(im,detail,166,yy+38,23,MUTED,opacity=p)
        txt(im,'DASHBOARD SESUAI PERAN / DATA DARI API',730,932,18,MUTED,'mono')
    elif index==2:
        if local<6:
            im=booking(local)
        elif local<6.5:
            im=Image.blend(booking(5.99),booking(local-6,True),smooth((local-6)/.5))
        else:
            im=booking(local-6,True)
    elif index==3:
        kicker(im,'02 / KEHADIRAN',local,True)
        heading(im,['Hadir.','Tercatat.'],96,267,local,size=108,bg=NAVY,color='#FFFFFF',accent=PALE)
        screen(im,'attendance-success',752,220,1072,698,local,crop=(270,350,1410,1110))
        if local>.55:
            qr_illustration(im,96,574,218,local)
        paragraph(im,'Sesi dibuka dosen. Check-in dicatat untuk akun mahasiswa.',352,592,330,28,PALE,NAVY,ease((local-.8)/.8))
        txt(im,'QR SINGKAT / RIWAYAT TERSIMPAN',96,915,21,PALE,'mono',ease((local-1.1)/.8),NAVY)
    elif index==4:
        kicker(im,'03 / FASILITAS',local)
        heading(im,['Laporan jelas.','Tindak lanjut','terlihat.'],96,260,local,size=78)
        screen(im,'facilities',738,242,1086,647,local,crop=(245,132,1424,950))
        rule(im,(114,650),(114,812),BORDER,3,ease((local-.8)/1.))
        for i,label in enumerate(['Dilaporkan','Ditangani','Riwayat tersimpan']):
            p=ease((local-1-i*.35)/.6)
            yy=641+i*77
            ImageDraw.Draw(im).ellipse((105,yy,123,yy+18),fill=mix(CANVAS,BLUE,p))
            txt(im,label,149,yy-6,28,INK,opacity=p)
        txt(im,'LAMPIRAN PRIVAT / AKSES TEROTORISASI',96,915,20,MUTED,'mono',ease((local-1.8)/.8))
    elif index==5:
        kicker(im,'04 / MONITORING RUANGAN',local,True)
        heading(im,['Baca kondisi.','Pahami konteks.'],96,260,local,size=74,bg=NAVY,color='#FFFFFF',accent=PALE)
        screen(im,'monitoring',738,248,1086,663,local,crop=(580,310,1410,950))
        p=ease((local-.65)/1.)
        txt(im,'27,2°C',96,555+(1-p)*30,122,'#FFFFFF','medium',p,NAVY)
        txt(im,'Suhu / sampel sintetis',102,704,27,PALE,opacity=p,bg=NAVY)
        txt(im,'64% RH',96,774,58,PALE,'medium',ease((local-1.05)/.85),NAVY)
        paragraph(im,'PIR mendeteksi gerakan, bukan jumlah orang.',96,885,600,26,PALE,NAVY,ease((local-1.5)/.8))
    elif index==6:
        kicker(im,'KEGIATAN / MOBILE',local)
        heading(im,['Aktivitas kampus.','Di layar Anda.'],96,264,local,size=77)
        paragraph(im,'Jelajahi kegiatan, pantau kuota, dan gunakan tampilan yang responsif.',96,494,560,31,opacity=ease((local-.4)/.8))
        screen(im,'events',700,359,1056,533,local,crop=(245,132,1424,800),delay=.25)
        screen(im,'mobile-rooms',1420,196,330,714,local,delay=.65,phone=True)
        txt(im,'DESKTOP + MOBILE',96,792,22,BLUE,'mono',ease((local-1.2)/.8))
        txt(im,'Satu bahasa visual.',96,837,31,INK,opacity=ease((local-1.35)/.8))
    else:
        p=ease(local/.9)
        logo(im,96,225,88,p,NAVY)
        txt(im,'CampusCloud',210,235,67,'#FFFFFF','bold',p,NAVY)
        heading(im,['One Campus.','One Connected Platform.'],96,397,local,size=100,bg=NAVY,color='#FFFFFF',accent=PALE,delay=.3)
        txt(im,'Reservasi. Kehadiran. Fasilitas. Monitoring.',100,674,32,PALE,opacity=ease((local-.85)/.9),bg=NAVY)
        ImageDraw.Draw(im).rounded_rectangle((96,789,1824,927),radius=12,fill='#183452',outline='#34516F',width=1)
        txt(im,'PROTOTIPE AKADEMIK / DEMO LOKAL',122,813,19,PALE,'mono',bg='#183452')
        txt(im,'AWS belum dideploy / belum terverifikasi.',122,853,30,'#FFFFFF','medium',bg='#183452')
        txt(im,'20 unit  /  28 integrasi  /  6 alur browser',1794,859,23,PALE,'mono',bg='#183452',right=True)
    return im,dark


@lru_cache(maxsize=8)
def prior(index):
    start,end,_=SCENES[index]
    return scene(index,end-start-.001)[0]


def frame(t):
    index=next((i for i,(a,b,_) in enumerate(SCENES) if a<=t<b),len(SCENES)-1)
    start,end,_=SCENES[index]
    local=t-start
    im,dark=scene(index,local)
    if index>0 and local<.52:
        old=prior(index-1).copy()
        edge=round(W*ease(local/.52))
        if edge>0:
            old.paste(im.crop((0,0,edge,H)),(0,0))
        if 0<edge<W:
            ImageDraw.Draw(old).rectangle((edge,0,min(W,edge+14),H),fill=BLUE)
        im=old
    chrome(im,t,dark)
    return im


CAPTIONS=[
    (0,6,'CampusCloud. Ruang untuk ide besar. Aktivitas kampus dalam satu alur.'),
    (6,12,'Satu workspace untuk mahasiswa, dosen, dan admin. Dashboard sesuai peran.'),
    (12,18,'Cari ruang, periksa kapasitas dan jadwal, lalu ajukan reservasi.'),
    (18,24,'Admin menyetujui. Slot dikunci atomik untuk mencegah bentrok.'),
    (24,29,'Dosen membuka sesi. Mahasiswa check-in dengan QR atau token manual.'),
    (29,33,'Identitas dari akun. Kehadiran dan koreksi beralasan tersimpan.'),
    (33,38,'Laporkan masalah fasilitas dengan lampiran gambar privat.'),
    (38,42,'Admin menindaklanjuti. Riwayat penanganan terlihat.'),
    (42,47,'Pantau suhu, kelembapan, dan riwayat sampel sintetis yang tersimpan.'),
    (47,52,'Freshness memberi konteks. Sensor PIR mendeteksi gerakan, bukan jumlah orang.'),
    (52,58,'Jelajahi kegiatan dan kuota, dengan tampilan yang responsif.'),
    (58,64,'CampusCloud. Prototipe lokal teruji. AWS belum dideploy atau terverifikasi.'),
]


def timestamp(value,separator=','):
    return f'{int(value)//3600:02}:{(int(value)%3600)//60:02}:{int(value)%60:02}{separator}000'


def captions():
    srt=[]; vtt=['WEBVTT','']
    for i,(a,b,text) in enumerate(CAPTIONS,1):
        srt.extend([str(i),f'{timestamp(a)} --> {timestamp(b)}',text,''])
        vtt.extend([f'{timestamp(a,".")} --> {timestamp(b,".")}',text,''])
    (OUTPUT/'CampusCloud-ID.srt').write_text('\n'.join(srt),encoding='utf-8')
    (OUTPUT/'CampusCloud-ID.vtt').write_text('\n'.join(vtt),encoding='utf-8')


def soundtrack():
    sr=48000
    rng=np.random.default_rng(20261130)
    n=round(DURATION*sr)
    left=np.zeros(n,dtype=np.float32); right=np.zeros(n,dtype=np.float32)
    def add(start,signal,gain=.1,pan=0.):
        begin=round(start*sr)
        if begin>=n: return
        size=min(len(signal),n-begin)
        if size<1:return
        left[begin:begin+size]+=signal[:size]*gain*(.7-pan*.25)
        right[begin:begin+size]+=signal[:size]*gain*(.7+pan*.25)
    def tone(freq,length,pluck=False):
        t=np.arange(round(length*sr),dtype=np.float32)/sr
        wave=np.sin(2*np.pi*freq*t)+.2*np.sin(2*np.pi*freq*2*t)+.07*np.sin(2*np.pi*freq*3*t)
        env=(1-np.exp(-t*(65 if pluck else 5)))*np.exp(-t*(5 if pluck else .35))
        env*=np.minimum(1,(length-t)/(.1 if pluck else .65))
        return wave*env
    # Original D minor / Bb / F / C progression, 120 BPM; no sampled music.
    chords=[[146.832,174.614,220,329.628],[116.541,146.832,174.614,261.626],[174.614,220,261.626,391.995],[130.813,164.814,195.998,293.665]]
    for bar in range(32):
        notes=chords[(bar//2)%4]
        for j,freq in enumerate(notes):
            add(bar*2,tone(freq,2.6),.024,(-.7+j*.45))
        for beat in range(4):
            start=bar*2+beat*.5
            if start<2 or start>62: continue
            t=np.arange(round(.32*sr),dtype=np.float32)/sr
            phase=2*np.pi*(44*t+70*.028*(1-np.exp(-t/.028)))
            kick=np.sin(phase)*np.exp(-t*15)
            add(start,kick,.24)
            add(start,tone(notes[0]/2,.43,True),.11)
            if beat in (1,3):
                noise=rng.normal(0,1,round(.13*sr)).astype(np.float32)
                tt=np.arange(len(noise))/sr
                snare=np.diff(np.r_[0,noise])*.25*np.exp(-tt*32)+np.sin(2*np.pi*180*tt)*np.exp(-tt*28)*.25
                add(start,snare,.052,.1)
        for eighth in range(8):
            start=bar*2+eighth*.25
            if start<4 or start>62:continue
            length=.07
            noise=rng.normal(0,1,round(length*sr)).astype(np.float32)
            tt=np.arange(len(noise))/sr
            hat=np.diff(np.r_[0,noise])*.24*np.exp(-tt*68)
            add(start,hat,.035 if eighth%2 else .025,.35 if eighth%2 else -.35)
            if bar>=2:
                freq=notes[[0,2,1,3,2,1,3,2][eighth]]*2
                melody=tone(freq,.55,True)
                add(start,melody,.045,math.sin(start*.7)*.75)
                add(start+.19,melody,.011,-math.sin(start*.7)*.75)
    for cut in [6,12,18,24,33,42,52,58]:
        t=np.arange(round(.42*sr),dtype=np.float32)/sr
        noise=rng.normal(0,1,len(t)).astype(np.float32)
        air=np.convolve(noise,np.ones(17)/17,mode='same')
        envelope=np.sin(np.pi*np.clip(t/.42,0,1))**2
        add(cut-.22,air*envelope,.07,-.15)
        add(cut,tone(880,.20,True),.04,.2)
    stereo=np.stack([left,right],axis=1)
    tt=np.arange(n)/sr
    fade=np.minimum(1,tt/1.8)*np.minimum(1,(DURATION-tt)/2.2)
    stereo*=fade[:,None]
    peak=float(np.max(np.abs(stereo)))
    stereo*=.78/max(peak,.001)
    path=OUTPUT/'CampusCloud-original-score.wav'
    with wave.open(str(path),'wb') as audio:
        audio.setnchannels(2);audio.setsampwidth(2);audio.setframerate(sr)
        audio.writeframes((np.clip(stereo,-1,1)*32767).astype('<i2').tobytes())
    return path


def preview():
    thumbs=[]
    for i,t in enumerate(BOARDS):
        im=frame(t)
        im.save(OUTPUT/f'board-{i+1:02}.jpg',quality=94)
        thumb=im.resize((640,360),Image.Resampling.LANCZOS)
        tile=Image.new('RGB',(640,400),NAVY)
        tile.paste(thumb,(0,0))
        ImageDraw.Draw(tile).text((14,372),f'{i+1:02} / {t:04.1f}s',font=font(17,'mono'),fill=PALE,anchor='lt')
        thumbs.append(tile)
    sheet=Image.new('RGB',(1920,1200),NAVY)
    for i,im in enumerate(thumbs):sheet.paste(im,((i%3)*640,(i//3)*400))
    sheet.save(OUTPUT/'storyboard.jpg',quality=94)
    frame(3.6).save(OUTPUT/'CampusCloud-poster.jpg',quality=95)
    if TEXT_OVERFLOWS:
        raise RuntimeError(f'Text exceeds the video frame: {sorted(TEXT_OVERFLOWS)}')
    print('PASS: nine design boards, poster, and contact sheet rendered; no frame text overflow.',flush=True)


def render(fps=FPS,width=W):
    if not shutil.which('ffmpeg'):raise RuntimeError('FFmpeg is required.')
    audio=soundtrack()
    captions()
    height=round(width*H/W/2)*2
    path=OUTPUT/'CampusCloud-Motion-Demo-1080p.mp4'
    staging=OUTPUT/'CampusCloud-Motion-Demo.rendering.mp4'
    log=OUTPUT/'ffmpeg-render.log'
    command=['ffmpeg','-hide_banner','-loglevel','warning','-y','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{width}x{height}','-r',str(fps),'-i','pipe:0','-i',str(audio),'-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','fast','-crf','20','-threads','6','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-af','loudnorm=I=-16:TP=-1.5:LRA=7','-movflags','+faststart','-t',str(DURATION),str(staging)]
    started=time.monotonic()
    with log.open('w') as errors:
        process=subprocess.Popen(command,stdin=subprocess.PIPE,stderr=errors)
        try:
            for i in range(DURATION*fps):
                im=frame(i/fps)
                if width!=W:im=im.resize((width,height),Image.Resampling.LANCZOS)
                process.stdin.write(im.tobytes())
                if i%(fps*8)==0:print(f'Rendering {i//fps:02}/{DURATION}s',flush=True)
            process.stdin.close()
            code=process.wait()
        except BaseException:
            process.kill();process.wait();raise
    if code:raise RuntimeError(f'FFmpeg failed; see {log}')
    if TEXT_OVERFLOWS:raise RuntimeError(f'Text overflow: {sorted(TEXT_OVERFLOWS)}')
    probe=subprocess.run(['ffprobe','-v','error','-show_format','-of','json',str(staging)],capture_output=True,text=True,check=True)
    actual_duration=float(json.loads(probe.stdout)['format']['duration'])
    if abs(actual_duration-DURATION)>.1:raise RuntimeError(f'Incomplete render: {actual_duration}s')
    staging.replace(path)
    print(f'PASS: rendered {path.name} ({path.stat().st_size/1e6:.1f} MB) in {time.monotonic()-started:.1f}s.',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--preview',action='store_true')
    parser.add_argument('--render',action='store_true')
    parser.add_argument('--fps',type=int,default=FPS)
    parser.add_argument('--width',type=int,default=W)
    args=parser.parse_args()
    OUTPUT.mkdir(parents=True,exist_ok=True)
    if args.preview or not args.render:preview()
    if args.render:render(args.fps,args.width)
