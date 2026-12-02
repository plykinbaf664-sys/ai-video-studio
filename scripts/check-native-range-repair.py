"""Verify a metadata-only H264 range repair against coded pictures/AAC and RGB preview."""
import argparse,hashlib,json
from pathlib import Path
from fractions import Fraction
import av,numpy as np
p=argparse.ArgumentParser();p.add_argument('--before',required=True);p.add_argument('--after',required=True);p.add_argument('--preflight',required=True);p.add_argument('--report',required=True);a=p.parse_args()
def sha(file):return hashlib.sha256(Path(file).read_bytes()).hexdigest()
def payloads(file):
    pictures=hashlib.sha256();audio=hashlib.sha256();vt=[];at=[];picture_count=0
    with av.open(file) as c:
        v=c.streams.video[0];s=c.streams.audio[0];extra=v.codec_context.extradata
        if not extra or extra[0]!=1:raise RuntimeError('Expected MP4 AVC configuration')
        size=(extra[4]&3)+1
        for packet in c.demux(v,s):
            if not packet.size:continue
            data=bytes(packet);clock=[str(Fraction(x)*packet.time_base) if x is not None else None for x in [packet.pts,packet.dts,packet.duration]]
            if packet.stream.index==s.index:audio.update(len(data).to_bytes(4,'big'));audio.update(data);at.append(clock)
            else:
                vt.append(clock);offset=0
                while offset<len(data):
                    n=int.from_bytes(data[offset:offset+size],'big');offset+=size;nal=data[offset:offset+n];offset+=n
                    if not nal or offset>len(data):raise RuntimeError('Malformed AVC packet')
                    if nal[0]&31 in [1,5]:pictures.update(n.to_bytes(4,'big'));pictures.update(nal);picture_count+=1
    return {'pictureNalSha256':pictures.hexdigest(),'pictureNalCount':picture_count,'videoPacketClocksSha256':hashlib.sha256(json.dumps(vt).encode()).hexdigest(),'audioPacketSha256':audio.hexdigest(),'audioPacketClocksSha256':hashlib.sha256(json.dumps(at).encode()).hexdigest(),'videoPackets':len(vt),'audioPackets':len(at)}
def audio_pcm(file):
    h=hashlib.sha256()
    with av.open(file) as c:
        r=av.AudioResampler(format='s16p',layout='stereo',rate=48000)
        for frame in c.decode(audio=0):
            for f in r.resample(frame):h.update(f.to_ndarray().tobytes())
        for f in r.resample(None):h.update(f.to_ndarray().tobytes())
    return h.hexdigest()
def sample(file,index):
    with av.open(file) as c:
        stream=c.streams.video[0];c.seek(int(Fraction(index,30)/stream.time_base),stream=stream)
        for f in c.decode(video=0):
            if round(float(f.pts*f.time_base)*30)==index:return f.to_ndarray(format='rgb24').astype(float)
    raise RuntimeError('Missing comparison frame')
before=payloads(a.before);after=payloads(a.after)
if before!=after:raise RuntimeError('Range repair changed coded pictures, AAC or packet clocks')
old_pcm=audio_pcm(a.before);new_pcm=audio_pcm(a.after)
if old_pcm!=new_pcm:raise RuntimeError('Range repair changed decoded final audio')
preflight=json.loads(Path(a.preflight).read_text(encoding='utf-8'));checks=[]
for expected in preflight['checks']:
    n=expected['frame']
    with av.open(expected['normalFile']) as image:reference=next(image.decode(video=0)).to_ndarray(format='rgb24').astype(float)
    old=sample(a.before,n);new=sample(a.after,n);error=float(abs(new-reference).mean());correlation=float(np.corrcoef(reference.mean(axis=2).ravel(),new.mean(axis=2).ravel())[0,1]);checks.append({'frame':n,'browserFile':expected['normalFile'],'beforeMeanRgbError':float(abs(old-reference).mean()),'afterMeanRgbError':error,'lumaCorrelation':correlation,'status':'passed' if error<=4 and correlation>=.99 else 'failed'})
if any(c['status']!='passed' for c in checks):raise RuntimeError('Corrected encoded frames do not match the RGB preview: '+json.dumps(checks))
report={'status':'passed-metadata-only-range-repair','method':'H264 VUI/container full-range flags corrected to describe unchanged full-range picture samples. No video re-encode, pixel-grade change, AAC re-encode or clock change. Actual post-encode RGB compared to normal browser preview.','beforeSha256':sha(a.before),'afterSha256':sha(a.after),'codedMediaIdentity':before,'decodedAudioPcmSha256':new_pcm,'checks':checks,'jobSha256':preflight['jobSha256'],'baseSha256':preflight['baseSha256'],'beforeRange':'tv','afterRange':'pc','beforeFile':a.before,'afterFile':a.after}
Path(a.report).write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps({'status':report['status'],'before':report['beforeSha256'],'after':report['afterSha256'],'framesChecked':len(checks),'maximumAfterRgbError':max(c['afterMeanRgbError'] for c in checks)}),flush=True)
