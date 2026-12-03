"""Browser regression of standalone React canvas/gallery, not authenticated Shopify."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
ROOT = '/tmp/reeltap-admin-fixture'

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

def run(browser, url, width, device, reduced):
    page = browser.new_page(viewport={'width': width, 'height': 900}, reduced_motion=reduced)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    canvas = page.frame_locator('iframe')
    canvas.locator('.rt-widget').wait_for()
    page.get_by_role('button', name=device, exact=True).click()
    expect_width = 390 if device == 'Mobile' else 1280
    page.wait_for_function('(w)=>document.querySelector("iframe").contentWindow.innerWidth===w', arg=expect_width)
    assert page.locator('body').evaluate('(e)=>e.scrollWidth<=document.documentElement.clientWidth+1'), f'admin overflow at {width}'
    expect(canvas.locator('.rt-card')).to_have_count(6)
    expect(canvas.locator('.rt-widget')).to_have_css('--rt-gap', '12px')
    page.get_by_role('button', name='Increase gap').click()
    expect(canvas.locator('.rt-widget')).to_have_css('--rt-gap', '20px')
    page.get_by_role('button', name='Toggle titles').click()
    expect(canvas.locator('.rt-card-title')).to_have_count(0)
    page.get_by_label('Layout').select_option('gallery')
    expect(canvas.locator('.rt-track')).to_have_css('display', 'grid')
    assert canvas.locator('.rt-track').evaluate('(e)=>getComputedStyle(e).gridTemplateColumns.split(" ").length') == (2 if device == 'Mobile' else 4)
    page.get_by_label('Layout').select_option('stories')
    expect(canvas.locator('.rt-stories')).to_have_count(1)
    assert canvas.locator('.rt-poster').first.evaluate('(e)=>Math.abs(e.clientWidth-e.clientHeight)<=1')
    poster = page.get_by_role('link', name='Edit Fixture video 1')
    poster.focus()
    expect(poster).to_be_focused()
    poster.hover()
    if reduced == 'reduce':
        page.wait_for_timeout(350)
        expect(poster.locator('video')).to_have_count(0)
    else:
        poster.locator('video').wait_for(state='attached')
        assert poster.locator('video').evaluate('(v)=>v.muted && v.playsInline')
        page.mouse.move(0, 0)
        poster.locator('video').wait_for(state='detached')
    assert not errors, errors
    page.close()

with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=ROOT)) as server:
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            for engine in [p.chromium, p.webkit]:
                browser = engine.launch()
                for width, device, reduced in [(320, 'Mobile', 'reduce'), (390, 'Mobile', 'no-preference'), (768, 'Desktop', 'reduce'), (1024, 'Desktop', 'reduce'), (1440, 'Desktop', 'no-preference')]:
                    run(browser, url, width, device, reduced)
                browser.close()
                print(engine.name, 'admin canvas/gallery fixture: 5 responsive scenarios passed')
    finally:
        server.shutdown()
