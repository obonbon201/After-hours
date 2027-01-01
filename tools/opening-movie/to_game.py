# put the built opening-cartoon.js into the game page (../../public/index.html), set to play the finished film file
import os
H=os.path.dirname(os.path.abspath(__file__)); P=H+'/../../public/index.html'
s=open(P).read(); n=open(H+'/opening-cartoon.js').read()
def r(a,c):
    global n
    assert n.count(a)==1,(n.count(a),a[:60]); n=n.replace(a,c)
r("file: './narrator-cm.wav'","file: './assets/audio/narration/narrator-cm.wav'")
r("video: null,","video: { file: './assets/video/opening.mp4', audio: './assets/audio/opening.mp3', gain: 1.11 },")
r("const iw = Math.max(1, box.w || innerWidth), ih = Math.max(1, box.h || innerHeight)","const iw = Math.max(1, innerWidth), ih = Math.max(1, innerHeight)")
n='\n'.join(l for l in n.split('\n') if 'const box = window.AHFilmBox || {};' not in l)
r("cap = (box.lines || (coarse ? 640 : 720)) * filmScale","cap = (coarse ? 640 : 720) * filmScale")
r("if (W > 1920) { W = 1920;","if (W > 1800) { W = 1800;")
t='<script data-src="stage1/opening-cartoon.js">'; i=s.index(t)+len(t); j=s.index('</script>',i)
open(P,'w').write(s[:i]+'\n'+n.strip()+'\n'+s[j:])
