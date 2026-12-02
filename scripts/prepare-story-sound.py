"""Layer declared Foley over byte-identical approved PCM; never alter voice/bed."""
import argparse,hashlib,json,wave,shutil,runpy
from pathlib import Path
import numpy as np
p=argparse.ArgumentParser();p.add_argument('--job',required=True);a=p.parse_args();job=json.loads(Path(f'edits/{a.job}.json').read_text(encoding='utf-8'));plan=job['soundDesign'];folder=Path(f'public/generated/jobs/{a.job}');report=Path(f'artifacts/jobs/{a.job}');parent=Path(f"public/generated/jobs/{plan['referenceJobId']}")
digest=lambda f:hashlib.sha256(Path(f).read_bytes()).hexdigest()
def read(file):
    with wave.open(str(file),'rb') as w:
        if (w.getframerate(),w.getnchannels(),w.getsampwidth())!=(48000,2,2):raise RuntimeError('Foley mix requires exact stereo48k PCM16')
        return np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').reshape(-1,2).astype(np.int32)
def save(file,pcm):
    if abs(pcm).max()>32766:raise RuntimeError('Foley would clip')
    with wave.open(str(file),'wb') as w:w.setframerate(48000);w.setnchannels(2);w.setsampwidth(2);w.writeframes(pcm.astype('<i2').tobytes())
for name in ['continuous.voice.wav','continuous.bed.wav']:
    if digest(folder/name)!=digest(parent/name):raise RuntimeError('Approved voice/bed changed')
shutil.copyfile(parent/'continuous.mix.wav',folder/'approved.mix.wav');base=read(folder/'approved.mix.wav');effects=np.zeros_like(base,dtype=float)
catalog=json.loads(Path('assets/catalog.json').read_text(encoding='utf-8'))['items'];assets={}
for declared in plan['assets']:
    item=next(x for x in catalog if x['id']==declared['id']);proof=json.loads(Path(item['license']['file']).read_text(encoding='utf-8'))
    if digest(item['path'])!=declared['sha256'] or item['sha256']!=declared['sha256'] or not proof['review']['noVoiceOrMusic']:raise RuntimeError('Unbound Foley source')
    assets[item['id']]=read(item['path'])
for cue in plan['events']:
    start=cue['from']*1600;n=cue['duration']*1600;sample=assets[cue['assetId']][:n]
    if len(sample)!=n or start+n>len(base):raise RuntimeError('Cue outside its actual source/clock')
    effects[start:start+n]+=sample*cue['gain']
decode=runpy.run_path('scripts/prepare-editorial-audio.py')['decode'];voice=decode(folder/'continuous.voice.wav');bed=decode(folder/'continuous.bed.wav');selection=json.loads((report/'selection.json').read_text(encoding='utf-8'));window=runpy.run_path('scripts/lib/music_windows.py')['music_word_window']
def leads(stem):
    values=[]
    for word in selection['outputCaptions']:
        start,end=window(word,len(base),48000,200);v=np.sqrt(np.mean(voice[start:end]**2));b=np.sqrt(np.mean((bed[start:end]+stem[start:end]/32768)**2));values.append(float(20*np.log10(max(v,1e-10)/max(b,1e-10))))
    return values
scale=1.
while min(leads(effects*scale))<11.999:scale*=.8
if scale<.05:raise RuntimeError('Effects would be inaudible beneath quiet speech; redesign cues')
effects=np.round(effects*scale).astype(np.int32);mix=base+effects
if abs(mix).max()/32768>=.97:raise RuntimeError('Insufficient mix headroom')
save(folder/'continuous.effects.wav',effects);save(folder/'continuous.mix.wav',mix)
bound={name:digest(folder/name) for name in ['continuous.voice.wav','continuous.bed.wav','approved.mix.wav','continuous.effects.wav','continuous.mix.wav']}
record={'status':'passed-approved-stems-plus-declared-foley','jobId':a.job,'referenceJobId':plan['referenceJobId'],'jobSha256':digest(f'edits/{a.job}.json'),'hashes':bound,'assets':plan['assets'],'events':plan['events'],'effectScale':scale,'effectsPeakDbFS':float(20*np.log10(max(abs(effects).max()/32768,1e-10))),'samplePeak':float(abs(mix).max()/32768),'minimumVoiceAboveCombinedBackgroundDb':min(leads(effects)),'musicAutomation':'none; approved bed byte-identical','arithmetic':'PCM16 final samples equal approved mix + separate signed effects stem exactly; no voice/bed processing','source':'Original procedural non-vocal Foley, not claimed recorded keyboard','limitations':['Measurements are not human continuous audition.']}
(report/'sound-design.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf-8');print(json.dumps({k:v for k,v in record.items() if k not in ['events','assets']}),flush=True)
