"""Dependency-isolated Chromium smoke test using the real storefront JS.
No Shopify account or social network is contacted; responses and markup are fixtures.
Run: python -m pip install playwright; python -m playwright install chromium
     python scripts/storefront-smoke.py
Set CHROMIUM_PATH to use an installed browser instead.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parents[1]
SOURCE = BASE / 'extensions/reeltap-theme/assets/reeltap.js'
VIDEO = 'shopify-' + 'a' * 32
SOCIAL = 'tiktok-' + 'b' * 32


def fixture(tracking=True):
    return f'''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ReelTap fixture</title></head><body>
<div id="cart-icon-bubble">0</div>
<div data-reeltap data-rt-layout="carousel" data-rt-widget="block_1" data-rt-tracking="{str(tracking).lower()}">
  <button data-rt-open="0" data-rt-video="{VIDEO}">Watch native video</button>
  <button data-rt-open="1" data-rt-video="{SOCIAL}">Watch social video</button>
  <template data-rt-slide data-rt-video="{VIDEO}">
    <div class="rt-media" data-rt-timing='[{{"product":"gid://shopify/Product/1","start":0,"end":5,"x":50,"y":40}}]' data-rt-captions='[{{"start":0,"end":2,"text":"Test caption"}}]'><video controls muted playsinline preload="none"></video></div>
    <div class="rt-products"><div data-rt-product="gid://shopify/Product/1"><a href="/products/test" data-rt-product-link>First product</a>
    <form data-rt-cart><label>Include <input type="checkbox" data-rt-include checked></label><label>Option<select name="id"><option value="101">Red</option><option value="102">Blue</option><option value="103" disabled>Unavailable</option></select></label><button type="submit">Add first</button></form></div>
    <div data-rt-product="gid://shopify/Product/2"><a href="/products/second" data-rt-product-link>Second product</a><form data-rt-cart><label>Include <input type="checkbox" data-rt-include checked></label><select name="id"><option value="201">Default</option></select><button type="submit">Add second</button></form></div>
    <button data-rt-shop-look>Add selected</button><a href="/cart">View cart</a></div>
  </template>
  <template data-rt-slide data-rt-video="{SOCIAL}"><div class="rt-media"><div class="rt-social" data-rt-platform="tiktok" data-rt-id="1234567890123456789"><button data-rt-load>Load video</button><a href="https://www.tiktok.com/@test/video/1234567890123456789">Original</a></div></div><div class="rt-products">Social products</div></template>
  <dialog aria-label="Watch and shop"><button data-rt-prev>Previous</button><span data-rt-position></span><button data-rt-share>Share</button><button data-rt-next>Next</button><button data-rt-minimize hidden>Minimize</button><button data-rt-restore hidden>Restore</button><button data-rt-close>Close video</button><div data-rt-content></div><details class="rt-bag"><summary>Shopping bag</summary><div data-rt-bag></div></details><div data-rt-status role="status"></div></dialog>
</div>
<script>
window.events=[];window.consents={{analytics:true,marketing:true}};
window.Shopify={{routes:{{root:'/en/'}},customerPrivacy:{{analyticsProcessingAllowed:()=>consents.analytics,marketingAllowed:()=>consents.marketing}},analytics:{{publish:(name,data)=>{{events.push({{name,...data}});return Promise.resolve(true);}}}}}};
</script></body></html>'''



def immersive_markup(tracking=True):
    markup=fixture(tracking).replace('<div data-reeltap','<div class="rt-widget rt-carousel" style="--rt-mobile:2.25;--rt-desktop:5.25;--rt-radius:12px" data-reeltap')
    markup=markup.replace('<dialog aria-label="Watch and shop">','<dialog class="rt-dialog rt-immersive" aria-label="Watch and shop"><div class="rt-toolbar">')
    markup=markup.replace('<button data-rt-close>Close video</button>', '<button class="rt-player-bag-button" data-rt-bag-toggle aria-expanded="false">Shopping bag</button><button data-rt-close>Close video</button></div><progress class="rt-progress" data-rt-progress max="100" value="0"></progress><button class="rt-shop-back" data-rt-shop-back hidden>Back to video</button>')
    markup=markup.replace('<div data-rt-content></div>', '<div data-rt-content class="rt-content"></div><div class="rt-featured-dock" data-rt-dock hidden><div data-rt-dock-info class="rt-featured-info"></div><div class="rt-dock-actions"><button data-rt-quick-add hidden>Add to cart</button><button data-rt-shop-toggle>Shop this video</button></div></div>')
    return markup.replace('<div data-rt-status role="status">','<div class="rt-status" data-rt-status role="status">')

def run(browser, viewport, tracking=True, immersive=False):
    page = browser.new_page(viewport=viewport, reduced_motion='reduce', has_touch=viewport['width']<600)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    # All external requests are blocked; Shopify responses are simulated in page.
    page.route('**/*', lambda route: route.abort())
    markup=immersive_markup(tracking) if immersive else fixture(tracking)
    page.set_content(markup)
    if immersive:
        page.add_style_tag(path=str(BASE / 'extensions/reeltap-theme/assets/reeltap.css'))
    page.evaluate("""() => {
      window.cartRequests=[];window.failNext=false;
      window.fetch=async(url,options)=>{
        if(url==='/en/cart/add.js'){
          cartRequests.push(JSON.parse(options.body));
          if(failNext){failNext=false;return new Response('{}',{status:422});}
          return new Response(JSON.stringify({sections:{'cart-icon-bubble':'<div id="cart-icon-bubble">3</div>'}}));
        }
        if(url==='/en/cart.js')return new Response('{"item_count":3,"items":[{"key":"fixture-line","title":"Example item","quantity":1}]}');
        if(url==='/en/cart/change.js'){const data=JSON.parse(options.body);cartRequests.push(data);return new Response(JSON.stringify({item_count:data.quantity,items:data.quantity?[{key:'fixture-line',title:'Example item',quantity:data.quantity}]:[]}));}
        throw new Error('Unexpected fixture fetch '+url);
      };
    }""")
    page.add_script_tag(path=str(SOURCE))
    page.locator('[data-rt-ready]').wait_for()
    card = page.get_by_role('button', name='Watch native video')
    card.click()
    dialog = page.locator('dialog')
    assert dialog.evaluate('(d)=>d.open')
    assert page.locator('[data-rt-position]').inner_text() == '1 / 2'
    assert page.locator('dialog video').evaluate('(v)=>v.paused'), 'reduced motion should prevent autoplay'
    assert page.locator('dialog .rt-hotspot').count() == 1
    page.locator('dialog .rt-cc').click()
    assert page.locator('dialog .rt-cc').get_attribute('aria-pressed') == 'true'
    page.get_by_role('button', name='Minimize').click()
    assert dialog.evaluate('(d)=>d.open && d.classList.contains("rt-minimized")')
    assert page.evaluate('document.documentElement.style.overflow') == ''
    if immersive:
        for attr in ['prev','next','share','position','minimize','bag-toggle']:
            assert page.locator(f'dialog [data-rt-{attr}]').is_hidden(), f'minimized {attr} must be hidden'
        assert page.locator('dialog .rt-toolbar').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'), 'mini toolbar must not overflow'
        assert page.locator('dialog [data-rt-close]').is_visible()
    page.get_by_role('button', name='Restore').click()
    assert dialog.evaluate('(d)=>d.open && !d.classList.contains("rt-minimized")')
    if immersive and viewport['width'] < 750:
        assert page.locator('dialog .rt-products').is_hidden()
        page.locator('[data-rt-shop-toggle]').click()
        assert page.locator('dialog .rt-products').is_visible()
        page.locator('[data-rt-shop-back]').click()
        assert page.locator('dialog .rt-products').is_hidden()
        page.locator('[data-rt-shop-toggle]').click()
    page.locator('dialog select').first.select_option('102')
    page.get_by_role('button', name='Add first').click()
    page.wait_for_function('document.querySelector("[data-rt-status]").textContent.includes("Added to cart")')
    assert page.evaluate('cartRequests.at(-1)')['items'][0]['id'] == '102'
    if tracking:
        assert page.evaluate('cartRequests.at(-1)')['items'][0]['properties']['_reeltap_video'] == VIDEO
    else:
        assert 'properties' not in page.evaluate('cartRequests.at(-1)')['items'][0]
    assert dialog.evaluate('(d)=>d.open'), 'cart addition must not dismiss the player'
    assert page.locator('#cart-icon-bubble').inner_text() == '3'
    page.locator('.rt-bag summary').click()
    page.get_by_role('button', name='Increase quantity of Example item × 1').click()
    page.wait_for_function('document.querySelector("[data-rt-bag]").textContent.includes("× 2")')
    assert page.evaluate('cartRequests.at(-1).quantity') == 2
    assert dialog.evaluate('(d)=>d.open')
    page.locator('.rt-bag summary').click()
    page.evaluate('consents.marketing=false; events.length=0')
    page.get_by_role('button', name='Add selected').click()
    page.wait_for_function('document.querySelector("[data-rt-status]").textContent.includes("Added to cart")')
    assert len(page.evaluate('cartRequests.at(-1)')['items']) == 2
    assert all('properties' not in item for item in page.evaluate('cartRequests.at(-1)')['items'])
    page.evaluate('consents.analytics=false; events.length=0')
    page.evaluate('failNext=true')
    page.get_by_role('button', name='Add first').click()
    page.wait_for_function('document.querySelector("[data-rt-status]").textContent.includes("Could not add")')
    assert dialog.evaluate('(d)=>d.open')
    assert page.get_by_role('button', name='Add first').is_enabled()
    assert page.evaluate('events.length') == 0
    page.get_by_role('button', name='Next', exact=True).click()
    assert page.locator('[data-rt-position]').inner_text() == '2 / 2'
    assert page.locator('iframe').count() == 0
    page.get_by_role('button', name='Load video').click()
    page.wait_for_function('!!document.querySelector("iframe")')
    assert page.locator('iframe').get_attribute('src').startswith('https://www.tiktok.com/player/v1/')
    page.get_by_role('button', name='Previous', exact=True).click()
    assert page.locator('iframe').count() == 0
    page.keyboard.press('Escape')
    page.wait_for_function('!document.querySelector("dialog").open && document.documentElement.style.overflow === ""')
    assert card.evaluate('(e)=>e===document.activeElement')
    assert page.locator('[data-rt-content]').inner_html() == ''
    assert not errors, errors
    page.close()
    print(f'PASS {viewport["width"]}px tracking={tracking}: modal, variants, captions, hotspot, single/multi-add, consent, failure, lazy embeds, cleanup and focus')


def test_immersive_options(browser):
    page=browser.new_page(viewport={'width':320,'height':568}, reduced_motion='reduce', has_touch=True)
    errors=[]
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda route: route.abort())
    markup=immersive_markup(True)
    markup=markup.replace('<form data-rt-cart><label>Include', '<form data-rt-cart data-rt-options><label>Include',1)
    markup=markup.replace('<option value="101">Red</option><option value="102">Blue</option><option value="103" disabled>Unavailable</option>', '<option value="101" data-rt-variant-title="Red" disabled>Red</option><option value="102" data-rt-variant-title="Blue" selected>Blue</option><option value="103" data-rt-variant-title="Unavailable" disabled>Unavailable</option>')
    markup=markup.replace('Social products</div></template>', '<div data-rt-product="gid://shopify/Product/3" data-rt-title="Default product" data-rt-default="true" data-rt-available="true" data-rt-price="BDT 500"><a href="/products/default">Default product</a><form data-rt-cart><label hidden>Option<select name="id"><option value="301">Default</option></select></label><button type="submit">Add default</button></form></div></div></template>')
    page.set_content(markup)
    page.add_style_tag(path=str(BASE/'extensions/reeltap-theme/assets/reeltap.css'))
    page.evaluate("""() => {window.cartRequests=[];window.fetch=async(url,options)=>{if(url==='/en/cart/add.js'){cartRequests.push(JSON.parse(options.body));return new Response('{}');}if(url==='/en/cart.js')return new Response(JSON.stringify({item_count:cartRequests.length,items:[]}));throw new Error('Unexpected '+url);};}""")
    page.add_script_tag(path=str(SOURCE))
    page.locator('[data-rt-ready]').wait_for()
    page.get_by_role('button',name='Watch native video').click()
    dialog=page.locator('dialog')
    assert page.locator('dialog .rt-products').is_hidden()
    assert page.locator('[data-rt-quick-add]').is_hidden()
    page.locator('[data-rt-shop-toggle]').click()
    assert page.locator('[data-rt-shop-back]').evaluate('(e)=>e===document.activeElement')
    assert page.get_by_role('button',name='Red — Sold out').is_disabled()
    page.get_by_role('button',name='Blue',exact=True).click()
    assert page.locator('dialog select').first.input_value()=='102'
    assert page.get_by_role('button',name='Blue',exact=True).get_attribute('aria-pressed')=='true'
    assert page.get_by_role('button',name='Unavailable — Sold out').is_disabled()
    page.get_by_role('button',name='Add first').click()
    page.wait_for_function('cartRequests.length===1 && document.querySelector("[data-rt-status]").textContent.includes("Added to cart")')
    assert page.evaluate('cartRequests[0].items[0].id')=='102'
    assert page.get_by_role('button',name='Red — Sold out').is_disabled()
    assert page.get_by_role('button',name='Blue',exact=True).get_attribute('aria-pressed')=='true'
    page.locator('[data-rt-shop-back]').click()
    assert page.locator('dialog .rt-products').is_hidden()
    page.get_by_role('button',name='Next',exact=True).click()
    assert page.locator('[data-rt-quick-add]').is_visible()
    assert page.locator('iframe').count()==0
    page.locator('[data-rt-quick-add]').click()
    page.wait_for_function('cartRequests.length===2 && document.querySelector("[data-rt-status]").textContent.includes("Added to cart")')
    assert page.evaluate('cartRequests[1].items[0].id')=='301'
    assert page.locator('[data-rt-bag-toggle]').inner_text().endswith('(2)')
    assert dialog.evaluate('(d)=>d.open && d.getBoundingClientRect().width<=innerWidth+1 && d.getBoundingClientRect().height<=innerHeight+1')
    page.locator('[data-rt-bag-toggle]').click()
    assert page.locator('dialog .rt-bag').evaluate('(d)=>d.open')
    page.keyboard.press('Escape')
    page.wait_for_function('!document.querySelector("dialog").open')
    assert not errors,errors
    page.close()
    print('PASS 320px immersive: variant chips, sold-out options, focus, quick add, bag count, bounded dialog')


def test_delayed_cart(browser):
    page=browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
    errors=[]
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda route: route.abort())
    page.set_content(immersive_markup(True))
    page.add_style_tag(path=str(BASE/'extensions/reeltap-theme/assets/reeltap.css'))
    page.evaluate("""() => {
      window.requests=[];window.releaseCart=null;window.count=0;
      window.fetch=async(url,options)=>{
        if(url==='/en/cart/add.js'){requests.push(JSON.parse(options.body));return new Promise(resolve=>{releaseCart=()=>{count=1;resolve(new Response('{}'));};});}
        if(url==='/en/cart.js')return new Response(JSON.stringify({item_count:count,items:[]}));
        throw new Error('Unexpected '+url);
      };
    }""")
    page.add_script_tag(path=str(SOURCE))
    page.locator('[data-rt-ready]').wait_for()
    page.get_by_role('button',name='Watch native video').click()
    page.locator('[data-rt-shop-toggle]').click()
    page.get_by_role('button',name='Add first').click()
    page.wait_for_function('typeof releaseCart==="function"')
    page.keyboard.press('Escape')
    page.wait_for_function('!document.querySelector("dialog").open')
    page.get_by_role('button',name='Watch social video').click()
    page.evaluate('releaseCart()')
    page.wait_for_function('document.querySelector("[data-rt-bag-toggle]").textContent.endsWith("(1)")')
    assert page.locator('[data-rt-position]').inner_text()=='2 / 2'
    assert page.locator('[data-rt-status]').inner_text()==''
    assert page.locator('dialog').evaluate('(d)=>d.open')
    assert not errors,errors
    page.close()
    print('PASS delayed cart: completion updates the count but not the next video status')

def test_multi_widget(browser):
    page=browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda route:route.abort())
    page.set_content(immersive_markup(True))
    page.evaluate("""() => {
      const copy=document.querySelector('[data-reeltap]').cloneNode(true);copy.dataset.rtWidget='block_2';
      document.body.append(copy);window.count=0;window.fetch=async(url,options)=>{
        if(url==='/en/cart/add.js'){count++;return new Response('{}');}
        if(url==='/en/cart.js')return new Response(JSON.stringify({item_count:count,items:[]}));
        throw new Error('Unexpected '+url);
      };
    }""")
    page.add_style_tag(path=str(BASE/'extensions/reeltap-theme/assets/reeltap.css'))
    page.add_script_tag(path=str(SOURCE))
    root=page.locator('[data-reeltap]').first
    second=page.locator('[data-reeltap]').nth(1)
    root.locator('[data-rt-open="0"]').click()
    root.locator('.rt-cc').click()
    root.locator('[data-rt-shop-toggle]').click()
    root.get_by_role('button',name='Add first').click()
    page.wait_for_function('document.querySelectorAll("[data-rt-bag-toggle]")[1].textContent.endsWith("(1)")')
    root.locator('[data-rt-next]').click()
    root.locator('[data-rt-prev]').click()
    assert root.locator('.rt-cc').get_attribute('aria-pressed')=='true'
    page.keyboard.press('Escape')
    page.wait_for_function('!document.querySelector("dialog").open')
    second.locator('[data-rt-open="0"]').click()
    assert second.locator('.rt-cc').get_attribute('aria-pressed')=='true'
    assert second.locator('[data-rt-bag-toggle]').inner_text().endswith('(1)')
    page.keyboard.press('Escape')
    page.wait_for_function('!document.querySelectorAll("dialog")[1].open')
    assert not errors,errors
    page.close()
    print('PASS multiple widgets: synchronized cart count and same-document caption preference')

def test_watch_buy(browser, viewport):
    page = browser.new_page(viewport=viewport, reduced_motion='reduce', has_touch=viewport['width'] < 750)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda route: route.abort())
    markup = immersive_markup().replace('rt-widget rt-carousel', 'rt-widget rt-carousel rt-watch-buy')
    markup = markup.replace('rt-dialog rt-immersive', 'rt-dialog rt-immersive rt-buy-player')
    markup = markup.replace('<div id="cart-icon-bubble">0</div>', '')
    markup = markup.replace('<div class="rt-status"', '<span class="rt-cart-announcement" data-rt-player-cart-status role="status"></span><div class="rt-status"')
    poster = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
    cards = f'''
    <div class="rt-track">
      <article class="rt-buy-tile" data-rt-video="{VIDEO}">
        <button class="rt-card" aria-label="Watch native video" data-rt-open="0" data-rt-video="{VIDEO}"><span class="rt-poster"><img src="{poster}" alt=""></span></button>
        <button class="rt-buy-tile-action" data-rt-card-options="0">Choose options</button>
      </article>
      <article class="rt-buy-tile" data-rt-video="{SOCIAL}">
        <button class="rt-card" aria-label="Watch social video" data-rt-open="1" data-rt-video="{SOCIAL}"><span class="rt-poster"><img src="{poster}" alt=""></span></button>
        <button class="rt-buy-tile-action" data-rt-card-add="201">Add to cart</button>
      </article>
    </div><span class="rt-cart-announcement" data-rt-card-status role="status"></span>
    '''
    start = markup.index('  <button data-rt-open')
    markup = markup[:start] + cards + markup[markup.index('  <template', start):]
    bag = '<button class="rt-player-bag-button" data-rt-bag-toggle aria-expanded="false">Shopping bag</button>'
    markup = markup.replace(bag, '')
    markup = markup.replace('Shop this video</button></div></div>', 'Shop this video</button>'
        '<button class="rt-player-bag-button" data-rt-bag-toggle aria-label="Shopping bag"><span data-rt-bag-count hidden></span></button></div></div>')
    markup = markup.replace('<div data-rt-content class="rt-content"></div>', '''
      <div data-rt-content class="rt-content"></div>
      <button data-rt-neighbor="-1" class="rt-buy-neighbor rt-buy-neighbor-prev"><img alt=""></button>
      <button data-rt-neighbor="1" class="rt-buy-neighbor rt-buy-neighbor-next"><img alt=""></button>
    ''')
    page.set_content(markup)
    primary = '--color-button: 122, 49, 85' if viewport['width'] < 750 else '--color-primary-button-background: #7a3155'
    page.add_style_tag(content=f'body {{margin:0; --color-background: rgb(246, 238, 229); --color-foreground: #302129; {primary}; --style-border-radius-buttons-primary: 18px}}')
    for file in ('reeltap.css', 'reeltap-watch-buy.css'):
        page.add_style_tag(path=str(SOURCE.parent / file))
    page.evaluate("""() => {
      window.cartRequests = [];
      window.cartReads = [];
      window.holdCartRead = false;
      window.holdAdd = false;
      window.failNext = false;
      let count = 0;
      window.fetch = async (url, options) => {
        if(url==='/en/cart/add.js'){
          cartRequests.push(JSON.parse(options.body));
          if(failNext){failNext=false;return new Response('{}',{status:422});}
          if(holdAdd)await new Promise(resolve=>{window.releaseAdd=resolve;});
          count++;
          return new Response('{}');
        }
        if(url==='/en/cart.js'){
          const body = JSON.stringify({item_count:count,items:count?[{key:'reel',title:'Example item',quantity:count}]:[]});
          if(holdCartRead)await new Promise(resolve=>cartReads.push(resolve));
          return new Response(body);
        }
        throw new Error('Unexpected fixture request '+url);
      };
    }""")
    page.add_script_tag(path=str(SOURCE))
    card = page.get_by_role('button', name='Watch native video')
    card.click()
    dialog = page.locator('dialog')
    assert dialog.evaluate('(d)=>d.open')
    assert page.locator('dialog .rt-featured-dock').is_visible()
    appearance = page.locator('[data-rt-close]').evaluate('button => ({background: getComputedStyle(button).backgroundColor, radius: getComputedStyle(button).borderRadius})')
    assert appearance == {'background': 'rgb(122, 49, 85)', 'radius': '18px'}
    assert page.locator('dialog .rt-products').is_hidden()
    assert round(dialog.bounding_box()['height']) == viewport['height']
    media = page.locator('dialog video').bounding_box()
    if viewport['width'] < 750:
        assert round(media['width']) == viewport['width']
        assert round(media['height']) == viewport['height']
    else:
        assert abs(media['width'] - viewport['height'] * .675 * .5625) < 2
        assert page.locator('[data-rt-neighbor="1"]').is_visible()
    page.locator('[data-rt-bag-toggle]').click()
    assert page.locator('.rt-bag').is_visible()
    assert page.locator('dialog .rt-products').is_hidden()
    if viewport['width'] < 750:
        back = page.locator('[data-rt-shop-back]').bounding_box()
        bag = page.locator('dialog .rt-bag').bounding_box()
        assert back['height'] >= 44
        assert abs(back['y'] + back['height'] - bag['y']) < 2
        assert page.locator('dialog [data-rt-next]').is_hidden()
    page.locator('[data-rt-shop-back]').click()
    assert page.locator('.rt-bag').is_hidden()
    page.keyboard.press('Escape')
    page.locator('dialog[open]').wait_for(state='detached')
    assert card.evaluate('(e)=>e===document.activeElement')
    page.evaluate('holdAdd=true;holdCartRead=true')
    inline = page.locator('[data-rt-card-add]')
    inline.click()
    page.wait_for_function('typeof window.releaseAdd === "function"')
    assert inline.inner_text().lower() == 'adding…'
    assert inline.get_attribute('aria-busy') == 'true'
    assert inline.evaluate('(b)=>document.activeElement===b')
    inline.dispatch_event('click')
    assert page.evaluate('cartRequests.length') == 1
    page.evaluate('holdAdd=false;releaseAdd()')
    page.wait_for_function('cartReads.length === 1')
    page.wait_for_function('document.querySelector("[data-rt-card-status]").textContent.includes("Added to cart")')
    assert inline.get_attribute('data-rt-cart-state') == 'added'
    assert inline.get_attribute('aria-busy') is None
    assert page.locator('[data-rt-card-status]').bounding_box()['height'] == 1
    assert page.evaluate('!cartRequests[0].sections')
    assert page.evaluate('cartRequests.at(-1).items[0].properties._reeltap_video') == SOCIAL
    assert not dialog.evaluate('(d)=>d.open')
    page.locator('[data-rt-card-options]').click()
    assert page.locator('dialog .rt-products').is_visible()
    assert page.locator('dialog .rt-products').evaluate('panel => getComputedStyle(panel).backgroundColor') == 'rgb(246, 238, 229)'
    if viewport['width'] < 750:
        products = page.locator('dialog .rt-products').bounding_box()
        back = page.locator('[data-rt-shop-back]').bounding_box()
        assert products['height'] >= viewport['height'] * .6
        assert abs(back['y'] + back['height'] - products['y']) < 2
        assert page.locator('dialog [data-rt-prev]').is_hidden()
    page.locator('dialog select').first.select_option('102')
    page.evaluate('failNext=true')
    variant_button = page.locator('dialog [data-rt-cart] button[type="submit"]').first
    variant_button.click()
    page.wait_for_function('document.querySelector("[data-rt-player-cart-status]").textContent.includes("Could not add")')
    assert variant_button.inner_text().lower() == 'try again'
    assert variant_button.get_attribute('aria-disabled') is None
    assert page.locator('[data-rt-status]').inner_text() == ''
    variant_button.click()
    page.wait_for_function('cartRequests.length===3 && cartReads.length>=4')
    assert variant_button.get_attribute('data-rt-cart-state') == 'added'
    assert page.evaluate('cartRequests.at(-1).items[0].id') == '102'
    page.evaluate('cartReads.at(-1)()')
    page.wait_for_function('document.querySelector("[data-rt-bag-toggle]").getAttribute("aria-label")==="Shopping bag (2)"')
    page.evaluate('cartReads.slice(0,-1).forEach(resolve=>resolve())')
    assert page.locator('[data-rt-bag-toggle]').get_attribute('aria-label') == 'Shopping bag (2)'
    page.wait_for_function('!document.querySelector("[data-rt-card-add]").hasAttribute("data-rt-cart-state")')
    assert not errors, errors
    page.close()
    print(f'PASS Watch & Buy {viewport["width"]}px: reel geometry, immediate cart feedback, retry and background refresh')



def test_continuous_discovery(browser, single):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', has_touch=True)
    page.route('**/*', lambda route: route.abort())
    markup = immersive_markup(False)
    markup = markup.replace('data-rt-widget="block_1"', 'data-rt-widget="block_1" data-rt-section="test-section"')
    if single:
        markup = '\n'.join(line for line in markup.splitlines() if 'Watch social video</button>' not in line)
    else:
        markup = markup.replace('rt-dialog rt-immersive', 'rt-dialog rt-immersive rt-buy-player')
        markup = markup.replace('</dialog>', '<button data-rt-neighbor="-1" hidden><img alt=""></button></dialog>')

    def batch(number, entries):
        slides = ''.join(
            f'<template data-rt-slide data-rt-video="{key}" data-rt-label="Watch {label}"><div class="rt-media"><video muted playsinline poster="/cover.png"></video></div><div class="rt-products">{label}</div></template>'
            for key, label in entries
        )
        return f'<template data-rt-discovery="block_1" data-rt-page="{number}" data-rt-pages="2" data-rt-page-param="page_test">{slides}</template>'

    initial = batch(1, [(VIDEO, 'Duplicate start'), ('second', 'Second product')])
    remote = batch(2, [('third', 'Third product'), ('fourth', 'Fourth product')])
    page.set_content(markup.replace('</dialog>\n</div>', '</dialog>\n</div>' + initial))
    page.add_style_tag(path=str(SOURCE.parent / 'reeltap.css'))
    page.evaluate("""remote => {
      Math.random = () => 0;
      window.discoveryRequests = [];
      window.fetch = async (url) => {
        if (String(url).endsWith('cart.js')) return Response.json({item_count:0,items:[]});
        const params = new URL(url).searchParams;
        if (params.get('section_id') !== 'test-section' || params.get('page_test') !== '2') throw Error('Invalid discovery request');
        discoveryRequests.push(url);
        return new Response(remote);
      };
    }""", remote)
    page.add_script_tag(path=str(SOURCE))
    starter = page.get_by_role('button', name='Watch native video')
    starter.click()
    assert page.locator('dialog .rt-products').text_content().strip().startswith('First product')
    assert page.evaluate('discoveryRequests.length') == 0
    page.locator('dialog .rt-media').hover()
    page.mouse.wheel(0, 110)
    page.wait_for_function('document.querySelector("dialog .rt-products").textContent === "Second product"', timeout=5000)
    viewed = ['Second product']
    for count in (3, 4):
        page.locator('dialog [data-rt-next]').click()
        page.wait_for_function('(count) => document.querySelector("[data-rt-position]").textContent === String(count)', arg=count)
        viewed.append(page.locator('dialog .rt-products').text_content())
    assert page.locator('dialog [data-rt-status]').inner_text() == ''
    if not single:
        assert page.locator('[data-rt-neighbor="-1"]').get_attribute('aria-label') == 'Watch '+viewed[-2]
    assert set(viewed) == {'Second product', 'Third product', 'Fourth product'}
    assert page.evaluate('discoveryRequests.length') == 1
    page.locator('dialog [data-rt-prev]').click()
    assert page.locator('dialog .rt-products').text_content() == viewed[-2]
    page.locator('dialog [data-rt-next]').click()
    page.locator('dialog [data-rt-next]').click()
    page.wait_for_function('document.querySelector("[data-rt-position]").textContent === "5"')
    assert page.locator('dialog .rt-products').text_content() != viewed[-1]
    page.locator('dialog [data-rt-close]').click()
    assert starter.evaluate('(button) => document.activeElement === button')
    assert page.locator('[data-rt-open]').count() == (1 if single else 2)
    page.close()
    print('PASS continuous discovery: %s start, wheel, next, previous, unique library pass and restart' % ('single' if single else 'carousel'))


if __name__ == '__main__':
    with sync_playwright() as p:
        options = {'headless': True, 'args': ['--no-sandbox']}
        if os.environ.get('CHROMIUM_PATH'):
            options['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = p.chromium.launch(**options)
        try:
            run(browser, {'width': 1280, 'height': 800})
            run(browser, {'width': 390, 'height': 844})
            run(browser, {'width': 390, 'height': 844}, tracking=False)
            run(browser, {'width': 390, 'height': 844}, immersive=True)
            run(browser, {'width': 1280, 'height': 800}, immersive=True)
            test_immersive_options(browser)
            test_delayed_cart(browser)
            test_multi_widget(browser)
            test_watch_buy(browser, {'width': 1710, 'height': 896})
            test_watch_buy(browser, {'width': 390, 'height': 844})
            test_continuous_discovery(browser, single=True)
            test_continuous_discovery(browser, single=False)
        finally:
            browser.close()
