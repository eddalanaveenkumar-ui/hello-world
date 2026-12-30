"""Draw the surveyed map and report district bounds. Usage: python geography.py map.json map.png"""
from PIL import Image, ImageDraw, ImageFont
import json,sys
data = json.load(open(sys.argv[1]))
im = Image.new("RGB",(1383,904),"#102734")
ground = Image.new("RGB",(461,261))
from PIL import ImageColor
for i,(y,water,track) in enumerate(data["grid"]):
    fill = "#236276" if y<-.45 else "#428996" if y<0 else "#dec396" if y<.13 else "#719675" if y<1 else "#466e5b" if y<3 else "#806f56" if y<6 else "#b0a586"
    ground.putpixel((i%461,i//461),ImageColor.getrgb(fill))
im.paste(ground.resize((1383,783)),(0,66))
draw=ImageDraw.Draw(im,'RGBA')
def xy(x,z): return (3*x+691,457+3*z)
def path(points):return [xy(*p) for p in points]
def label(p,text,size=15,c='white',anchor='mm'):
    font=ImageFont.truetype("DejaVuSans.ttf",size)
    draw.text(p,text,c,font,anchor=anchor,stroke_width=2,stroke_fill='#102734')
for _,poly in data['districts']:draw.polygon(path(poly),fill=(24,38,44,86),outline=(249,232,170,150))
for width,line in data['roads']:
    if len(line)>1:draw.line(path(line),(255,249,223,140),max(1,int(width*3)))
for i,(_,_,rail) in enumerate(data["grid"]):
    if rail:draw.point(xy(i%461-230,i//461-130),'#f38857')
draw.rectangle((0,0,1383,65),'#102734')
draw.rectangle((0,849,1383,904),'#102734')
for name,poly in data['districts']:
    x,z=zip(*poly)
    label(xy(sum(x)/len(x),sum(z)/len(z)),name)
    print(name,*(round(n,2) for n in [min(x),max(x),min(z),max(z)]))
for island in data['islands']:
    x,z=island['x'],island['z']
    if abs(x)<215 and abs(z)<125:label(xy(x,z),island['label'],13,'#b7eeef')
label(xy(160,-113),'● Cedar Falls',19,'#ffde84')
label((24,33),'HAWKINS   /   Watersheds and transport',25,'white','lm')
label((1356,33),'Survey   −230 … +230 X     −130 … +130 Z      N ↑',17,'#bce1d9','rm')
label((24,876),'District boundaries in gold      Roads in ivory      Rail corridors in orange      Sea level 0      Highlands above 3 in brown',17,'#e9e7dd','lm')
im.save(sys.argv[2])
