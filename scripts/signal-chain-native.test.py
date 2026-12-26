import unittest, zipfile, tempfile, sys
from pathlib import Path
with tempfile.TemporaryDirectory() as d:
    with zipfile.ZipFile(Path(__file__).resolve().parents[1]/'solver.zip') as z: z.extractall(d)
    sys.path.insert(0,d)
    from hornresp_signal import read_signal,transfer,channel_phase
    from cmath import phase
    from math import pi
    hp=dict(type='highpass',hz=100,profile='butterworth',slope=12)
    lp=dict(hp,type='lowpass')
    def channel(**c): return read_signal(dict(system=c),1)[0]
    class Tests(unittest.TestCase):
        def test_cascade(self):
            c=channel(filters=[hp,hp,lp,dict(hp,enabled=False),dict(type='peaking',hz=100,db=6,q=1)])
            self.assertAlmostEqual(abs(transfer(c,100))**2,.125*10**.6)
            self.assertAlmostEqual(abs(transfer(channel(highpass=hp),100))**2, abs(transfer(channel(filters=[hp]),100))**2)
            self.assertAlmostEqual((channel_phase(c,100)-phase(transfer(c,100))*180/pi)%360,0)
        def test_lowpass(self):
            c=channel(filters=[lp])
            self.assertGreater(abs(transfer(c,1)),.99)
            self.assertLess(abs(transfer(c,10000)),.001)
            self.assertAlmostEqual(channel_phase(c,100),-90)
        def test_shelf_notch(self):
            low=dict(type='lowshelf',hz=100,db=6,q=2**-.5)
            hi=dict(low,type='highshelf')
            notch=dict(type='notch',hz=100,q=2)
            for f in (low,hi):
                c=channel(filters=[f])
                self.assertAlmostEqual(abs(transfer(c,100))**2,10**.3)
                self.assertAlmostEqual(channel_phase(c,100),phase(transfer(c,100))*180/pi)
            self.assertAlmostEqual(abs(transfer(channel(filters=[low]),.001))**2,10**.6)
            self.assertAlmostEqual(abs(transfer(channel(filters=[hi]),1e7))**2,10**.6)
            self.assertAlmostEqual(abs(transfer(channel(filters=[notch]),100)),0)
        def test_validation(self):
            with self.assertRaises(ValueError):channel(filters=[dict(hp,type='invalid')])
    unittest.main()
