"""Verify every retained frame against raw HEVC PTS after its declared display rotation."""
import argparse,json,hashlib
from pathlib import Path
import av,numpy as np

def digest(file):
    h=hashlib.sha256()
    with Path(file).open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def score(x,y):
    x=x-x.mean();y=y-y.mean();return float(np.dot(x,y)/(np.linalg.norm(x)*np.linalg.norm(y)))

p=argparse.ArgumentParser();p.add_argument('--job',required=True);a=p.parse_args()
if any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in a.job):raise ValueError('Safe job ID required')
job_file=Path('edits')/f'{a.job}.json';job=json.loads(job_file.read_text(encoding='utf-8'));origin=job['originalSource'];manifest=json.loads(Path(origin['manifestFile']).read_text(encoding='utf-8'))
if digest(origin['file'])!=origin['sha256'] or manifest['originalSha256']!=origin['sha256'] or digest(job['sourceFile'])!=job['sourceSha256'] or manifest['normalizedSha256']!=job['sourceSha256']:raise RuntimeError('Original/normalized source changed')
folder=Path('public/generated/jobs')/a.job;selection=json.loads((folder/'edit.json').read_text(encoding='utf-8'));base=folder/'footage.mp4';roi=job['source']['verificationRoi'];x=round(roi['x']/4);y=round(roi['y']/4);w=round(roi['width']/4);h=round(roi['height']/4)
actual=[]
with av.open(str(base)) as c:
    for f in c.decode(video=0):actual.append(f.reformat(width=180,height=320,format='gray').to_ndarray()[y:y+h,x:x+w].reshape(-1).astype(float))
checks=[];index=0
for clip in selection['timeline']['clips']:
    with av.open(origin['file']) as c:
        video=c.streams.video[0];video.codec_context.thread_count=2
        start=clip['sourceStartFrame']/30;c.seek(max(0,int((start-.1)/video.time_base)),stream=video,backward=True)
        decoded=c.decode(video=0);current=next(decoded);buffer=[];window=1/30+.000001
        for local in range(clip['durationInFrames']):
            wanted=start+local/30
            buffer=[f for f in buffer if float(f.pts*f.time_base)>=wanted-window]
            while current is not None and float(current.pts*current.time_base)<=wanted+window:
                if float(current.pts*current.time_base)>=wanted-window:buffer.append(current)
                try:current=next(decoded)
                except StopIteration:current=None
            candidates=buffer
            options=[]
            for f in candidates:
                portrait=f.width<f.height
                gray=f.reformat(width=180 if portrait else 320,height=320 if portrait else 180,format='gray').to_ndarray()
                if f.rotation==-90:gray=np.rot90(gray,k=-1)
                elif f.rotation==90:gray=np.rot90(gray,k=1)
                elif abs(f.rotation)==180:gray=np.rot90(gray,k=2)
                if gray.shape!=(320,180):raise RuntimeError('Unexpected original display rotation')
                ref=gray[y:y+h,x:x+w].reshape(-1).astype(float);options.append((score(ref,actual[index]),float(f.pts*f.time_base)))
            if not options:raise RuntimeError('No raw frame near expected source PTS')
            correlation,pts=max(options);checks.append({'frame':index,'sourceSeconds':wanted,'rawPtsSeconds':pts,'correlation':correlation,'status':'passed' if correlation>=.97 else 'failed'});index+=1
    print(f'Raw MOV frame proof {clip["id"]}: {index}; min correlation {min(c["correlation"] for c in checks[-clip["durationInFrames"]:]):.6f}',flush=True)
status='passed' if len(checks)==len(actual) and all(c['status']=='passed' for c in checks) else 'failed'
report={'status':status,'originalFile':origin['file'],'originalSha256':origin['sha256'],'normalizedSha256':job['sourceSha256'],'baseSha256':digest(base),'jobSha256':digest(job_file),'sourceRoi':roi,'sourceVideoOffsetFrames':job.get('sourceVideoOffsetFrames',0),'frames':checks,'minimumCorrelation':min(c['correlation'] for c in checks),'maximumTimeErrorMs':max(abs(c['rawPtsSeconds']-c['sourceSeconds'])*1000 for c in checks),'method':'Every retained portrait ROI matched directly to a raw MOV frame within1/30s after metadata rotation and proportional grayscale downscale. Neutral SDR staging; no old outdoor grade. Audio is independently matched to the raw MOV in final media QC.'}
(Path('artifacts/jobs')/a.job/'original-frames.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps({'status':status,'frames':len(checks),'minimumCorrelation':report['minimumCorrelation']}),flush=True)
if status!='passed':raise SystemExit(1)
