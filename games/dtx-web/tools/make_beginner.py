from pathlib import Path
import numpy as np, wave, subprocess, zipfile, tempfile, json
root=Path(__file__).resolve().parents[1]
rate=44100; bpm=76; beat=60/bpm; bars=12; dur=bars*4*beat+1
rng=np.random.default_rng(175)
music=np.zeros((int(rate*dur),2),dtype=np.float32)
def hz(m): return 440*2**((m-69)/12)
def guitar(m, t, sustain=.9):
    x=2*np.pi*hz(m)*t
    env=(1-np.exp(-t*125))*np.exp(-t/sustain)
    return (np.sin(x)+.40*np.sin(2*x+.3)*np.exp(-t*3)+.21*np.sin(3*x)*np.exp(-t*4)+.09*np.sin(5*x)*np.exp(-t*7))*env
def add(m,at,seconds,amp,pan,bass=False):
    start=int(at*rate);n=min(len(music)-start,int(seconds*rate))
    if n<=0:return
    t=np.arange(n)/rate
    sig=guitar(m,t,1.75 if bass else .84)*amp
    sig*=np.minimum(1,(n-1-np.arange(n))/(rate*.055))
    music[start:start+n,0]+=sig*np.sqrt((1-pan)/2)
    music[start:start+n,1]+=sig*np.sqrt((1+pan)/2)
# Original chord sequence, melody and arrangement; no samples or material from Green Day.
progression=[(50,[57,62,65,69]),(46,[53,58,62,65]),(48,[55,60,64,67]),(43,[55,58,62,67]),(50,[57,62,65,69]),(48,[55,60,64,67]),(46,[53,58,62,65]),(45,[57,60,64,69]),(43,[55,58,62,67]),(46,[53,58,62,65]),(48,[55,60,64,67]),(50,[57,62,65,69])]
for bar,(rootnote,chord) in enumerate(progression):
    base=bar*4*beat
    for k in range(8):
        add(chord[[0,1,2,3,2,1,3,2][k]],base+k*.5*beat,beat*.95,.16,-.38)
    for k in (0,2):
        add(rootnote-12,base+k*beat,beat*1.8,.23,0,True)
        for i,n in enumerate(chord):
            add(n,base+k*beat+i*.019,beat*1.9,.052,.43)
    if bar>=4:
        for k,n in [(1,chord[-1]+12),(3,chord[2]+12)]:
            add(n,base+k*beat,beat*.82,.055,.1)
fade=np.minimum(1,np.arange(len(music))/(rate*.02))*np.minimum(1,(len(music)-1-np.arange(len(music)))/(rate*.6))
music*=fade[:,None];music*=.8/max(.8,np.max(np.abs(music)))
def wav(path,data):
    with wave.open(str(path),'wb') as f:
        f.setnchannels(data.shape[1] if data.ndim>1 else 1);f.setsampwidth(2);f.setframerate(rate);f.writeframes((np.clip(data,-1,1)*32767).astype('<i2').tobytes())
with tempfile.TemporaryDirectory() as td:
    folder=Path(td);wav(folder/'backing.wav',music)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(folder/'backing.wav'),'-codec:a','libmp3lame','-b:a','112k',str(folder/'backing.mp3')],check=True)
    for name,dt in [('kick',.3),('snare',.23),('hat',.13),('crash',.65)]:
        t=np.arange(int(rate*dt))/rate;noise=rng.uniform(-1,1,len(t));high=np.diff(noise,prepend=0)
        if name=='kick': sig=.8*np.sin(2*np.pi*(49*t+4*(1-np.exp(-t*30))))*np.exp(-t*16)
        elif name=='snare':sig=(.55*noise+.25*np.sin(2*np.pi*175*t))*np.exp(-t*23)
        else:sig=.26*high*np.exp(-t*(36 if name=='hat' else 7))
        wav(folder/(name+'.wav'),sig)
    lines=['; Original beginner rock chart by Pulse Kit','#TITLE: Quiet Horizon (Easy)','#ARTIST: Pulse Kit Original','#BPM: 76','#DLEVEL: 12','#WAV01: backing.mp3','#WAV02: hat.wav','#WAV03: snare.wav','#WAV04: kick.wav','#WAV05: crash.wav','#00001: 01']
    for m in range(bars):
        lines += [f'#{m:03d}11: 0200020002000200',f'#{m:03d}12: 00030003',f'#{m:03d}13: 04000400']
        if m in (0,4,8):lines.append(f'#{m:03d}16: 05')
    chart='\n'.join(lines)+'\n';(folder/'quiet-horizon.dtx').write_text(chart)
    with zipfile.ZipFile(root/'dist/songs/quiet-horizon.zip','w',zipfile.ZIP_DEFLATED) as z:
        for f in ['quiet-horizon.dtx','backing.mp3','hat.wav','snare.wav','kick.wav','crash.wav']:z.write(folder/f,f)
    # The in-game built-in uses the same physical DTX ZIP and parser.
    (root/'dist/songs/quiet-horizon-chart.js').write_text('export default '+json.dumps(chart)+';\n')
