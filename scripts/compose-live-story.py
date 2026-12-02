"""Native continuous full portrait + frame-numbered transparent story layers.
No source frame is dropped/stopped under opaque cutaways. PCM is muxed separately.
"""
import argparse,hashlib,json,time
from fractions import Fraction
from pathlib import Path
import av,numpy as np

def digest(file):
    h=hashlib.sha256()
    with Path(file).open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()

class Compositor:
    def __init__(self):self.graph=None
    def frame(self,source,layer,index):
        # Decode YUV using its metadata, then use the same bilinear enlargement
        # as the normal browser preview. RGB alpha composition is native libav.
        base=source.reformat(width=1080,height=1920,format='rgba',interpolation='BILINEAR')
        base.pts=layer.pts=index;base.time_base=layer.time_base=Fraction(1,30)
        if self.graph is None:
            self.graph=av.filter.Graph()
            self.a=self.graph.add_buffer(template=base);self.b=self.graph.add_buffer(template=layer)
            over=self.graph.add('overlay','format=rgb:alpha=straight');self.sink=self.graph.add('buffersink')
            self.a.link_to(over,0,0);self.b.link_to(over,0,1);over.link_to(self.sink);self.graph.configure()
        self.a.push(base);self.b.push(layer);out=self.sink.pull()
        if out.pts!=index:raise RuntimeError('Native overlay changed the output frame clock')
        return out

def png_frame(file):
    with av.open(str(file)) as c:return next(c.decode(video=0)).reformat(format='rgba')
def save_png(file,frame):
    frame=frame.reformat(format='rgb24');frame.pts=0
    with av.open(str(file),'w') as c:
        stream=c.add_stream('png',rate=1);stream.width=frame.width;stream.height=frame.height;stream.pix_fmt='rgb24'
        for p in stream.encode(frame):c.mux(p)
        for p in stream.encode():c.mux(p)

def main():
    p=argparse.ArgumentParser();p.add_argument('--folder',required=True);p.add_argument('--overlays',required=True);p.add_argument('--output');p.add_argument('--report',required=True);p.add_argument('--stills');a=p.parse_args()
    folder=Path(a.folder);edit=json.loads((folder/'edit.json').read_text(encoding='utf-8'));job=edit['job'];base=folder/'footage.mp4';count=edit['timeline']['durationInFrames']
    if job.get('visualPlan',{}).get('treatment')!='live-story-v1':raise RuntimeError('Wrong native treatment')
    for s in job['scenes']:
        v=s.get('viewport') or job['viewports'][s['kind']]
        if s['kind']!='full' or any(v[k]!=value for k,value in {'x':0,'y':0,'width':1080,'height':1920,'sourceY':0,'zoom':1}.items()):raise RuntimeError('Native path requires the unchanged full portrait')
    base_sha=digest(base);requested=json.loads(Path(a.stills).read_text(encoding='utf-8')) if a.stills else None
    targets={i['frame']:i for i in requested} if requested else None;checks=[];aggregate=hashlib.sha256();began=time.time();comp=Compositor();done=0
    output=av.open(a.output,'w') if not requested else None
    if output:
        stream=output.add_stream('libx264',rate=30);stream.width=1080;stream.height=1920;stream.pix_fmt='yuv420p';stream.options={'crf':'18','preset':'veryfast','threads':'1','x264-params':'rc-lookahead=8:sync-lookahead=0:colorprim=bt709:transfer=bt709:colormatrix=bt709'}
    try:
        with av.open(str(base)) as c:
            c.streams.video[0].codec_context.thread_count=1
            for i,source in enumerate(c.decode(video=0)):
                if i>=count:raise RuntimeError('Unexpected extra base frame')
                if targets is not None and i not in targets:continue
                layer_file=Path(a.overlays)/f'frame-{i:06d}.png';layer=png_frame(layer_file)
                if (layer.width,layer.height)!=(1080,1920):raise RuntimeError('Wrong overlay resolution')
                aggregate.update(str(i).encode()+bytes.fromhex(digest(layer_file)));result=comp.frame(source,layer,i);done+=1
                if requested:
                    target=Path(targets[i]['native']);save_png(target,result)
                    expected=png_frame(targets[i]['normal']).reformat(format='rgb24').to_ndarray().astype(float);actual=result.reformat(format='rgb24').to_ndarray().astype(float)
                    delta=np.abs(expected-actual);corr=float(np.corrcoef(expected.mean(axis=2).ravel(),actual.mean(axis=2).ravel())[0,1]);alpha=layer.to_ndarray()[:,:,3]
                    okay=float(delta.mean())<=4 and corr>=.99
                    checks.append({'frame':i,'normalFile':targets[i]['normal'],'normalSha256':digest(targets[i]['normal']),'nativeFile':str(target),'nativeSha256':digest(target),'meanAbsoluteRgbError':float(delta.mean()),'lumaCorrelation':corr,'hasTransparentPixels':bool((alpha<255).any()),'status':'passed' if okay else 'failed'})
                else:
                    encoded=result.reformat(format='yuv420p',dst_colorspace='ITU709');encoded.pts=i;encoded.time_base=Fraction(1,30)
                    for packet in stream.encode(encoded):output.mux(packet)
                    if done%150==0:print(f'Native composite {done}/{count}',flush=True)
        if output:
            if done!=count:raise RuntimeError('Missing native source/overlay frame')
            for packet in stream.encode():output.mux(packet)
    finally:
        if output:output.close()
    if digest(base)!=base_sha:raise RuntimeError('Source cache changed during native composition')
    if targets is not None and done!=len(targets):raise RuntimeError('Missing native comparison still')
    status='passed' if not checks or all(c['status']=='passed' for c in checks) else 'failed'
    report={'status':status,'method':'Native continuous frame-numbered full portrait plus straight-alpha PNGs; original audio/mix muxed separately. Every base frame advances, including beneath opaque cutaways.','jobSha256':edit['jobSha256'],'baseSha256':base_sha,'frames':done,'overlaySequenceSha256':aggregate.hexdigest(),'width':1080,'height':1920,'fps':30,'secondsSpent':time.time()-began,'checks':checks}
    if a.output:report['videoSha256']=digest(a.output)
    Path(a.report).write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps({k:report[k] for k in ['status','frames','secondsSpent']}),flush=True)
    if status!='passed':raise SystemExit(1)
if __name__=='__main__':main()
