(() => {
  if (window.__reeltapInitialized) return;
  window.__reeltapInitialized = true;
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cartRevision=0,cartBusy=false,activeDialog = null, savedOverflow = "", sharedOpened=false, privacyRequested=false, activePreview=null, mutedPreference=true, captionsPreference=false;
  const stopPreview=()=>{if(activePreview){const video=activePreview;activePreview=null;video.pause();video.removeAttribute("src");video.load();video.remove();}};
  const resumePositions=new Map();
  function shuffle(items) {
    for (let i=items.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  const permission=(purpose)=>{
    try{
      const privacy=window.Shopify?.customerPrivacy;
      return purpose==="attribution"?privacy?.analyticsProcessingAllowed()===true&&privacy?.marketingAllowed()===true:privacy?.analyticsProcessingAllowed()===true;
    }catch{return false;}
  };
  const recentKey="reeltap:recent:v1";
  function preferencesAllowed(){try{return window.Shopify?.customerPrivacy?.preferencesProcessingAllowed()===true;}catch{return false;}}
  function recentHistory(){if(!preferencesAllowed())return [];try{const value=JSON.parse(sessionStorage.getItem(recentKey)||"[]");return Array.isArray(value)?value.filter(h=>typeof h==="string"&&/^(shopify|instagram|tiktok)-[a-f0-9]{32}$/.test(h)).slice(0,20):[];}catch{return [];}}
  function rememberVideo(handle){if(!preferencesAllowed()||! /^(shopify|instagram|tiktok)-[a-f0-9]{32}$/.test(handle||""))return;try{sessionStorage.setItem(recentKey,JSON.stringify([handle,...recentHistory().filter(h=>h!==handle)].slice(0,20)));document.dispatchEvent(new Event("reeltap:recent-changed"));}catch{}}
  function loadPrivacy(){
    if(privacyRequested||window.Shopify?.customerPrivacy)return;
    if(typeof window.Shopify?.loadFeatures!=="function")return;
    privacyRequested=true;
    try{window.Shopify.loadFeatures([{name:"consent-tracking-api",version:"1.0"}],error=>{if(error)privacyRequested=false;else document.dispatchEvent(new Event("reeltap:privacy-ready"));});}catch{privacyRequested=false;}
  }
  function shopifyVideoUrl(source) {
    if (!source) return "";
    try {
      const url = new URL(source, location.href);
      if (url.protocol === "https:" && (url.hostname === "cdn.shopify.com" ||
          (url.origin === location.origin && url.pathname.startsWith("/cdn/shop/videos/")))) return url.href;
    } catch { /* Ignore invalid optional previews. */ }
    return "";
  }
  function storefrontTheme(root) {
    const style=getComputedStyle(root), heading=getComputedStyle(root.querySelector("h2")||root);
    function color(keys,fallback) {
      for(const key of keys){
        const value=style.getPropertyValue(key).trim();
        if(/^#[0-9a-f]{6}$/i.test(value))return value.toLowerCase();
        const channels=value.match(/^(?:rgb\()?\s*(\d{1,3})[ ,]+(\d{1,3})[ ,]+(\d{1,3})\s*\)?$/)?.slice(1).map(Number);
        if(channels?.every(value=>value<=255))return "#"+channels.map(value=>value.toString(16).padStart(2,"0")).join("");
      }
      return fallback;
    }
    const radius=keys=>keys.map(key=>style.getPropertyValue(key).trim()).find(value=>/^\d{1,3}(?:\.\d{1,3})?(?:px|rem)$/.test(value))||"6px";
    const luminance=hex=>hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255)
      .reduce((sum,value,index)=>sum+[.2126,.7152,.0722][index]*(value<=.04045?value/12.92:((value+.055)/1.055)**2.4),0);
    function readable(ink,surface){
      const a=luminance(ink)+.05,b=luminance(surface)+.05;
      return Math.max(a,b)/Math.min(a,b)>=4.5?ink:b/.05>=4.5?"#000000":"#ffffff";
    }
    const surface=color(["--color-background"],"#ffffff");
    const action=color(["--color-primary-button-background","--color-button"],"#171717");
    return {
      surface,
      ink:readable(color(["--color-foreground"],"#171717"),surface),
      action,
      actionInk:readable(color(["--color-primary-button-text","--color-button-text"],"#ffffff"),action),
      actionRadius:radius(["--style-border-radius-buttons-primary","--buttons-radius"]),
      panelRadius:radius(["--style-border-radius-popover","--popup-corner-radius"]),
      bodyFont:style.fontFamily,
      headingFont:heading.fontFamily,
    };
  }
  const themeProperty={surface:"surface",ink:"ink",action:"action",actionInk:"action-ink",actionRadius:"action-radius",panelRadius:"panel-radius",bodyFont:"body-font",headingFont:"heading-font"};
  function applyStorefrontTheme(root) {
    const theme=storefrontTheme(root);
    for(const [key,property] of Object.entries(themeProperty))root.style.setProperty("--rt-theme-"+property,theme[key]);
    return theme;
  }
  function previewFont(family) {
    const name=family.split(",")[0].trim().replace(/^['"]|['"]$/g,"").toLowerCase();
    for(const sheet of document.styleSheets){
      try{
        for(const rule of sheet.cssRules){
          if(rule.type!==CSSRule.FONT_FACE_RULE||rule.style.getPropertyValue("font-family").replace(/^['"]|['"]$/g,"").toLowerCase()!==name)continue;
          const src=rule.style.getPropertyValue("src").match(/url\(["']?([^"')]+\.woff2?(?:\?[^"')]+)?)["']?\)/i)?.[1];
          if(!src)continue;
          const url=new URL(src,sheet.href||location.href);
          if(url.protocol==="https:")return url.href;
        }
      }catch{/* Stylesheets on another origin may hide their font rules. */}
    }
    return "";
  }
  function sendThemePreview(theme) {
    if(!window.opener||!location.hash.startsWith("#reeltap-theme="))return;
    const params=new URLSearchParams(location.hash.slice(1)),id=params.get("reeltap-theme"),origin=params.get("reeltap-origin");
    if(!id||! /^[a-f0-9-]{36}$/i.test(id)||!origin)return;
    try{
      const target=new URL(origin);
      if(target.protocol!=="https:"||target.origin!==origin)return;
      const fonts={body:previewFont(theme.bodyFont),heading:previewFont(theme.headingFont)};
      window.opener.postMessage({type:"reeltap:theme-preview",id,theme,fonts},origin);
      window.opener=null;
    }catch{/* The merchant can still inspect the theme in this tab. */}
  }
  function setup(root) {
    if (root.dataset.rtReady) return;
    const dialog = root.querySelector("dialog");
    if (!dialog) return;
    root.dataset.rtReady = "true";
    sendThemePreview(applyStorefrontTheme(root));
    let slides = [...root.querySelectorAll("template[data-rt-slide]")];
    const originalSlides=[...slides],originalCards=[...root.querySelectorAll("[data-rt-open]")];
    const recent=root.dataset.rtLayout==="recent";
    const track=root.querySelector(".rt-track"),cardObservers=[];
    let currentPage=location.href,pageLoading=false,pageRequest=null;
    const libraryTemplate=root.nextElementSibling;
    const library=libraryTemplate?.matches("template[data-rt-discovery]")&&libraryTemplate.dataset.rtDiscovery===root.dataset.rtWidget&&root.dataset.rtSection?libraryTemplate:null;
    let discovery=null;
    const pageLink=direction=>root.dataset.rtLayout==="feed"&&root.dataset.rtSection?root.querySelector("[data-rt-page-"+direction+"]"):null;
    const content = dialog.querySelector("[data-rt-content]");
    const immersive=dialog.classList.contains("rt-immersive"),mobileQuery=window.matchMedia("(max-width: 749px)");
    const watchBuy=dialog.classList.contains("rt-buy-player");
    const neighbors=[...dialog.querySelectorAll("[data-rt-neighbor]")];
    const playButtons=[...dialog.querySelectorAll("[data-rt-play-toggle]")];
    const soundButton=dialog.querySelector("[data-rt-sound-toggle]");
    const cardStatus=root.querySelector("[data-rt-card-status]");
    const playerCartStatus=dialog.querySelector("[data-rt-player-cart-status]");
    const dock=dialog.querySelector("[data-rt-dock]"),dockInfo=dialog.querySelector("[data-rt-dock-info]"),shopToggle=dialog.querySelector("[data-rt-shop-toggle]"),shopBack=dialog.querySelector("[data-rt-shop-back]"),quickAdd=dialog.querySelector("[data-rt-quick-add]"),bagToggle=dialog.querySelector("[data-rt-bag-toggle]");
    let shopping=false,quickForm=null,resizeCues=()=>{},viewRevision=0;
    const status = dialog.querySelector("[data-rt-status]");
    const prev = dialog.querySelector("[data-rt-prev]");
    const next = dialog.querySelector("[data-rt-next]");
    const minimize=dialog.querySelector("[data-rt-minimize]"),restore=dialog.querySelector("[data-rt-restore]");
    let preloaded=null,mini=false;
    const releasePrefetch=()=>{if(preloaded){preloaded.removeAttribute("src");preloaded.load();preloaded=null;}};
    function prefetch(i){releasePrefetch();if(root.dataset.rtPrefetch!=="true"||reduced()||document.hidden||navigator.connection?.saveData||["slow-2g","2g"].includes(navigator.connection?.effectiveType)||!slides[i+1])return;const video=slides[i+1].content.querySelector("video"),sources=[video?.getAttribute("src"),...Array.from(video?.querySelectorAll("source")||[]).filter(s=>s.type==="video/mp4").map(s=>s.getAttribute("src"))];const src=sources.map(shopifyVideoUrl).find(Boolean);if(!src)return;preloaded=document.createElement("video");preloaded.preload="metadata";preloaded.muted=true;preloaded.src=src;preloaded.load();}
    function setMini(value){mini=value;dialog.classList.toggle("rt-minimized",value);if(minimize)minimize.hidden=value||!content.querySelector("video");if(restore)restore.hidden=!value;syncShopping();}
    function toggleMini(value){if(!dialog.open||!content.querySelector("video")||value===mini)return;const playing=content.querySelector("video"),wasPlaying=!playing.paused;dialog.close();setMini(value);if(value){dialog.show();document.documentElement.style.overflow=savedOverflow;restore?.focus();}else{savedOverflow=document.documentElement.style.overflow;dialog.showModal();document.documentElement.style.overflow="hidden";minimize?.focus();}if(wasPlaying&&!document.hidden&&!reduced())playing.play().catch(()=>{});}
    const progress=dialog.querySelector("[data-rt-progress]"),bag=dialog.querySelector(".rt-bag"),bagBody=dialog.querySelector("[data-rt-bag]");
    const cartRoot=()=>window.Shopify?.routes?.root||"/";
    const cartRequest=async()=>{const r=await fetch(cartRoot()+"cart.js",{headers:{Accept:"application/json"}});if(!r.ok)throw new Error("Cart unavailable");return r.json();};
    const cartMode=root.dataset.rtCartAdapter||"dawn";
    const sectionFields=()=>{
      if(cartMode!=="dawn")return {};
      const sections=[];
      if(document.querySelector("cart-drawer #CartDrawer .drawer__inner"))sections.push("cart-drawer");
      if(document.getElementById("cart-icon-bubble"))sections.push("cart-icon-bubble");
      return sections.length?{sections,sections_url:location.pathname}:{};
    };
    function renderThemeCart(sections,cart){
      if(cartMode==="dawn")try{
        if(typeof sections?.["cart-icon-bubble"]==="string"){
          const doc=new DOMParser().parseFromString(sections["cart-icon-bubble"],"text/html"),fresh=doc.querySelector("#cart-icon-bubble"),current=document.querySelector("#cart-icon-bubble");
          if(fresh&&current)current.replaceChildren(...fresh.childNodes);
        }
        if(typeof sections?.["cart-drawer"]==="string"){
          const doc=new DOMParser().parseFromString(sections["cart-drawer"],"text/html"),fresh=doc.querySelector("cart-drawer #CartDrawer .drawer__inner"),current=document.querySelector("cart-drawer #CartDrawer .drawer__inner");
          // Dawn-style drawer: preserve the custom element and never open it.
          if(fresh&&current&&!current.closest("cart-drawer")?.classList.contains("active")){
            fresh.querySelectorAll("script").forEach(node=>node.remove());current.replaceChildren(...fresh.childNodes);
            current.closest("cart-drawer").classList.toggle("is-empty",Number.isInteger(cart?.item_count)?cart.item_count===0:fresh.closest("cart-drawer").classList.contains("is-empty"));
          }
        }
      }catch{/* Theme-specific rendering is best effort. */}
    }
    function publishCartUpdate(sections,cart){
      document.dispatchEvent(new CustomEvent("reeltap:cart-updated",{detail:{cart,sections:sections||{}}}));
      if(cartMode==="events")document.dispatchEvent(new CustomEvent("cart:refresh",{bubbles:true,detail:{cart,source:"reeltap"}}));
    }
    function refreshThemeCart(sections,cart){
      renderThemeCart(sections,cart);
      publishCartUpdate(sections,cart);
    }
    let bagEpoch=0;
    const syncCartEvent=event=>{const cart=event.detail?.cart;if(!cart||!Number.isSafeInteger(cart.item_count))return;bagEpoch++;updateBagCount(cart);if(dialog.open&&bag?.open)renderBag(cart);};
    document.addEventListener("reeltap:cart-updated",syncCartEvent);
    root.addEventListener("reeltap:dispose",()=>document.removeEventListener("reeltap:cart-updated",syncCartEvent),{once:true});

    function syncShopping(){
      if(!immersive)return;
      const compact=watchBuy||mobileQuery.matches;
      const open=!compact||shopping;
      dialog.classList.toggle("rt-shopping",open);
      const products=content.querySelector(".rt-products");
      const hideProducts=!open||mini||(watchBuy&&Boolean(bag?.open));
      if(products){products.hidden=hideProducts;products.inert=hideProducts;}
      if(dock)dock.hidden=open||mini;
      if(shopBack)shopBack.hidden=!compact||!shopping||mini;
      if(shopToggle)shopToggle.setAttribute("aria-expanded",String(open));
      if(bag)bag.hidden=mini||(compact&&!shopping)||(watchBuy&&!bag.open);
      if(bagToggle)bagToggle.setAttribute("aria-expanded",String(Boolean(bag?.open)&&open));
      resizeCues();
    }
    function setShopping(open,focus=false){
      if(!immersive)return;
      shopping=open;
      if(!open&&bag)bag.open=false;
      syncShopping();
      if(focus&&(watchBuy||mobileQuery.matches)){if(open)shopBack?.focus();else (quickAdd&&!quickAdd.hidden?quickAdd:shopToggle)?.focus();}
    }
    function updateBagCount(cart){
      if(!bagToggle||!cart||!Number.isSafeInteger(cart.item_count))return;
      const label=t("bag","Shopping bag")+" ("+cart.item_count+")";
      const count=bagToggle.querySelector("[data-rt-bag-count]");
      if(count){
        count.textContent=cart.item_count;
        count.hidden=cart.item_count===0;
        bagToggle.setAttribute("aria-label",label);
      }else bagToggle.textContent=label;
    }
    function prepareDock(){
      if(!immersive)return;
      quickForm=null;
      if(quickAdd)resetAddButton(quickAdd);
      const products=[...content.querySelectorAll("[data-rt-product]")],first=products.find(p=>p.dataset.rtAvailable==="true")||products[0];
      if(dockInfo){
        dockInfo.replaceChildren();
        if(first){
          const image=first.querySelector("img"),text=document.createElement("span");
          if(image){const thumb=document.createElement("img");thumb.src=image.currentSrc||image.src;thumb.alt="";dockInfo.append(thumb);}
          const name=document.createElement("strong");name.textContent=first.dataset.rtTitle||first.querySelector("a")?.textContent?.trim()||t("shop_product","Product");
          const productLink=first.querySelector("[data-rt-product-link]");
          if(watchBuy&&productLink){
            const link=document.createElement("a");
            link.href=productLink.href;
            link.dataset.rtProductLink="";
            link.dataset.rtProduct=first.dataset.rtProduct;
            link.append(name);
            text.append(link);
          }else text.append(name);
          if(!watchBuy&&first.dataset.rtPrice){const price=document.createElement("small");price.textContent=first.dataset.rtPrice+(first.dataset.rtPriceVaries==="true"?" "+t("and_up","and up"):"");text.append(price);}
          dockInfo.append(text);
        }else{dockInfo.textContent=t("no_products","No products tagged for this video.");}
      }
      if(shopToggle)shopToggle.textContent=watchBuy&&products.length===1?t("choose_reel_options","Choose options"):products.length?t("shop_video","Shop this video")+" ("+products.length+")":t("details","Details");
      const form=first?.querySelector("[data-rt-cart]"),select=form?.querySelector("select"),submit=form?.querySelector('button[type="submit"]');
      if(products.length===1&&first?.dataset.rtDefault==="true"&&form&&select?.value&&!select.selectedOptions[0]?.disabled&&submit&&!submit.disabled)quickForm=form;
      if(quickAdd)quickAdd.hidden=!quickForm;
      if(shopToggle)shopToggle.hidden=watchBuy?(Boolean(quickForm)||!first):false;
      if(quickForm&&shopToggle&&!watchBuy)shopToggle.textContent=t("details","Details");
      setShopping(false);
    }
    function enhanceVariants(){
      for(const form of content.querySelectorAll("[data-rt-cart][data-rt-options]")){
        const select=form.querySelector("select"),label=select?.closest("label"),options=Array.from(select?.options||[]);
        if(!select||!label||label.hidden||options.length<2||options.length>10)continue;
        const group=document.createElement("div");group.className="rt-variant-picker";group.setAttribute("role","group");group.setAttribute("aria-label",t("option","Option"));
        const heading=document.createElement("span");heading.className="rt-variant-heading";heading.textContent=t("option","Option");group.append(heading);
        const choices=document.createElement("div");choices.className="rt-variant-choices";group.append(choices);
        const buttons=options.map(option=>{
          const button=document.createElement("button");button.type="button";button.textContent=option.dataset.rtVariantTitle||option.textContent;button.disabled=option.disabled;
          if(option.disabled)button.setAttribute("aria-label",button.textContent+" — "+t("sold_out","Sold out"));
          button.addEventListener("click",()=>{select.value=option.value;select.dispatchEvent(new Event("change",{bubbles:true}));});
          choices.append(button);return button;
        });
        const update=()=>{buttons.forEach((button,i)=>button.setAttribute("aria-pressed",String(options[i].value===select.value)));const price=form.closest("[data-rt-product]")?.querySelector("[data-rt-product-price]"),chosen=select.selectedOptions[0];if(price&&chosen?.dataset.rtVariantPrice)price.textContent=chosen.dataset.rtVariantPrice;};
        select.addEventListener("change",update);label.after(group);label.hidden=true;update();
      }
    }
    const onPlayerResize=()=>{if(dialog.open){const focused=document.activeElement;if(mobileQuery.matches&&!shopping&&(focused?.closest(".rt-products,.rt-bag")))shopping=true;syncShopping();if(!mobileQuery.matches&&focused===shopBack)dialog.querySelector("[data-rt-close]")?.focus();}};
    mobileQuery.addEventListener?.("change",onPlayerResize);
    root.addEventListener("reeltap:dispose",()=>mobileQuery.removeEventListener?.("change",onPlayerResize),{once:true});
    function renderBag(cart){
      updateBagCount(cart);if(!bagBody)return;bagEpoch++;bagBody.replaceChildren();
      for(const item of (cart.items||[]).slice(0,100)){
        const row=document.createElement("div");row.className="rt-bag-row";
        const name=document.createElement("span");name.textContent=(item.product_title||item.title||"Product")+" × "+item.quantity;
        const actions=document.createElement("div");actions.className="rt-bag-actions";
        const make=(text,label,quantity)=>{const button=document.createElement("button");button.type="button";button.textContent=text;button.setAttribute("aria-label",label+" "+name.textContent);button.addEventListener("click",()=>changeLine(item.key,quantity,button));return button;};
        actions.append(make("−",t("decrease","Decrease quantity of"),Math.max(0,item.quantity-1)),make("+",t("increase","Increase quantity of"),item.quantity+1),make(t("remove","Remove"),t("remove","Remove"),0));
        row.append(name,actions);bagBody.append(row);
      }
      if(!cart.items?.length)bagBody.textContent=t("empty_bag","Your bag is empty.");
    }
    async function changeLine(key,quantity,button){
      if(cartBusy||typeof key!=="string"||!Number.isInteger(quantity)||quantity<0||quantity>999)return;
      cartRevision++;bagEpoch++;cartBusy=true;adding=true;button.disabled=true;const revision=viewRevision;
      try{
        const r=await fetch(cartRoot()+"cart/change.js",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({id:key,quantity,...sectionFields()})});
        if(!r.ok)throw new Error("Cart update failed");
        const cart=await r.json();refreshThemeCart(cart.sections,cart);if(revision===viewRevision&&dialog.open)status.textContent=t("cart_updated","Cart updated.");
        if(revision===viewRevision&&dialog.open&&bag?.open)bag.querySelector("summary")?.focus();
      }catch{if(revision===viewRevision&&dialog.open)status.textContent=t("cart_error","Could not update cart.");}
      finally{cartRevision++;cartBusy=false;adding=false;button.disabled=false;}
    }
    bag?.addEventListener("toggle",()=>{
      if(bagToggle)bagToggle.setAttribute("aria-expanded",String(bag.open));
      if(watchBuy)syncShopping();
      if(!bag.open)return;
      const epoch=++bagEpoch,version=cartRevision;
      cartRequest().then(cart=>{if(epoch===bagEpoch&&version===cartRevision&&!cartBusy&&bag.open)renderBag(cart);}).catch(()=>{if(epoch===bagEpoch&&version===cartRevision&&!cartBusy&&bag.open&&bagBody)bagBody.textContent=t("cart_unavailable","Cart unavailable. Open your cart to continue.");});
    });
    let index = 0, trigger = null, touch = null, flushWatch = () => {}, disposeProvider=()=>{};
    const tracking=root.dataset.rtTracking==="true";let widget=root.dataset.rtWidget;
    let strings={};try{strings=JSON.parse(root.dataset.rtStrings||"{}");}catch{}
    const t=(key,fallback)=>typeof strings[key]==="string"?strings[key]:fallback;
    const baseWidget=widget;
    const experimentKey="reeltap:experiment:v2:"+baseWidget;
    let experiment=null,exposed=false,converted=false;
    function assignExperiment(){
      if(experiment||root.dataset.rtExperiment!=="true"||!tracking||!permission("attribution")||!baseWidget||!window.crypto?.randomUUID)return;
      try{
        let value;try{value=JSON.parse(sessionStorage.getItem(experimentKey)||"null");}catch{value=null;}
        if(!value||!["a","b"].includes(value.variant)||typeof value.id!=="string"||! /^[a-f0-9-]{36}$/.test(value.id)){
          value={variant:crypto.getRandomValues(new Uint8Array(1))[0]<128?"a":"b",id:crypto.randomUUID()};
          sessionStorage.setItem(experimentKey,JSON.stringify(value));
        }
        experiment=value;widget=baseWidget.slice(0,117)+"-"+value.variant;
        root.querySelectorAll("[data-rt-card-cta]").forEach(el=>{el.textContent=value.variant==="a"?t("shop_now","Shop now"):t("watch_shop","Watch & Shop");});
      }catch{/* Skip measurement without storage. */}
    }
    function emitExperiment(kind,video=slides[index]?.dataset.rtVideo){
      if(!experiment||!tracking||!permission("attribution")||!video)return;
      if((kind==="experiment_exposure"&&exposed)||(kind==="experiment_cart"&&converted))return;
      if(kind==="experiment_exposure")exposed=true;else converted=true;
      try{Promise.resolve(window.Shopify?.analytics?.publish("reeltap:interaction",{kind,video,widget,amount:1,experimentId:"exp:"+experiment.id})).catch(()=>{});}catch{}
    }
    assignExperiment();
    const consentExperiment=()=>{if(!permission("attribution"))try{sessionStorage.removeItem("reeltap:assist:v1");}catch{}if(permission("attribution")){assignExperiment();return;}if(experiment){experiment=null;widget=baseWidget;exposed=false;converted=false;try{sessionStorage.removeItem(experimentKey);}catch{}root.querySelectorAll("[data-rt-card-cta]").forEach(el=>{el.textContent=t("shop_now","Shop now");});}};
    document.addEventListener("visitorConsentCollected",consentExperiment);document.addEventListener("reeltap:privacy-ready",consentExperiment);
    root.addEventListener("reeltap:dispose",()=>{document.removeEventListener("visitorConsentCollected",consentExperiment);document.removeEventListener("reeltap:privacy-ready",consentExperiment);},{once:true});

    if(tracking||recent||root.querySelector("[data-rt-social-cover]")||root.dataset.rtLayout==="hero")loadPrivacy();
    // Load the preferences API for history only; do not store anything without permission.
    if(!window.Shopify?.customerPrivacy)loadPrivacy();
    const showSocialCovers=()=>{if(!permission("attribution"))return;root.querySelectorAll("[data-rt-social-cover]").forEach(el=>{if(el.firstChild)return;const src=el.dataset.rtSocialCover;if(!src)return;const img=document.createElement("img");img.src=src;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";el.append(img);});};
    showSocialCovers();
    const updateCovers=()=>{if(permission("attribution"))showSocialCovers();else root.querySelectorAll("[data-rt-social-cover]").forEach(el=>el.replaceChildren());};
    document.addEventListener("visitorConsentCollected",updateCovers);document.addEventListener("reeltap:privacy-ready",updateCovers);root.addEventListener("reeltap:dispose",()=>{document.removeEventListener("visitorConsentCollected",updateCovers);document.removeEventListener("reeltap:privacy-ready",updateCovers);},{once:true});
    const emit = (kind,video=slides[index]?.dataset.rtVideo,amount=1) => {
      try { if(tracking&&permission("analytics")&&widget&&video)Promise.resolve(window.Shopify?.analytics?.publish("reeltap:interaction",{kind,video,widget,amount})).catch(()=>{}); } catch { /* non-blocking */ }
    };
    if("IntersectionObserver" in window){
      const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){emit("impression",entry.target.dataset.rtVideo);emitExperiment("experiment_exposure",entry.target.dataset.rtVideo);observer.unobserve(entry.target);}}},{threshold:.5});
      cardObservers.push(observer);root.querySelectorAll("[data-rt-open]").forEach(card=>observer.observe(card));
      root.addEventListener("reeltap:dispose",()=>observer.disconnect(),{once:true});
    }
    const previewToggle=root.querySelector("[data-rt-preview-toggle]");
    const motionQuery=window.matchMedia("(prefers-reduced-motion: reduce)");
    let previewsPaused=false,previewObserver=null,previewTimer=null;
    const visibleCards=new Set();
    const canPreview=()=>root.dataset.rtPreviews==="true"&&!previewsPaused&&!reduced()&&!document.hidden&&!activeDialog&&!navigator.connection?.saveData;
    function pausePreview(){if(previewTimer)clearTimeout(previewTimer);previewTimer=null;if(activePreview&&root.contains(activePreview))stopPreview();}
    function choosePreview(){
      if(!canPreview()||activePreview)return;
      const card=[...visibleCards].find(c=>c.isConnected&&c.querySelector("[data-rt-preview]"));
      const source=shopifyVideoUrl(card?.querySelector("[data-rt-preview]")?.dataset.rtPreview);
      if(!source)return;
      const v=document.createElement("video");v.src=source;v.muted=true;v.playsInline=true;v.loop=root.dataset.rtHeroMotion==="true";v.preload="none";v.setAttribute("aria-hidden","true");
      card.querySelector(".rt-poster")?.append(v);activePreview=v;
      // A preview never loops indefinitely. Explicit pause is also available.
      if(!v.loop)previewTimer=setTimeout(pausePreview,4500);
      v.addEventListener("ended",pausePreview,{once:true});
      v.play().catch(()=>{if(activePreview===v)pausePreview();});
    }
    function previewLabel(){
      if(!previewToggle)return;
      previewToggle.hidden=root.dataset.rtPreviews!=="true"||reduced()||!!navigator.connection?.saveData;
      previewToggle.textContent=previewsPaused?t("resume_previews","Resume previews"):t("pause_previews","Pause previews");
      previewToggle.setAttribute("aria-pressed",String(previewsPaused));
    }
    if(root.dataset.rtPreviews==="true"&&"IntersectionObserver" in window){
      previewObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting)visibleCards.add(entry.target);else{visibleCards.delete(entry.target);if(activePreview&&entry.target.contains(activePreview))pausePreview();}}choosePreview();},{threshold:.7});
      cardObservers.push(previewObserver);root.querySelectorAll("[data-rt-open]").forEach(c=>previewObserver.observe(c));
    }
    const onMotion=()=>{pausePreview();previewLabel();if(reduced()&&dialog.open)content.querySelector("video")?.pause();};
    motionQuery.addEventListener?.("change",onMotion);
    previewToggle?.addEventListener("click",()=>{previewsPaused=!previewsPaused;pausePreview();previewLabel();if(!previewsPaused)choosePreview();});
    previewLabel();
    root.addEventListener("reeltap:pause-prefetch",pausePreview);
    root.addEventListener("reeltap:dispose",()=>{pausePreview();previewObserver?.disconnect();motionQuery.removeEventListener?.("change",onMotion);visibleCards.clear();},{once:true});

    function updateNeighbors() {
      for (const button of neighbors) {
        const adjacent=index+Number(button.dataset.rtNeighbor);
        const neighborIndex=discovery?adjacent:(adjacent+slides.length)%slides.length;
        const slide=slides[neighborIndex];
        const card=discovery?originalCards.find(item=>item.dataset.rtVideo===slide?.dataset.rtVideo):originalCards[neighborIndex];
        const image=card?.querySelector(".rt-poster img");
        const poster=image?.currentSrc||image?.getAttribute("src")||slide?.content.querySelector("video")?.getAttribute("poster");
        button.hidden=slides.length<2||!poster;
        if(button.hidden)continue;
        button.querySelector("img").src=poster;
        button.setAttribute("aria-label",card?.getAttribute("aria-label")||slide?.dataset.rtLabel||(adjacent<index?prev:next).getAttribute("aria-label")||t("play","Play video"));
      }
    }
    function connectPlayback(video) {
      if (!watchBuy) return;
      const update = () => {
        for (const button of playButtons) {
          const center=button.classList.contains("rt-buy-center-play");
          if(center&&video&&!video.paused&&document.activeElement===button){
            playButtons.find(control=>control!==button)?.focus();
          }
          button.hidden=!video||(center&&!video.paused);
          button.dataset.playing=String(Boolean(video&&!video.paused));
          button.setAttribute("aria-label",video&&!video.paused?t("pause","Pause video"):t("play","Play video"));
        }
        if(soundButton){
          soundButton.hidden=!video;
          soundButton.dataset.muted=String(Boolean(video?.muted));
          soundButton.setAttribute("aria-label",video?.muted?t("unmute","Unmute sound"):t("mute","Mute sound"));
        }
      };
      if(video){
        for(const event of ["play","pause","ended","volumechange"])video.addEventListener(event,update);
      }
      update();
    }
    if(watchBuy&&track){
      const scrollers=[...root.querySelectorAll("[data-rt-scroll]")];
      let mobileCentered=false;
      const updateScrollButtons=()=>{
        const width=document.documentElement.clientWidth+"px";
        if(root.style.getPropertyValue("--rt-buy-viewport")!==width)root.style.setProperty("--rt-buy-viewport",width);
        const bounds=track.getBoundingClientRect(),rtl=root.dir==="rtl";
        const first=originalCards[0]?.getBoundingClientRect(),last=originalCards.at(-1)?.getBoundingClientRect();
        if(!first||!last)return;
        if(!mobileCentered&&mobileQuery.matches&&Math.round(first.width)===225){
          const second=originalCards[1]?.getBoundingClientRect();
          if(second)track.scrollBy({left:second.left+second.width/2-bounds.left-bounds.width/2,behavior:"instant"});
          mobileCentered=true;
        }
        for(const button of scrollers){
          button.hidden=Number(button.dataset.rtScroll)<0
            ? (rtl?first.right<=bounds.right+7:first.left>=bounds.left-7)
            : (rtl?last.left>=bounds.left-7:last.right<=bounds.right+7);
        }
      };
      track.addEventListener("scroll",updateScrollButtons,{passive:true});
      window.addEventListener("resize",updateScrollButtons,{passive:true});
      const observer="ResizeObserver" in window?new ResizeObserver(updateScrollButtons):null;
      observer?.observe(track);
      updateScrollButtons();
      root.addEventListener("reeltap:dispose",()=>{track.removeEventListener("scroll",updateScrollButtons);window.removeEventListener("resize",updateScrollButtons);observer?.disconnect();},{once:true});
    }
    let cueObserver=null;
    const clear = () => {viewRevision++;quickForm=null;cueObserver?.disconnect();cueObserver=null;resizeCues=()=>{};releasePrefetch();const current=content.querySelector("video"),key=slides[index]?.dataset.rtVideo;if(current&&key){resumePositions.set(key,current.ended?0:current.currentTime);if(resumePositions.size>100)resumePositions.delete(resumePositions.keys().next().value);}if(progress)progress.value=0;disposeProvider();disposeProvider=()=>{};flushWatch(); flushWatch=()=>{}; content.querySelectorAll("video").forEach(v => v.pause()); content.replaceChildren(); };
    function updateNavigation() {
      const wraps=!discovery&&watchBuy&&slides.length>1;
      prev.disabled=pageLoading||(!wraps&&index===0&&(Boolean(discovery)||!pageLink("prev")));
      next.disabled=pageLoading||(!wraps&&!discovery&&index===slides.length-1&&!pageLink("next"));
    }
    function show(i) {
      if (i < 0 || i >= slides.length) return;
      pausePreview();stopPreview();clear(); index = i; status.textContent = "";
      if(playerCartStatus)playerCartStatus.textContent="";
      rememberVideo(slides[i]?.dataset.rtVideo); emit("open");emitExperiment("experiment_exposure");
      content.append(slides[i].content.cloneNode(true));viewRevision++;enhanceVariants();prepareDock();
      dialog.querySelector("[data-rt-position]").textContent = discovery?String(discovery.offset+i+1):(i+1)+" / "+slides.length;
      updateNavigation();
      const video = content.querySelector("video");
      updateNeighbors();
      connectPlayback(video);
      if(minimize)minimize.hidden=!video||mini;
      if(video)video.addEventListener("loadedmetadata",()=>prefetch(i),{once:true});
      else prefetch(i);
      const media=content.querySelector(".rt-media");
      if(video){
        const videoId=slides[i].dataset.rtVideo;
        let timing=[],captions=[];
        try{timing=JSON.parse(media.dataset.rtTiming||"[]")||[];captions=JSON.parse(media.dataset.rtCaptions||"[]")||[];}catch{}
        if(captions.length&&typeof VTTCue!=="undefined"){
          try{const track=video.addTextTrack("captions","Captions");track.mode=captionsPreference?"showing":"hidden";for(const cue of captions)track.addCue(new VTTCue(cue.start,cue.end,cue.text));const toggle=document.createElement("button");toggle.type="button";toggle.className="rt-cc";toggle.textContent="CC";toggle.setAttribute("aria-label",t("captions","Toggle captions"));toggle.setAttribute("aria-pressed",String(captionsPreference));toggle.addEventListener("click",()=>{track.mode=track.mode==="showing"?"hidden":"showing";captionsPreference=track.mode==="showing";toggle.setAttribute("aria-pressed",String(captionsPreference));});media.append(toggle);}catch{}
        }
        const markers=timing.map(cue=>{const product=[...content.querySelectorAll("[data-rt-product]")].find(p=>p.dataset.rtProduct===cue.product);if(!product)return null;const button=document.createElement("button");button.type="button";button.className="rt-hotspot";button.textContent="+";button.hidden=true;button.setAttribute("aria-label",t("shop_product","Shop")+" "+(product.querySelector("a")?.textContent||"product").trim());button.style.left=cue.x+"%";button.style.top=cue.y+"%";button.addEventListener("click",()=>{setShopping(true);product.querySelector("a")?.focus();product.scrollIntoView({block:"nearest"});emit("product_click",videoId);});media.append(button);return {cue,button,product};}).filter(Boolean);
        const updateCues=()=>{const bounds=video.getBoundingClientRect(),outer=media.getBoundingClientRect(),ratio=video.videoWidth&&video.videoHeight?(watchBuy?Math.max:Math.min)(bounds.width/video.videoWidth,bounds.height/video.videoHeight):0;for(const m of markers){if(ratio){const width=video.videoWidth*ratio,height=video.videoHeight*ratio;m.button.style.left=(bounds.left-outer.left+(bounds.width-width)/2+width*m.cue.x/100)+"px";m.button.style.top=(bounds.top-outer.top+(bounds.height-height)/2+height*m.cue.y/100)+"px";}const visible=video.currentTime>=m.cue.start&&video.currentTime<m.cue.end;m.button.hidden=!visible&&document.activeElement!==m.button;}for(const product of content.querySelectorAll("[data-rt-product]"))product.classList.toggle("rt-highlight",markers.some(m=>m.product===product&&!m.button.hidden));};
        video.addEventListener("timeupdate",updateCues);video.addEventListener("loadedmetadata",updateCues);resizeCues=updateCues;if("ResizeObserver" in window){cueObserver=new ResizeObserver(updateCues);cueObserver.observe(media);}updateCues();
        let last=video.currentTime, seconds=0, started=false,completed=false;
        video.addEventListener("loadedmetadata",()=>{const pos=resumePositions.get(videoId)||0;if(pos>0&&pos<video.duration-1)video.currentTime=pos;},{once:true});
        video.addEventListener("volumechange",()=>{mutedPreference=video.muted;});
        video.addEventListener("timeupdate",()=>{if(progress&&Number.isFinite(video.duration)&&video.duration>0)progress.value=100*video.currentTime/video.duration;});
        video.addEventListener("error",()=>{status.textContent=t("playback_error","Video unavailable. Try another video.");});
        video.addEventListener("play",()=>{if(!started){emit("play",videoId);started=true;}last=video.currentTime;});
        video.addEventListener("seeking",()=>{last=video.currentTime;});
        video.addEventListener("timeupdate",()=>{const diff=video.currentTime-last;if(!video.paused&&diff>0&&diff<2)seconds+=diff;last=video.currentTime;if(!completed&&video.duration>0&&video.currentTime>=video.duration*.95){emit("complete",videoId);completed=true;}if(seconds>=30){emit("watch",videoId,Math.floor(seconds));seconds=0;}});
        flushWatch=()=>{if(seconds>=1)emit("watch",videoId,Math.min(300,Math.floor(seconds)));seconds=0;};
        video.addEventListener("ended",()=>{
          if(reduced()||document.hidden||index!==i||!dialog.open||!video.isConnected)return;
          const autoNext=!mini&&!adding&&!shopping&&!bag?.open&&(root.dataset.rtLayout==="feed"||root.dataset.rtNext==="true")&&(discovery||watchBuy&&slides.length>1||i<slides.length-1||pageLink("next"));
          if(autoNext){navigate(i+1);return;}
          if(!shopping&&!adding&&!bag?.open&&root.dataset.rtAutoplay!=="false"){video.currentTime=0;video.play().catch(()=>{});}
        });
        if(!reduced()&&!document.hidden&&root.dataset.rtAutoplay!=="false"){video.muted=mutedPreference;video.playsInline=true;video.play().catch(()=>{if(!video.isConnected||!dialog.open||document.hidden)return;video.muted=true;video.play().catch(()=>{});});}
      }
    }
    function beginDiscovery(start) {
      const total=Number(library?.dataset.rtPages);
      const first=Number(library?.dataset.rtPage);
      const param=library?.dataset.rtPageParam;
      if(!Number.isInteger(total)||total<1||total>3125||!Number.isInteger(first)||first<1||first>total||!/^page(?:_[a-z0-9]+)?$/i.test(param||""))return;
      const pages=Array.from({length:total},(_,index)=>index+1);
      discovery={origin:slides,pages,pending:shuffle([...pages]),first,param,queue:[],seen:new Set([start.dataset.rtVideo]),offset:0};
      slides=[start];
    }
    async function discoveryBatch(state,page,signal) {
      if(page===state.first)return library;
      const url=new URL(location.href);
      url.searchParams.delete("reeltap");
      url.searchParams.set(state.param,String(page));
      url.searchParams.set("section_id",root.dataset.rtSection);
      const response=await fetch(url,{headers:{Accept:"text/html"},credentials:"same-origin",signal});
      if(!response.ok)throw new Error("Discovery page unavailable");
      const html=await response.text();
      if(html.length>2000000)throw new Error("Discovery page too large");
      const doc=new DOMParser().parseFromString(html,"text/html");
      const batch=[...doc.querySelectorAll("template[data-rt-discovery]")].find(node=>node.dataset.rtDiscovery===baseWidget&&Number(node.dataset.rtPage)===page);
      if(!batch)throw new Error("Discovery page missing");
      return batch;
    }
    async function nextDiscoverySlide(state,signal) {
      for(let attempt=0;!state.queue.length&&attempt<3;attempt++){
        if(!state.pending.length){
          if(state.seen.size<2)return null;
          state.seen=new Set([slides[index].dataset.rtVideo]);
          state.pending=shuffle([...state.pages]);
        }
        const page=state.pending.at(-1);
        const batch=await discoveryBatch(state,page,signal);
        if(signal.aborted||discovery!==state)return null;
        state.pending.pop();
        for(const slide of shuffle([...batch.content.querySelectorAll("template[data-rt-slide]")]).slice(0,8)){
          const key=slide.dataset.rtVideo;
          if(!key||state.seen.has(key))continue;
          state.seen.add(key);
          const copy=document.importNode(slide,true);
          copy.dataset.rtDiscoveryPage=String(page);
          state.queue.push(copy);
        }
      }
      return state.queue.shift();
    }
    async function advanceDiscovery() {
      const state=discovery,controller=new AbortController();
      pageRequest=controller;pageLoading=true;updateNavigation();
      const focused=content.contains(document.activeElement)||dock?.contains(document.activeElement);
      dialog.setAttribute("aria-busy","true");
      status.textContent=t("loading_page","Loading more videos…");
      const timeout=setTimeout(()=>controller.abort(),10000);
      try{
        const slide=await nextDiscoverySlide(state,controller.signal);
        if(discovery!==state||!dialog.open)return;
        if(!slide)throw new Error("No videos found");
        if(slides.length===24){slides.shift();index--;state.offset++;}
        slides.push(slide);
        show(slides.length-1);
        if(focused)dialog.querySelector("[data-rt-close]")?.focus();
      }catch{
        if(discovery===state&&dialog.open)status.textContent=t("discovery_error","Could not load another video. Try Next video again.");
      }finally{
        clearTimeout(timeout);
        if(pageRequest===controller){pageRequest=null;pageLoading=false;dialog.removeAttribute("aria-busy");updateNavigation();}
      }
    }
    async function navigate(i){
      if(pageLoading||mini||(adding&&!watchBuy))return;
      if(!discovery&&watchBuy&&slides.length)i=(i+slides.length)%slides.length;
      if(i>=0&&i<slides.length){const focused=content.contains(document.activeElement)||dock?.contains(document.activeElement);show(i);if(focused)dialog.querySelector("[data-rt-close]")?.focus();return;}
      if(discovery){if(i>=slides.length&&dialog.open)await advanceDiscovery();return;}
      const direction=i<0?"prev":"next",link=pageLink(direction);
      if(!link||!track||!dialog.open)return;
      const url=new URL(link.href,location.href);
      if(url.origin!==location.origin||url.pathname!==location.pathname)return;
      url.searchParams.delete("reeltap");
      const sectionUrl=new URL(url.href);sectionUrl.searchParams.set("section_id",root.dataset.rtSection);
      pageLoading=true;prev.disabled=true;next.disabled=true;dialog.setAttribute("aria-busy","true");
      const controller=new AbortController();pageRequest=controller;
      status.textContent=t("loading_page","Loading more videos…");
      try{
        const response=await fetch(sectionUrl.href,{headers:{Accept:"text/html"},signal:controller.signal,credentials:"same-origin"});
        if(!response.ok)throw new Error("Page unavailable");
        const html=await response.text();if(html.length>2000000)throw new Error("Page too large");
        const doc=new DOMParser().parseFromString(html,"text/html"),fresh=[...doc.querySelectorAll("[data-reeltap]")].find(el=>el.dataset.rtWidget===baseWidget),freshTrack=fresh?.querySelector(".rt-track");
        const templates=freshTrack?[...freshTrack.querySelectorAll("template[data-rt-slide]")]:[];
        if(!freshTrack||!templates.length||templates.length>25||!dialog.open||controller.signal.aborted)throw new Error("No available videos");
        // Keep only one Shopify page of cards and templates in memory.
        pausePreview();stopPreview();visibleCards.clear();clear();for(const observer of cardObservers)observer.disconnect();
        track.replaceChildren(...Array.from(freshTrack.children).filter(el=>el.matches("button[data-rt-open],template[data-rt-slide]")).map(el=>document.importNode(el,true)));
        const oldNav=root.querySelector(".rt-pagination"),newNav=fresh.querySelector(".rt-pagination");
        if(oldNav){if(newNav)oldNav.replaceWith(document.importNode(newNav,true));else oldNav.remove();}
        else if(newNav)root.append(document.importNode(newNav,true));
        slides=[...track.querySelectorAll("template[data-rt-slide]")];currentPage=url.href;
        if(experiment)root.querySelectorAll("[data-rt-card-cta]").forEach(el=>{el.textContent=experiment.variant==="a"?t("shop_now","Shop now"):t("watch_shop","Watch & Shop");});
        showSocialCovers();const cards=[...track.querySelectorAll("[data-rt-open]")];for(const observer of cardObservers)cards.forEach(card=>observer.observe(card));
        index=direction==="prev"?slides.length-1:0;trigger=cards[index]||cards[0];
        pageLoading=false;show(index);
      }catch{if(!controller.signal.aborted)status.textContent=t("page_error","Could not load more videos. Close the player and use the page links.");}
      finally{if(pageRequest===controller){pageRequest=null;pageLoading=false;dialog.removeAttribute("aria-busy");prev.disabled=index===0&&!pageLink("prev");next.disabled=index===slides.length-1&&!pageLink("next");}}
    }
    function openPlayer(i, opener, sharedSlide) {
      if(!sharedSlide&&(!Number.isInteger(i)||i<0||i>=slides.length))return;
      if(activeDialog&&activeDialog!==dialog){activeDialog.close();document.documentElement.style.overflow=savedOverflow;activeDialog=null;}
      trigger=opener;
      if(!dialog.open){
        if(!activeDialog)savedOverflow=document.documentElement.style.overflow;
        setMini(false);
        dialog.showModal();
        document.documentElement.style.overflow="hidden";
        activeDialog=dialog;
        beginDiscovery(sharedSlide||slides[i]);
        if(discovery)i=0;
      }else if(mini)toggleMini(false);
      show(i);
      if(immersive){
        const version=cartRevision;
        cartRequest().then(cart=>{if(version===cartRevision&&!cartBusy)updateBagCount(cart);}).catch(()=>{});
      }
      dialog.querySelector("[data-rt-close]").focus();
    }
    root.addEventListener("click", event => {
      const productLink=event.target.closest("[data-rt-product-link]");
      if(productLink){
        const video=productLink.closest("[data-rt-video]")?.dataset.rtVideo||slides[index]?.dataset.rtVideo;
        emit("product_click",video);
        if(root.dataset.rtAssisted==="true"&&tracking&&permission("attribution")&&widget){
          const product=productLink.closest("[data-rt-product]")?.dataset.rtProduct;
          if(product&&video)try{sessionStorage.setItem("reeltap:assist:v1",JSON.stringify({product,video,widget,at:Date.now()}));}catch{}
        }
      }
      const target = event.target.closest("button");
      if (!target) {
        if(watchBuy&&event.target.matches(".rt-media video")){
          if(event.target.paused)event.target.play().catch(()=>{});
          else event.target.pause();
        }
        return;
      }
      if (target.hasAttribute("data-rt-open")) {
        openPlayer(Number(target.dataset.rtOpen),target);
      } else if(target.hasAttribute("data-rt-card-options")){
        openPlayer(Number(target.dataset.rtCardOptions),target);
        setShopping(true,true);
      } else if(target.hasAttribute("data-rt-card-add")){
        const videoId=target.closest("[data-rt-video]")?.dataset.rtVideo;
        if(cardStatus&&videoId)addItems([{id:target.dataset.rtCardAdd,quantity:1}],target,videoId,cardStatus);
      } else if(target.hasAttribute("data-rt-scroll")){
        const width=originalCards[0]?.offsetWidth??0,gap=parseFloat(getComputedStyle(track).columnGap)||0;
        track.scrollBy({left:Number(target.dataset.rtScroll)*(root.dir==="rtl"?-1:1)*(width+gap),behavior:reduced()?"instant":"smooth"});
      } else if(target.hasAttribute("data-rt-neighbor"))navigate(index+Number(target.dataset.rtNeighbor));
      else if(target.hasAttribute("data-rt-sound-toggle")){
        const video=content.querySelector("video");
        if(video)video.muted=!video.muted;
      } else if(target.hasAttribute("data-rt-play-toggle")){
        const video=content.querySelector("video");
        if(video?.paused)video.play().catch(()=>{});
        else video?.pause();
      } else if (target.hasAttribute("data-rt-minimize")) toggleMini(true);
      else if(target.hasAttribute("data-rt-restore"))toggleMini(false);
      else if(target.hasAttribute("data-rt-shop-toggle"))setShopping(true,true);
      else if(target.hasAttribute("data-rt-shop-back"))setShopping(false,true);
      else if(target.hasAttribute("data-rt-quick-add")){const select=quickForm?.querySelector("select");if(select?.value&&!select.selectedOptions[0]?.disabled)addItems([{id:select.value,quantity:1}],target);}
      else if(target.hasAttribute("data-rt-bag-toggle")){setShopping(true);if(bag){bag.open=!bag.open;syncShopping();if(bag.open)bag.querySelector("summary")?.focus();else bagToggle?.focus();}}
      else if (target.hasAttribute("data-rt-close")) dialog.close();
      else if(target.hasAttribute("data-rt-share")){
        const url=new URL(currentPage),revision=viewRevision,clip=slides[index];url.searchParams.set("reeltap",clip.dataset.rtVideo);if(discovery&&clip.dataset.rtDiscoveryPage)url.searchParams.set(discovery.param,clip.dataset.rtDiscoveryPage);if(navigator.share)navigator.share({url:url.href}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(url.href).then(()=>{if(revision===viewRevision&&dialog.open)status.textContent=t("copied","Video link copied.");}).catch(()=>{if(revision===viewRevision&&dialog.open)status.textContent=t("copy_failed","Could not copy video link.");});
      }
      else if (target.hasAttribute("data-rt-prev")) navigate(index - 1);
      else if (target.hasAttribute("data-rt-next")) navigate(index + 1);
      else if (target.hasAttribute("data-rt-shop-look")) {
        const items = [...content.querySelectorAll("[data-rt-cart]")].filter(form=>form.querySelector("[data-rt-include]")?.checked).map(form=>form.querySelector("select")).filter(select=>select.value&&!select.selectedOptions[0]?.disabled).map(select=>({id:select.value,quantity:1}));
        if (!items.length) { status.textContent=t("select_product","Select at least one available product."); return; }
        addItems(items,target);
      } else if (target.hasAttribute("data-rt-load")) {
        const holder = target.closest(".rt-social");
        if(!holder||!dialog.open)return;
        const id = holder.dataset.rtId, provider = holder.dataset.rtPlatform;
        let src;
        if (provider === "instagram" && /^[A-Za-z0-9_-]{3,64}$/.test(id)) src = "https://www.instagram.com/reel/" + id + "/embed/";
        if (provider === "tiktok" && /^\d{5,25}$/.test(id)) src = "https://www.tiktok.com/player/v1/" + id + "?autoplay=0&loop=0&rel=0";
        if (!src) { status.textContent = "Video unavailable. Open the original link."; return; }
        const iframe = document.createElement("iframe");
        iframe.src = src; iframe.title = provider + " video"; iframe.allow = "autoplay; fullscreen; encrypted-media"; iframe.allowFullscreen = true; iframe.referrerPolicy = "strict-origin-when-cross-origin";
        target.replaceWith(iframe); iframe.focus();
        if(provider==="tiktok"){
          const videoId=slides[index].dataset.rtVideo,origin="https://www.tiktok.com",send=type=>iframe.contentWindow?.postMessage({type,"x-tiktok-player":true},origin);
          let playing=false,started=false,complete=false,last=0,seconds=0;
          const message=e=>{
            if(e.origin!==origin||e.source!==iframe.contentWindow||!e.data||e.data["x-tiktok-player"]!==true)return;
            const {type,value}=e.data;
            if(type==="onPlayerReady"){if(!document.hidden&&dialog.open&&iframe.isConnected&&!reduced()&&root.dataset.rtAutoplay!=="false"){send("mute");send("play");}else send("pause");}
            else if(type==="onStateChange"){playing=value===1;if(playing&&(document.hidden||!dialog.open||!iframe.isConnected)){send("pause");playing=false;}if(playing&&!started){started=true;emit("play",videoId);}if(value===0&&!complete){complete=true;emit("complete",videoId);if(progress)progress.value=100;}}
            else if(type==="onCurrentTime"&&Number.isFinite(value?.currentTime)){const diff=value.currentTime-last;if(playing&&diff>0&&diff<2)seconds+=diff;last=value.currentTime;if(progress&&Number.isFinite(value.duration)&&value.duration>0)progress.value=100*value.currentTime/value.duration;if(seconds>=30){emit("watch",videoId,Math.floor(seconds));seconds=0;}}
            else if(type==="onPlayerError")status.textContent=t("social_error","TikTok could not play this video. Use the original video link.");
          };
          window.addEventListener("message",message);
          disposeProvider=()=>{window.removeEventListener("message",message);if(seconds>=1)emit("watch",videoId,Math.min(300,Math.floor(seconds)));send("pause");};
        }
      }
    });
    dialog.addEventListener("close", () => { if(dialog.open)return;pageRequest?.abort();pageRequest=null;pageLoading=false;dialog.removeAttribute("aria-busy"); clear();if(discovery){slides=discovery.origin;discovery=null;}shopping=false;setMini(false); if (activeDialog === dialog) { document.documentElement.style.overflow = savedOverflow; activeDialog = null; } if (!activeDialog&&trigger?.isConnected) trigger.focus(); });
    dialog.addEventListener("keydown", event => {
      if(mini&&event.key==="Escape"){event.preventDefault();dialog.close();return;}
      if (mini||event.target.closest("input,select,textarea,video,iframe,a,summary,[contenteditable=true],.rt-products,.rt-bag")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") { event.preventDefault(); navigate(index + (event.key==="ArrowLeft"&&root.dir==="rtl"?1:-1)); }
      if (event.key === "ArrowRight" || event.key === "ArrowDown") { event.preventDefault(); navigate(index + (event.key==="ArrowRight"&&root.dir==="rtl"?-1:1)); }
    });
    content.addEventListener("touchstart", event => { if ((!event.touches||event.touches.length===1)&&event.changedTouches?.length&&event.target.closest(".rt-media") && !event.target.closest("button,a,iframe")) touch = {x:event.changedTouches[0].clientX,y:event.changedTouches[0].clientY}; else touch = null; }, {passive:true});
    content.addEventListener("touchend", event => { if (!touch||!event.changedTouches.length) {touch=null;return;} const t = event.changedTouches[0], dy = t.clientY - touch.y, dx = t.clientX - touch.x; touch = null; if (Math.abs(dy)>75 && Math.abs(dy)>Math.abs(dx)*1.5) navigate(index + (dy<0?1:-1)); }, {passive:true});
    content.addEventListener("touchcancel", () => { touch = null; });
    let wheelAt=0,wheelDelta=0,wheelHandled=false;
    content.addEventListener("wheel",event=>{
      if(!discovery||shopping||mini||event.ctrlKey||!event.target.closest(".rt-media")||event.target.closest("button,a,iframe")||Math.abs(event.deltaY)<=Math.abs(event.deltaX))return;
      event.preventDefault();
      if(event.timeStamp-wheelAt>180){wheelDelta=0;wheelHandled=false;}
      wheelAt=event.timeStamp;
      if(wheelHandled)return;
      wheelDelta+=event.deltaMode===0?event.deltaY:Math.sign(event.deltaY)*60;
      if(Math.abs(wheelDelta)>=60){wheelHandled=true;navigate(index+Math.sign(wheelDelta));}
    },{passive:false});
    if(watchBuy)content.addEventListener("change",event=>{
      const button=event.target.closest("[data-rt-cart]")?.querySelector('button[type="submit"]');
      if(button)resetAddButton(button);
    });
    content.addEventListener("submit", async event => {
      const form = event.target;
      if (!form.matches("[data-rt-cart]")) return;
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]'), select = form.querySelector("select");
      if (!button || !select || button.disabled || !select.value || select.selectedOptions[0]?.disabled) return;
      await addItems([{id:select.value,quantity:1}],button);
    });
    let adding = false;
    const addFeedback=new WeakMap();
    function resetAddButton(button){
      const feedback=addFeedback.get(button);
      if(!feedback)return;
      clearTimeout(feedback.timer);
      button.textContent=feedback.label;
      button.removeAttribute("data-rt-cart-state");
      button.removeAttribute("aria-disabled");
      button.removeAttribute("aria-busy");
      addFeedback.delete(button);
    }
    async function addItems(items,button,videoId=slides[index]?.dataset.rtVideo,announcement=status) {
      if(adding||cartBusy||button.getAttribute("aria-disabled")==="true")return;
      resetAddButton(button);
      const originalLabel=button.textContent,revision=viewRevision,originalExperiment=experiment?.id,originalWidget=widget;
      const feedback=watchBuy?{label:originalLabel}:null;
      const current=()=> (!feedback||addFeedback.get(button)===feedback)&&(announcement!==status||(revision===viewRevision&&dialog.open));
      const message=watchBuy&&announcement===status?playerCartStatus:announcement;
      cartRevision++;bagEpoch++;cartBusy=true;adding=true;
      let sections;
      if(watchBuy){
        addFeedback.set(button,feedback);
        button.dataset.rtCartState="pending";
        button.setAttribute("aria-disabled","true");
        button.setAttribute("aria-busy","true");
        button.textContent=t("item_adding","Adding…");
      }else{
        button.disabled=true;
        button.textContent=t("adding","Adding to cart…");
      }
      if(message)message.textContent=t("adding","Adding to cart…");
      const tagged=tracking&&permission("attribution")&&videoId&&widget?items.map(item=>({...item,properties:{_reeltap_video:videoId,_reeltap_widget:widget}})):items;
      try {
        const res = await fetch(cartRoot() + "cart/add.js", {method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({items:tagged,...sectionFields()})});
        if (!res.ok) throw new Error("Cart request failed");
        sections=(await res.json().catch(()=>null))?.sections;
        if(watchBuy){
          if(current()){
            button.textContent=t("item_added","Added");
            button.dataset.rtCartState="added";
            feedback.timer=setTimeout(()=>resetAddButton(button),1500);
          }
          renderThemeCart(sections);
        }else refreshThemeCart(sections,await cartRequest().catch(()=>null));
        if(originalWidget===widget)emit("add_to_cart",videoId,items.length);if(originalExperiment&&originalExperiment===experiment?.id)emitExperiment("experiment_cart",videoId);
        if(current()&&message)message.textContent=t("added","Added to cart. Continue watching or view your cart.");
      } catch {
        if(current()){
          if(watchBuy){
            button.textContent=t("retry_add","Try again");
            button.dataset.rtCartState="failed";
            button.removeAttribute("aria-disabled");
          }
          if(message)message.textContent=t("add_failed","Could not add to cart. Check availability or try again.");
        }
      } finally {
        if(watchBuy){
          if(button.dataset.rtCartState==="pending")resetAddButton(button);
          button.removeAttribute("aria-busy");
        }else{
          button.textContent=originalLabel;
          button.disabled=false;
        }
        adding=false;cartBusy=false;cartRevision++;
      }
      if(watchBuy){
        const version=cartRevision;
        cartRequest().catch(()=>null).then(cart=>{
          if(version===cartRevision&&!cartBusy)publishCartUpdate(sections,cart);
        });
      }
    }
    function refreshRecent(){
      if(!recent||dialog.open)return;
      const history=recentHistory(),selected=history.map(handle=>originalSlides.find(s=>s.dataset.rtVideo===handle)).filter(Boolean);
      slides=selected;
      const order=new Map(slides.map((s,i)=>[s.dataset.rtVideo,i]));
      originalCards.forEach(card=>{const i=order.get(card.dataset.rtVideo);card.hidden=i===undefined;if(i!==undefined)card.dataset.rtOpen=String(i);});
      for(const slide of slides){const card=originalCards.find(c=>c.dataset.rtVideo===slide.dataset.rtVideo);if(card&&track)track.append(card);}
      for(const observer of cardObservers){observer.disconnect();originalCards.filter(c=>!c.hidden).forEach(c=>observer.observe(c));}
      const empty=root.querySelector("[data-rt-recent-empty]");if(empty)empty.hidden=slides.length>0||!window.Shopify?.designMode;
      root.hidden=slides.length===0&&!window.Shopify?.designMode;
    }
    const historyConsent=()=>{if(!preferencesAllowed())try{sessionStorage.removeItem(recentKey);}catch{}refreshRecent();};
    document.addEventListener("visitorConsentCollected",historyConsent);document.addEventListener("reeltap:privacy-ready",historyConsent);
    document.addEventListener("reeltap:recent-changed",refreshRecent);
    dialog.addEventListener("close",refreshRecent);
    root.addEventListener("reeltap:dispose",()=>{document.removeEventListener("visitorConsentCollected",historyConsent);document.removeEventListener("reeltap:privacy-ready",historyConsent);document.removeEventListener("reeltap:recent-changed",refreshRecent);},{once:true});
    refreshRecent();
    root.addEventListener("reeltap:pause-prefetch",releasePrefetch);
    root.addEventListener("reeltap:dispose", () => {pageRequest?.abort(); if(dialog.open){dialog.close();clear();if(activeDialog===dialog){document.documentElement.style.overflow=savedOverflow;activeDialog=null;}} });
    if(!sharedOpened&&!window.Shopify?.designMode&&root.querySelector("[data-rt-open]")){
      const id=new URL(location.href).searchParams.get("reeltap");
      const cards=[...root.querySelectorAll("[data-rt-open]")].filter(card=>!card.hidden);
      const card=cards.find(item=>item.dataset.rtVideo===id);
      if(card){sharedOpened=true;card.click();}
      else if(id&&library&&cards.length){
        const shared=[...library.content.querySelectorAll("template[data-rt-slide]")].find(clip=>clip.dataset.rtVideo===id);
        if(shared){sharedOpened=true;shared.dataset.rtDiscoveryPage=library.dataset.rtPage;openPlayer(0,cards[0],shared);}
      }
    }
  }
  function init(scope = document) { scope.querySelectorAll("[data-reeltap]").forEach(setup); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init(), {once:true}); else init();
  document.addEventListener("shopify:section:load", event => init(event.target));
  document.addEventListener("shopify:section:unload", event => event.target.querySelectorAll("[data-reeltap]").forEach(root => root.dispatchEvent(new Event("reeltap:dispose"))));
  document.addEventListener("visibilitychange", () => { if(document.hidden){stopPreview();document.querySelectorAll("[data-reeltap]").forEach(r=>r.dispatchEvent(new Event("reeltap:pause-prefetch")));} if (document.hidden && activeDialog) { activeDialog.querySelectorAll("video").forEach(v => v.pause()); activeDialog.querySelectorAll("iframe").forEach(frame => { if(frame.src.startsWith("https://www.tiktok.com/"))frame.contentWindow?.postMessage({type:"pause","x-tiktok-player":true},"https://www.tiktok.com");else { const button = document.createElement("button"); button.type="button"; button.dataset.rtLoad="";let strings={};try{strings=JSON.parse(activeDialog.closest("[data-reeltap]")?.dataset.rtStrings||"{}");}catch{}button.textContent=strings.load_video||"Load video"; frame.replaceWith(button); } }); } });
})();
