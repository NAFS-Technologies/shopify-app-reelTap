"""Exercise the actual extension against local, generated video in Chromium and WebKit.
This is an emulation/fixture test, not physical-device or live-store acceptance."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import re
import runpy
import subprocess
import tempfile
import threading
from playwright.sync_api import sync_playwright

BASE=Path(__file__).resolve().parents[1]
fixtures=runpy.run_path(str(BASE/"scripts/storefront-smoke.py"))
VIDEO=fixtures["VIDEO"]
SECOND="shopify-"+"c"*32
SOURCE=BASE/"extensions/reeltap-theme/assets/reeltap.js"
CSS=BASE/"extensions/reeltap-theme/assets/reeltap.css"

@contextmanager
def fixture_server():
    with tempfile.TemporaryDirectory(prefix="reeltap-playback-") as temp:
        directory=Path(temp)
        for filename,codec,extra in [
            ("clip.mp4","libx264",["-pix_fmt","yuv420p","-movflags","+faststart"]),
            ("clip.webm","libvpx",["-pix_fmt","yuv420p","-b:v","120k"])
        ]:
            subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","lavfi","-i","testsrc2=size=160x284:rate=15","-t","4","-an","-c:v",codec,*extra,str(directory/filename)],check=True,timeout=30)
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*args):
                pass
            def do_GET(self):
                if self.path=="/":
                    markup=fixtures["immersive_markup"](False)
                    markup=markup.replace('data-rt-layout="carousel"','data-rt-layout="feed" data-rt-next="true"')
                    markup=markup.replace('data-rt-video="'+fixtures["SOCIAL"]+'"','data-rt-video="'+SECOND+'"')
                    markup=markup.replace("Watch social video","Watch second video")
                    markup=re.sub(r'<div class="rt-media"><div class="rt-social".*?</template>',
                        '<div class="rt-media"><video controls muted playsinline preload="none"></video></div><div class="rt-products">Second video products</div></template>',markup,count=1,flags=re.S)
                    data=markup.encode();self.send_response(200);self.send_header("Content-Type","text/html; charset=utf-8");self.send_header("Content-Length",str(len(data)));self.end_headers();self.wfile.write(data);return
                filename=self.path.lstrip("/")
                if filename not in ("clip.mp4","clip.webm"):
                    self.send_error(404);return
                data=(directory/filename).read_bytes()
                size=len(data);start=0;end=size-1;partial=False
                value=self.headers.get("Range")
                if value:
                    match=re.fullmatch(r"bytes=(\d+)-(\d*)",value)
                    if not match or int(match.group(1))>=size:
                        self.send_response(416);self.send_header("Content-Range",f"bytes */{size}");self.end_headers();return
                    start=int(match.group(1));end=min(size-1,int(match.group(2))) if match.group(2) else size-1
                    if end<start:
                        self.send_error(416);return
                    partial=True
                self.send_response(206 if partial else 200);self.send_header("Content-Type","video/mp4" if filename.endswith("mp4") else "video/webm")
                self.send_header("Accept-Ranges","bytes");self.send_header("Content-Length",str(end-start+1))
                if partial:self.send_header("Content-Range",f"bytes {start}-{end}/{size}")
                self.end_headers()
                try:self.wfile.write(data[start:end+1])
                except (BrokenPipeError,ConnectionResetError):pass
        server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:yield f"http://127.0.0.1:{server.server_port}/"
        finally:server.shutdown();server.server_close();thread.join(timeout=3)

def prepare(browser,address,reduce=False,autoplay=True):
    page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=2,reduced_motion="reduce" if reduce else "no-preference")
    page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(address) else route.abort())
    errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(address)
    page.evaluate("""autoplay => {
      const test=document.createElement('video');
      const src=test.canPlayType('video/mp4; codecs="avc1.42E01E"')?'clip.mp4':test.canPlayType('video/webm; codecs="vp8"')?'clip.webm':'';
      if(!src)throw new Error("No supported native test codec");
      document.querySelectorAll('template[data-rt-slide]').forEach(t=>t.content.querySelector('video').src=src);
      document.querySelector('[data-reeltap]').dataset.rtAutoplay=String(autoplay);
      window.fetch=async(url,options)=>{if(url==='/en/cart.js')return new Response('{"item_count":0,"items":[]}');throw new Error("Unexpected fetch: "+url);};
    }""",autoplay)
    page.add_style_tag(path=str(CSS));page.add_script_tag(path=str(SOURCE))
    page.locator("[data-rt-ready]").wait_for()
    return page,errors

def test_playback(browser,address,name):
    page,errors=prepare(browser,address)
    page.get_by_role("button",name="Watch native video").tap()
    page.wait_for_function("""()=>{const v=document.querySelector('dialog video');return v&&v.muted&&!v.paused&&v.currentTime>.15&&v.duration>0}""",timeout=20000)
    assert page.locator("dialog .rt-products").is_hidden()
    # Real media reaches its ended event; the next native video must autoplay.
    page.evaluate("""()=>{const v=document.querySelector('dialog video');v.currentTime=v.duration-.2;}""")
    page.wait_for_function("""()=>{const v=document.querySelector('dialog video');return document.querySelector('[data-rt-position]').textContent==='2 / 2'&&v&&!v.paused&&v.currentTime>.12}""",timeout=20000)
    page.locator("[data-rt-shop-toggle]").tap()
    assert page.locator("dialog .rt-products").is_visible()
    assert page.locator("dialog video").evaluate("(v)=>!v.paused")
    # Gesture handler is exercised with synthetic coordinates; not physical touch hardware.
    page.evaluate("""()=>{const media=document.querySelector('dialog .rt-media');for(const [type,y] of [['touchstart',100],['touchend',250]]){const event=new Event(type,{bubbles:true});Object.defineProperty(event,'changedTouches',{value:[{clientX:120,clientY:y}]});media.dispatchEvent(event);}}""")
    page.wait_for_function("document.querySelector('[data-rt-position]').textContent==='1 / 2'")
    page.locator("[data-rt-close]").tap()
    page.wait_for_function("!document.querySelector('dialog').open && !document.querySelector('dialog video')")
    assert not errors,errors
    page.close()
    for reduce,autoplay in [(True,True),(False,False)]:
        page,errors=prepare(browser,address,reduce,autoplay)
        page.get_by_role("button",name="Watch native video").tap()
        # Check the playback policy after a paint/task cycle without forcing media load.
        page.wait_for_function("document.querySelector('dialog video')!==null")
        assert page.locator("dialog video").evaluate("(v)=>v.paused && v.currentTime===0")
        page.get_by_role("button",name="Next",exact=True).tap()
        assert page.locator("dialog video").evaluate("(v)=>v.paused && v.currentTime===0")
        assert not errors,errors
        page.close()
    print(f"PASS {name}: actual native media, muted autoplay, advance, shopping continuity, swipe handler, close cleanup, reduced motion and disabled autoplay")

if __name__=="__main__":
    with fixture_server() as address,sync_playwright() as p:
        engines=os.environ.get("REELTAP_PLAYBACK_ENGINES","chromium,webkit").split(",")
        for name in engines:
            if name not in ("chromium","webkit"):raise ValueError("Unsupported browser")
            options={"headless":True}
            if name=="chromium":
                options["args"]=["--no-sandbox"]
                if os.environ.get("CHROMIUM_PATH"):options["executable_path"]=os.environ["CHROMIUM_PATH"]
            browser=getattr(p,name).launch(**options)
            try:test_playback(browser,address,name)
            finally:browser.close()
