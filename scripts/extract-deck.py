from pathlib import Path
import fitz

root = Path(__file__).resolve().parents[1]
out = root / 'public' / 'deck'
out.mkdir(parents=True, exist_ok=True)
doc = fitz.open(root / 'downloadfile.pdf')
assert len(doc) == 6
mapping = {}
for row, suit in enumerate(('hearts','diamonds','clubs')):
    mapping[suit,14] = (0,row,0)
    mapping[suit,6] = (1,row,2)
    for col, rank in enumerate((7,8,9)):
        mapping[suit,rank] = (2,row,col)
    for col, rank in enumerate((10,11,12)):
        mapping[suit,rank] = (3,row,col)
    mapping[suit,13] = (5,1,row)
for rank,row,col in ((14,0,0),(6,1,2),(7,2,0),(8,2,1),(9,2,2)):
    mapping['spades',rank] = (4,row,col)
for rank,row,col in ((10,0,0),(11,0,1),(12,0,2),(13,2,0)):
    mapping['spades',rank] = (5,row,col)
assert len(mapping) == 36
for (suit,rank),(page,row,col) in mapping.items():
    p = doc[page]
    boxes = [d['rect'] for d in p.get_drawings() if 150 < d['rect'].width < 165 and 230 < d['rect'].height < 245]
    box = min(boxes,key=lambda b: abs(b.x0-(47.5+170.58*col))+abs(b.y0-(40+253*row)))
    assert abs(box.x0-(47.5+170.58*col)) < 10 and abs(box.y0-(40+253*row)) < 15
    p.get_pixmap(matrix=fitz.Matrix(2,2),clip=box,alpha=False).save(out / f'{suit}-{rank}.png')
print('Extracted 36 card faces')
