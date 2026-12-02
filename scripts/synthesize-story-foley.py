"""Original deterministic short non-vocal Foley approximations, not recorded audio."""
import hashlib,json,wave
from pathlib import Path
import numpy as np
rate=48000;folder=Path('assets/library/sfx');folder.mkdir(parents=True,exist_ok=True);items=[]
for name,seed,low,high in [('mechanical-key-v1',251,185,2900),('phone-tap-v1',252,260,4100)]:
    t=np.arange(4800)/rate;rng=np.random.default_rng(seed);noise=rng.normal(0,1,len(t))
    smooth=np.convolve(noise,np.ones(13)/13,mode='same');grain=noise-smooth
    attack=(1-np.exp(-t*4000));envelope=np.exp(-t*145)*attack
    body=.46*np.sin(2*np.pi*low*t)*np.exp(-t*100)+.19*np.sin(2*np.pi*high*t)*np.exp(-t*230)
    signal=(.22*grain*envelope+body*attack)
    # A soft switch-return click follows the impact, rather than a synthetic beep.
    rebound=np.roll(grain,round(.018*rate))*.08*np.exp(-np.maximum(t-.018,0)*220)*(t>=.018)
    signal+=rebound;signal*=np.minimum(1,(.1-t)/.007);signal=signal/max(abs(signal))*.65
    stereo=np.stack([signal,np.roll(signal,5)*.95],axis=1);pcm=np.round(stereo*32767).astype('<i2');target=folder/f'{name}.wav'
    if target.exists():raise RuntimeError('Versioned original assets must not be overwritten')
    with wave.open(str(target),'wb') as out:out.setnchannels(2);out.setsampwidth(2);out.setframerate(rate);out.writeframes(pcm.tobytes())
    proof=folder/f'{name}.provenance.json';record={'id':f'sfx-{name}','origin':'Original deterministic procedural non-vocal Foley approximation','generator':'scripts/synthesize-story-foley.py','seed':seed,'sampleRate':rate,'durationSeconds':.1,'assetSha256':hashlib.sha256(target.read_bytes()).hexdigest(),'review':{'noVoiceOrMusic':True,'usable':True},'rights':'project-original'}
    proof.write_text(json.dumps(record,indent=2)+'\n',encoding='utf-8');items.append({'id':record['id'],'kind':'audio','path':target.as_posix(),'sha256':record['assetSha256'],'usage':'candidate','license':{'label':'Original project procedural Foley; no third-party recording','file':proof.as_posix(),'source':'Original for this project'}})
catalog=Path('assets/catalog.json');data=json.loads(catalog.read_text(encoding='utf-8'))
if any(a['id'] in {i['id'] for i in data['items']} for a in items):raise RuntimeError('Sound IDs already registered')
data['items'].extend(items);catalog.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(items),flush=True)
