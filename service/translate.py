"""Short public travel labels, processed in-memory using local Argos packages."""
from pathlib import Path
from functools import lru_cache
import sys, json
root=Path.home()/'Library/Application Support/Waygo/translation'
sys.path.insert(0,str(root/'lib'))
import ctranslate2, sentencepiece
paths={}
for metadata in root.glob('*/metadata.json'):
    meta=json.loads(metadata.read_text())
    paths[meta['from_code'],meta['to_code']]=metadata.parent

@lru_cache(maxsize=3)
def engine(pair):
    path=paths[pair]
    pieces=sentencepiece.SentencePieceProcessor(model_file=str(path/'sentencepiece.model'))
    model=ctranslate2.Translator(str(path/'model'),device='cpu',intra_threads=2,inter_threads=1)
    return pieces, model

def convert(text,pair):
    pieces,model=engine(pair)
    tokens=pieces.encode(text,out_type=str)
    result=model.translate_batch([tokens],beam_size=2,max_decoding_length=min(220,len(tokens)*4+18),repetition_penalty=1.1)
    return ''.join(result[0].hypotheses[0]).replace('▁',' ').strip()

for line in sys.stdin:
    try:
        language,text=json.loads(line)
        if language!='en':
            text=convert(text,(language,'en'))
        out=convert(text,('en','zh'))
    except Exception:
        out=''
    print(json.dumps(out,ensure_ascii=False),flush=True)
