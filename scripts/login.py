"""Install or remove the current user's Waygo login item on macOS."""
from pathlib import Path
import os, plistlib, shutil, subprocess, sys, time, urllib.request, json

os.umask(0o077)
home = Path.home()
project = Path(__file__).resolve().parents[1]
base = home/'Library/Application Support/Waygo'
runtime = base/'runtime'
label = 'io.github.dollarnong-jpg.waygo'
domain = 'gui/'+str(os.getuid())
plist = home/'Library/LaunchAgents'/(label+'.plist')

def loaded():
    return subprocess.run(['launchctl','print',domain+'/'+label],capture_output=True).returncode == 0

def stop():
    if loaded():
        subprocess.run(['launchctl','bootout',domain+'/'+label],check=True)
        # bootout may return before launchd releases the old service label.
        for _ in range(50):
            if not loaded():
                break
            time.sleep(0.1)

def healthy():
    try:
        with urllib.request.urlopen('http://127.0.0.1:47431/health',timeout=1) as r:
            return json.load(r).get('service')=='waygo'
    except (OSError,ValueError):
        return False

def stop_air():
    subprocess.run(['launchctl','bootout',domain+'/'+label+'.air'],capture_output=True)
    subprocess.run(['launchctl','remove',label+'.air'],capture_output=True)
    for _ in range(30):
        if subprocess.run(['launchctl','print',domain+'/'+label+'.air'],capture_output=True).returncode:
            break
        time.sleep(0.1)

def air_ready():
    req=urllib.request.Request('http://127.0.0.1:47432/air',headers={'Origin':'http://127.0.0.1:47431'},method='OPTIONS')
    try:
        with urllib.request.urlopen(req,timeout=1) as response:
            return response.status==204
    except OSError:
        return False

if sys.argv[1:] == ['remove']:
    stop_air()
    stop()
    plist.unlink(missing_ok=True)
    print('已关闭 Waygo 登录自启。保留本机运行文件和历史数据。')
    sys.exit()
sync = sys.argv[1:] == ['sync']
if not sync and sys.argv[1:] != ['install']:
    sys.exit('Expected install or remove')
if os.getuid()==0 or sys.platform!='darwin':
    sys.exit('请在 Mac 上以当前用户运行。')
if not (project/'docs/index.html').exists():
    sys.exit('请先构建网页。')
if not loaded() and healthy():
    sys.exit('请先关闭手动启动的 Waygo 服务。')
runtime.mkdir(parents=True,exist_ok=True)
plist.parent.mkdir(exist_ok=True)
# Use an isolated copy so launchd never needs access to Documents or the Git repo.
if sync and not (loaded() and healthy()):
    sys.exit('请先启动本机版。')
if not sync:
    stop_air()
    stop()
for folder,pattern in [('src','*.js'),('service','*.mjs')]:
    (runtime/folder).mkdir(exist_ok=True)
    for file in (project/folder).glob(pattern):
        if not file.name.endswith('.test.js'):
            shutil.copyfile(file,runtime/folder/file.name)
shutil.copyfile(project/'service/translate.py',runtime/'service/translate.py')
shutil.copytree(project/'docs',runtime/'docs',dirs_exist_ok=True)
shutil.copyfile(project/'package.json',runtime/'package.json')
shutil.copyfile(project/'启动自动查价.command',runtime/'start.command')
history='.flight-history.local'
if (project/history).is_file() and not (runtime/history).exists():
    shutil.copyfile(project/history,runtime/history)
modules=project/'node_modules'
if (modules/'playwright').exists():
    for dep in ['playwright','playwright-core']:
        shutil.copytree(modules/dep,runtime/'node_modules'/dep,dirs_exist_ok=True)
if sync:
    # Preserve open login windows on the old service until the next normal restart.
    with urllib.request.urlopen('http://127.0.0.1:47431/health',timeout=3) as response:
        if json.load(response).get('version',0)<4:
            stop_air()
            # The companion is only needed in this login session. Never add
            # a second permanent LaunchAgent alongside the main service.
            helper=runtime/'air.plist'
            helper.write_bytes(plistlib.dumps({
                'Label':label+'.air','WorkingDirectory':str(runtime),
                'ProgramArguments':['/bin/zsh',str(runtime/'start.command'),'air'],
                'RunAtLoad':True,'StandardErrorPath':str(base/'air.log'),
                'KeepAlive':{'SuccessfulExit':False},'ThrottleInterval':20}))
            subprocess.run(['launchctl','bootstrap',domain,str(helper)],check=True)
    for _ in range(25):
        if air_ready():
            break
        time.sleep(0.4)
    else:
        sys.exit('直查模块未启动，请检查 '+str(base/'air.log'))
    print('已同步页面与航司模块，保留已打开的验证窗口。')
    sys.exit()
config={'Label':label,'ProgramArguments':['/bin/zsh',str(runtime/'start.command')],
        'WorkingDirectory':str(runtime),'RunAtLoad':True,
        'KeepAlive':{'SuccessfulExit':False},'ThrottleInterval':30,
        'StandardErrorPath':str(base/'service.log')}
plist.write_bytes(plistlib.dumps(config))
for attempt in range(4):
    result=subprocess.run(['launchctl','bootstrap',domain,str(plist)],capture_output=True)
    if result.returncode==0 or loaded():
        break
    if result.returncode!=5 or attempt==3:
        sys.exit(result.stderr.decode(errors='replace'))
    time.sleep(1)
for i in range(20):
    time.sleep(0.5)
    if healthy() and loaded():
        print('Waygo 已启用登录自启，本机查价服务已连接。')
        break
else:
    stop()
    plist.unlink(missing_ok=True)
    sys.exit('未能连接服务，已撤销自启。请检查 '+str(base/'service.log'))
