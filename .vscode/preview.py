#!/usr/bin/env python3
"""Shared macOS VS Code preview runner. Project commands live in preview.json."""
import argparse
import json
import os
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import time
from urllib.request import build_opener, ProxyHandler
import webbrowser

ROOT = Path(__file__).resolve().parent.parent
CHILDREN = []
STOPPING = False

def stop(signum=None, frame=None):
    global STOPPING
    if STOPPING: return
    STOPPING = True
    # Each service owns its process group, including npm's server descendants.
    for child in reversed(CHILDREN):
        try: os.killpg(child.pid, signal.SIGTERM)
        except ProcessLookupError: pass
        except PermissionError:
            if child.poll() is None: raise

def cleanup():
    stop()
    deadline = time.monotonic() + 5
    for child in reversed(CHILDREN):
        try: child.wait(timeout=max(.1, deadline-time.monotonic()))
        except subprocess.TimeoutExpired:
            try: os.killpg(child.pid, signal.SIGKILL)
            except ProcessLookupError: pass
            child.wait(timeout=3)

def spawn(service):
    env = os.environ.copy()
    env.update({'PYTHONUNBUFFERED':'1','PYTHONDONTWRITEBYTECODE':'1'})
    env.update(service.get('env', {}))
    cmd = [sys.executable if x == '{python}' else x for x in service['command']]
    child = subprocess.Popen(cmd, cwd=ROOT/service.get('cwd','.'), env=env, start_new_session=True)
    CHILDREN.append(child)
    return child

def check(profile):
    for item in profile.get('requires', []):
        if not (ROOT/item).exists(): raise RuntimeError('缺少 '+item+'。'+profile.get('install','请按项目 README 准备依赖或数据。'))
    for service in profile.get('prepare', [])+profile.get('services', []):
        if not (ROOT/service.get('cwd','.')).is_dir(): raise RuntimeError('启动目录不存在：'+service['cwd'])
        cmd=service['command'][0]
        if cmd!='{python}' and not shutil.which(cmd): raise RuntimeError('未找到 '+cmd+'，请先安装并重新打开 VS Code。')

def wechat_failure(returncode, output):
    # DevTools 2.02 can print a failed open (code 10) and still exit with 0.
    if '需要重新登录' in output or 'please login' in output.lower():
        return '微信开发者工具登录已失效，请在工具中扫码重新登录，再运行预览任务。'
    if 'service port disabled' in output.lower() or '服务端口已关闭' in output:
        return '微信开发者工具服务端口未开启，请在设置 → 安全设置中开启后重试。'
    if returncode or '[error]' in output.lower() or '✖' in output:
        return '开发者工具未能打开项目，请检查上方错误和工具内的提示。'
    return None

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--profile', default='default')
    parser.add_argument('--open', action='store_true')
    parser.add_argument('--check', action='store_true')
    args=parser.parse_args()
    config=json.loads((ROOT/'.vscode/preview.json').read_text())
    profile=config['profiles'][args.profile]
    check(profile)
    if args.check:
        print('配置检查通过：'+config['name']+' / '+profile['label'],flush=True)
        return 0
    if profile.get('mode')=='wechat':
        cli=Path('/Applications/wechatwebdevtools.app/Contents/MacOS/cli')
        if not cli.exists(): raise RuntimeError('请先安装微信开发者工具。小程序需要原生工具预览。')
        print('正在打开微信开发者工具。首次使用需登录，并在设置 → 安全设置中启用服务端口。',flush=True)
        try:
            result=subprocess.run([str(cli),'open','--project',str(ROOT/profile.get('project','.'))],capture_output=True,text=True,errors='replace',timeout=90)
        except subprocess.TimeoutExpired:
            print('开发者工具未在 90 秒内完成打开请求，请检查工具中的登录或确认弹窗。',flush=True)
            return 1
        output=result.stdout+result.stderr
        print(output, end='' if output.endswith('\n') else '\n', flush=True)
        failure=wechat_failure(result.returncode, output)
        if failure:
            print(failure,flush=True)
            return 1
        print('已发送打开请求；编译与真机效果以开发者工具为准。',flush=True)
        return 0
    ports=[s['port'] for s in profile['services']]
    for port in ports:
        with socket.socket() as s:
            s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
            try: s.bind(('127.0.0.1',port))
            except OSError: raise RuntimeError(f'端口 {port} 已被占用。请在原启动终端停止该服务后重试；本任务不会结束其他进程。')
    signal.signal(signal.SIGINT,stop)
    signal.signal(signal.SIGTERM,stop)
    signal.signal(signal.SIGHUP,stop)
    try:
        print('正在启动：'+config['name']+' / '+profile['label'],flush=True)
        for service in profile.get('prepare', []):
            child=spawn(service)
            while child.poll() is None and not STOPPING: time.sleep(.1)
            if STOPPING: return 0
            if child.returncode: raise RuntimeError('预览准备失败，请查看上方错误。')
            CHILDREN.remove(child)
        for service in profile['services']: spawn(service)
        pending=list(profile.get('checks', []))
        opener=build_opener(ProxyHandler({}))
        deadline=time.monotonic()+120
        while pending and not STOPPING:
            if any(c.poll() is not None for c in CHILDREN) and not STOPPING: raise RuntimeError('预览服务提前退出，请查看上方错误。')
            for url in pending[:]:
                try:
                    with opener.open(url,timeout=2) as response:
                        if response.status==200: pending.remove(url)
                except (OSError,ValueError): pass
            if time.monotonic()>deadline: raise RuntimeError('启动超时，尚未就绪：'+', '.join(pending))
            if pending: time.sleep(.3)
        if STOPPING: return 0
        print('\n预览已就绪：',flush=True)
        for url in profile['urls']: print('  '+url,flush=True)
        print('在终端按 Ctrl+C 停止本次启动的全部服务。',flush=True)
        if args.open: webbrowser.open(profile['urls'][0])
        while not STOPPING:
            if any(c.poll() is not None for c in CHILDREN) and not STOPPING: raise RuntimeError('一个服务已退出，正在停止其余预览服务。')
            time.sleep(.3)
        return 0
    finally:
        cleanup()
        print('预览已停止。',flush=True)

if __name__=='__main__':
    # GUI-launched VS Code may omit Homebrew from PATH. Preserve existing precedence.
    os.environ['PATH']=os.environ.get('PATH','')+':/opt/homebrew/bin:/usr/local/bin'
    try: raise SystemExit(main())
    except (RuntimeError,KeyError,FileNotFoundError,ValueError) as error:
        print('预览启动失败：'+str(error),file=sys.stderr,flush=True)
        raise SystemExit(1)
