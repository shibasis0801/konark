"""Measure numeric colour drift in matched 8K frames captured by benchmark.mjs."""
from pathlib import Path
import argparse
import json

import numpy as np
from PIL import Image

def compare(before, after):
    cameras = ('sea', 'bay', 'approach')
    def read(root):
        rows = json.loads((root/'report.json').read_text())
        assert [row['view'] for row in rows] == list(cameras)
        for r in rows:
            assert (r['quality'], r['width'], r['height']) == ('7680', 7680, 4320)
            assert len(r['runs']) == 3 and sorted(r['runs'])[1] == r['ms']
        return rows
    records = []
    for old, new in zip(read(before), read(after)):
        assert all(old[k] == new[k] for k in ('view','triangles','calls'))
        def rgb(root):
            with Image.open(root / (new['view']+'-7680-patches.png')) as img:
                assert img.size == (960, 960)
                return np.array(img.convert('RGB'), dtype=np.int16)
        error = np.abs(rgb(before) - rgb(after))
        records.append(dict(view=new['view'], before=old, after=new, pixels=error.size//3,
                            mean=round(float(error.mean()), 4),
                            p99=int(np.percentile(error, 99)), maximum=int(error.max())))
    return records

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    args = parser.parse_args()
    output = compare(args.before, args.after)
    Path('benchmark/native.json').write_text(json.dumps(output, indent=2)+'\n')
    for r in output:
        print(r['view'], r['before']['ms'], r['after']['ms'], r['mean'], r['maximum'])
