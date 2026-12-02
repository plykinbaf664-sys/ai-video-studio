"""Stage one original MOV on the common 720x1280/30 clock; preserve raw input and AAC."""
import argparse,hashlib,json,subprocess
from pathlib import Path
import av

def digest(file):
    h=hashlib.sha256()
    with Path(file).open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--id',required=True);a=p.parse_args()
    if not a.id or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in a.id):raise ValueError('Safe source ID required')
    file=Path(a.source).resolve();inbox=(Path.cwd()/'inbox').resolve()
    if inbox not in file.parents or file.suffix.lower() not in ('.mov','.mp4'):raise ValueError('Expected original video inside inbox')
    source_sha=digest(file);folder=Path('public/generated/sources')/a.id;folder.mkdir(parents=True,exist_ok=True)
    report=Path('artifacts/sources')/a.id;report.mkdir(parents=True,exist_ok=True);target=folder/'source.mp4';manifest=report/'normalization.json'
    # Bundled FFmpeg has scale/format and output CFR but excludes the fps/eq filters.
    # Incoming Rec.709 SDR is well exposed: preserve it instead of applying the old outdoor face mask.
    vf='scale=720:1280:flags=lanczos,format=yuv420p'
    if manifest.exists() and target.exists():
        old=json.loads(manifest.read_text(encoding='utf-8'))
        if old['originalSha256']==source_sha and old['videoFilter']==vf and old['normalizedSha256']==digest(target):
            print('Reusing hash-bound normalized source',flush=True);raise SystemExit(0)
        raise RuntimeError('Different staged source exists: use a new ID instead of overwriting')
    ffmpeg=Path('node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe').resolve()
    command=[str(ffmpeg),'-v','error','-y','-threads','1','-filter_threads','1','-i',str(file),'-map','0:v:0','-map','0:a:0','-vf',vf,'-r','30','-c:v','libx264','-crf','12','-preset','veryfast','-threads','1','-c:a','copy','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-movflags','+faststart',str(target)]
    subprocess.run(command,check=True)
    if digest(file)!=source_sha:raise RuntimeError('Original changed during staging')
    with av.open(str(target)) as c:
        v=c.streams.video[0];duration=c.duration/1e6;frames=v.frames
        if (v.width,v.height)!=(720,1280) or float(v.average_rate)!=30:raise RuntimeError('Bad staged geometry')
    data={'originalFile':file.relative_to(Path.cwd()).as_posix(),'originalSha256':source_sha,'normalizedFile':target.as_posix(),'normalizedSha256':digest(target),'videoFilter':vf,'width':720,'height':1280,'fps':30,'frames':frames,'seconds':duration,'audio':'Original AAC copied without re-encoding; final voice is checked against raw MOV PCM.','clock':{'scale':1,'offsetSeconds':0,'method':'FFmpeg display-matrix autorotation, spatial downscale and output CFR30 selection; neutral Rec.709 SDR. No temporal edit or speed change.'},'status':'prepared; selected-frame original normalization proof required before delivery','limitations':['Lossy CRF12 staging is documented; original HEVC/AAC remains unchanged.','No automatic skin isolation or new external inference.']}
    manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(data,ensure_ascii=False,indent=2),flush=True)
