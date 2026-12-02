"""Meaningful alpha/clock regression for the isolated native story backend."""
import importlib.util,unittest,sys
sys.dont_write_bytecode=True
from pathlib import Path
import av,numpy as np
spec=importlib.util.spec_from_file_location('story_compositor',Path('scripts/compose-live-story.py'));module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class NativeStoryTest(unittest.TestCase):
    def test_straight_alpha_and_continuous_clock_without_previous_frame_ghost(self):
        source=np.empty((1280,720,3),dtype=np.uint8);source[:]=[30,60,90]
        layer=np.zeros((1920,1080,4),dtype=np.uint8);layer[300:340,400:440]=[200,100,50,128]
        c=module.Compositor();frame=c.frame(av.VideoFrame.from_ndarray(source,format='rgb24'),av.VideoFrame.from_ndarray(layer,format='rgba'),0);out=frame.to_ndarray(format='rgb24')
        self.assertEqual(frame.pts,0);np.testing.assert_allclose(out[100,100],[30,60,90],atol=1)
        np.testing.assert_allclose(out[320,420],np.rint(np.array([200,100,50])*128/255+np.array([30,60,90])*127/255),atol=1)
        layer[:]=0;frame=c.frame(av.VideoFrame.from_ndarray(source,format='rgb24'),av.VideoFrame.from_ndarray(layer,format='rgba'),1)
        self.assertEqual(frame.pts,1);np.testing.assert_allclose(frame.to_ndarray(format='rgb24')[320,420],[30,60,90],atol=1)
        layer[:]=[10,20,30,255];frame=c.frame(av.VideoFrame.from_ndarray(source,format='rgb24'),av.VideoFrame.from_ndarray(layer,format='rgba'),500)
        self.assertEqual(frame.pts,500);np.testing.assert_allclose(frame.to_ndarray(format='rgb24')[320,420],[10,20,30],atol=1)
        layer[:]=0;frame=c.frame(av.VideoFrame.from_ndarray(source,format='rgb24'),av.VideoFrame.from_ndarray(layer,format='rgba'),501)
        self.assertEqual(frame.pts,501);np.testing.assert_allclose(frame.to_ndarray(format='rgb24')[320,420],[30,60,90],atol=1)
if __name__=='__main__':unittest.main()
