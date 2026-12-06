def rgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))
def lum(h):
    f=lambda c:(c/255/12.92) if c/255<=.03928 else (((c/255)+.055)/1.055)**2.4
    r,g,b=map(f,rgb(h)); return .2126*r+.7152*g+.0722*b
def ratio(a,b):
    x,y=sorted((lum(a),lum(b)),reverse=True); return (x+.05)/(y+.05)
