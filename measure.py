"""Rendered-frame checks on the fixed camera bookmarks in visual-test.mjs.
The guide's Look library wasn't attached. These are approximate interior masks,
not object-ID buffers. Record highlight and shadow percentiles to reject outliers.
"""
from PIL import Image,ImageDraw
from pathlib import Path
import sys,json
def luma(im,mask=None) -> dict[str,float]:
    hist=im.convert("L").histogram(mask)
    n=sum(hist)
    if not n:
        raise ValueError("Cannot measure a histogram with no pixels")
    def p(q:float) -> float:
        s=0
        for i,h in enumerate(hist):
            s+=h
            if s>=n*q:return round(i/255,3)
        return 1.0
    return dict(mean=round(sum(i*v for i,v in enumerate(hist))/(255*n),3),p01=p(.01),p99=p(.99),whitePercent=round(100*sum(hist[253:])/n,3))
def check(file:Path) -> dict[str,object]:
    im=Image.open(file)
    name=file.stem.split('-')[-1].lower()
    night='night' in name
    person='person' in name or 'pedestrian' in name
    full=luma(im)
    low,high=(.05,.16) if night else (.30,.45)
    result:dict[str,object]=dict(frame=full,frameOK=low<=full['mean']<=high and full['whitePercent']<1)
    if name not in ['vehicle','night','rain','mist','phone','phonenight','pedestrian','phoneperson']:return result
    if person:
        points=[(463,131),(494,132),(493,175),(518,199),(522,292),(511,303),(500,409),(454,409),(450,302),(435,296),(440,202),(463,181)]
        ground=(432,423,524,473)
    else:
        points=[(295,327),(360,290),(422,221),(548,223),(604,271),(605,308),(491,375),(465,374),(298,347)]
        ground=(297,391,455,442)
    sx=im.height/540/(1.55 if 'phone' in name and not person else 1)
    def xy(x,y):return (round(im.width/2+(x-480)*sx),round(im.height/2+(y-270)*sx))
    mask=Image.new('L',im.size)
    ImageDraw.Draw(mask).polygon([xy(*pt) for pt in points],fill=255)
    hero=luma(im,mask)
    road=luma(im.crop((*xy(*ground[:2]),*xy(*ground[2:]))))
    result.update(hero=hero,ground=road['mean'],heroDayThresholdsOK=hero['mean']>=.22 and hero['p01']<=.16 and hero['p99']>=.48 and road['mean']>=.16)
    return result
report={f.name:check(f) for f in map(Path,sys.argv[1:])}
print(json.dumps(report,indent=2))
