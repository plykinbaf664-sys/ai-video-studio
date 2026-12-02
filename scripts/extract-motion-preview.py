import argparse,json,hashlib
from pathlib import Path
import av
p=argparse.ArgumentParser();p.add_argument('--report',required=True);a=p.parse_args();folder=Path(a.report)
data=json.loads((folder/'motion-preview.json').read_text(encoding='utf-8'));file=Path(data['file'])
if hashlib.sha256(file.read_bytes()).hexdigest()!=data['sha256']:raise RuntimeError('Motion preview bytes changed')
points={}
for c in data['clips']:
    for cue in c['cues']:
        for delta in [-1,8,26]:
            n=c['previewFrom']+max(0,min(c['frames']-1,cue['frame']-c['originalFrom']+delta))
            points[n]={'stage':c['stage'],'cue':cue['id'],'sourceOutputFrame':c['originalFrom']+n-c['previewFrom']}
    points[c['previewFrom']+c['frames']-1]={'stage':c['stage'],'cue':'exit','sourceOutputFrame':c['originalFrom']+c['frames']-1}
dest=folder/'motion-frames';dest.mkdir(exist_ok=True);items=[]
with av.open(str(file)) as source:
    source.streams.video[0].codec_context.thread_count=1
    for i,frame in enumerate(source.decode(video=0)):
        if i not in points:continue
        target=dest/f'frame-{i}.png';f=frame.reformat(width=360,height=640,format='rgb24');f.pts=0
        with av.open(str(target),'w') as out:
            s=out.add_stream('png',rate=1);s.width=360;s.height=640;s.pix_fmt='rgb24';s.thread_count=1
            for packet in s.encode(f):out.mux(packet)
            for packet in s.encode():out.mux(packet)
        q=points[i];items.append({'frame':i,'file':target.as_posix(),'mediaSha256':data['sha256'],**q,'label':f"{q['stage']}/{q['cue']} · {q['sourceOutputFrame']/30:.2f}s"})
if len(items)!=len(points):raise RuntimeError('Missing actual motion preview frames')
(folder/'motion-previews.json').write_text(json.dumps(items,indent=2)+'\n',encoding='utf-8')
print(f'Extracted {len(items)} actual motion preview frames',flush=True)
