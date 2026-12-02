"""A fixed analysis window handles tiny approximate ASR spans without music automation."""
def music_word_window(word, samples, rate, minimum_ms=0):
    start=round(word['startMs']*rate/1000);end=round(word['endMs']*rate/1000)
    minimum=round(minimum_ms*rate/1000)
    if end-start<minimum:
        center=(start+end)//2;start=center-minimum//2;end=start+minimum
    if start<0:end-=start;start=0
    if end>samples:start=max(0,start-(end-samples));end=samples
    return max(0,start),min(samples,end)
