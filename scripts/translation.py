"""Optional offline translation for the macOS service. Install into Waygo's user directory."""
import os, subprocess, sys, tempfile, zipfile, shutil
from pathlib import Path

os.umask(0o077)
root=Path.home()/'Library/Application Support/Waygo/translation'
root.mkdir(parents=True,exist_ok=True)
if not (root/'lib/ctranslate2').is_dir():
    subprocess.run([sys.executable,'-m','pip','install','--only-binary=:all:','--target',str(root/'lib'),
                    'ctranslate2==4.5.0','sentencepiece==0.2.0','numpy<2'],check=True)
for package in ('translate-en_zh-1_9','translate-th_en-1_9','translate-ja_en-1_1'):
    destination=root/('ja_en' if package.startswith('translate-ja') else package)
    if (destination/'model/model.bin').exists() and (destination/'metadata.json').exists():continue
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        archive=Path(tmp)/'model.zip'
        subprocess.run(['curl','--retry','2','-fsSL','--max-time','600','https://argos-net.com/v1/'+package+'.argosmodel','-o',str(archive)],check=True)
        with zipfile.ZipFile(archive) as data:
            for entry in data.infolist():
                parts=Path(entry.filename).parts[1:]
                if not parts or entry.is_dir() or '..' in parts:continue
                if parts[0] not in ('metadata.json','README.md','sentencepiece.model','model'):continue
                output=destination.joinpath(*parts)
                output.parent.mkdir(exist_ok=True,parents=True)
                with data.open(entry) as source,output.open('wb') as target:
                    shutil.copyfileobj(source,target)
print('本地翻译组件已安装。重新启动 Waygo 本机查价服务后生效。')
