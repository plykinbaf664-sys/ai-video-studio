"""Independent unprompted local source windows; raw full-pass ASR is immutable."""
import argparse,hashlib,json,os,sys
from pathlib import Path
import numpy as np
os.environ['HF_HUB_OFFLINE']='1';os.environ['HF_HUB_DISABLE_TELEMETRY']='1'
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio
sys.stdout.reconfigure(encoding='utf-8')
p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--windows',required=True);p.add_argument('--report',required=True);p.add_argument('--cache',default='.cache/whisper');p.add_argument('--beam-size',type=int,choices=[1,5],default=5);p.add_argument('--cpu-threads',type=int,choices=[1,2],default=2);a=p.parse_args()
def digest(file):
    h=hashlib.sha256()
    with Path(file).open('rb') as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()
source=Path(a.source);sha=digest(source);spec=json.loads(Path(a.windows).read_text(encoding='utf-8'))
if spec['sourceSha256']!=sha:raise RuntimeError('Source window request is stale')
dest=Path(a.report)
if dest.exists():
    prev=json.loads(dest.read_text(encoding='utf-8'))
    if prev.get('complete') and prev['sourceSha256']==sha and prev.get('requestSha256')==hashlib.sha256(Path(a.windows).read_bytes()).hexdigest() and all(w.get('beamSize',5)==a.beam_size for w in prev.get('windows',[])):print('Reusing bound source-window decode',flush=True);raise SystemExit(0)
    raise RuntimeError('Different window evidence exists; use a new report ID')
audio=decode_audio(str(source),sampling_rate=16000)
model=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=a.cpu_threads,num_workers=1,download_root=a.cache,local_files_only=True)
checkpoint=Path(str(dest)+'.checkpoint.json');request_sha=digest(a.windows);windows=[];last=0
if checkpoint.exists():
    saved=json.loads(checkpoint.read_text(encoding='utf-8'))
    if saved['sourceSha256']!=sha or saved['requestSha256']!=request_sha or saved['beamSize']!=a.beam_size:raise RuntimeError('Stale source-window checkpoint; use another report ID')
    windows=saved['windows']
    if [[w['startMs'],w['endMs']] for w in windows]!=spec['windowsMs'][:len(windows)]:raise RuntimeError('Checkpoint is not an exact request prefix')
for lo,hi in spec['windowsMs']:
    if lo<last or hi<=lo or hi>len(audio)/16:raise RuntimeError('Invalid/overlapping source window')
    last=hi;wave=audio[round(lo*16):round(hi*16)];wave=np.pad(wave,(0,max(0,16000-len(wave))))
    if any(w['startMs']==lo and w['endMs']==hi for w in windows):continue
    segments,_=model.transcribe(wave,language='ru',beam_size=a.beam_size,word_timestamps=True,condition_on_previous_text=False,vad_filter=False,temperature=0)
    words=[];texts=[]
    for seg in segments:
        texts.append(seg.text)
        for w in seg.words or []:
            if w.start*1000>=hi-lo:continue
            words.append({'text':w.word.strip(),'startMs':round(lo+w.start*1000),'endMs':min(hi,round(lo+w.end*1000)),'confidence':w.probability})
    windows.append({'startMs':lo,'endMs':hi,'prompt':None,'beamSize':a.beam_size,'words':words,'text':' '.join(texts)})
    checkpoint.parent.mkdir(parents=True,exist_ok=True)
    temporary=Path(str(checkpoint)+'.tmp');temporary.write_text(json.dumps({'sourceSha256':sha,'requestSha256':request_sha,'beamSize':a.beam_size,'windows':windows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8');temporary.replace(checkpoint)
    print(f'{lo}-{hi}: '+windows[-1]['text'],flush=True)
if digest(source)!=sha:raise RuntimeError('Source changed during local decode')
dest.parent.mkdir(parents=True,exist_ok=True)
dest.write_text(json.dumps({'complete':True,'timeline':'source','sourceFile':a.source,'sourceSha256':sha,'requestSha256':hashlib.sha256(Path(a.windows).read_bytes()).hexdigest(),'prompt':None,'engine':'faster-whisper','model':'small','windows':windows,'limitations':['Independent same-model-family decode supports candidates; not human phonetic approval.','No expected text prompts or external private uploads.']},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
