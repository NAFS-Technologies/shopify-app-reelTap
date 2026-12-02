(() => {
  if (window.__reeltapInitialized) return;
  window.__reeltapInitialized = true;
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let activeDialog = null, savedOverflow = "", sharedOpened=false, privacyRequested=false;
  const permission=(purpose)=>{
    try{
      const privacy=window.Shopify?.customerPrivacy;
      return purpose==="attribution"?privacy?.analyticsProcessingAllowed()===true&&privacy?.marketingAllowed()===true:privacy?.analyticsProcessingAllowed()===true;
    }catch{return false;}
  };
  function loadPrivacy(){
    if(privacyRequested||window.Shopify?.customerPrivacy)return;
    if(typeof window.Shopify?.loadFeatures!=="function")return;
    privacyRequested=true;
    try{window.Shopify.loadFeatures([{name:"consent-tracking-api",version:"1.0"}],error=>{if(error)privacyRequested=false;});}catch{privacyRequested=false;}
  }
  function setup(root) {
    if (root.dataset.rtReady) return;
    const dialog = root.querySelector("dialog");
    if (!dialog) return;
    root.dataset.rtReady = "true";
    const slides = [...root.querySelectorAll("template[data-rt-slide]")];
    const content = dialog.querySelector("[data-rt-content]");
    const status = dialog.querySelector("[data-rt-status]");
    const prev = dialog.querySelector("[data-rt-prev]");
    const next = dialog.querySelector("[data-rt-next]");
    let index = 0, trigger = null, touch = null, flushWatch = () => {}, disposeProvider=()=>{};
    const widget = root.dataset.rtWidget,tracking=root.dataset.rtTracking==="true";
    if(tracking)loadPrivacy();
    const emit = (kind,video=slides[index]?.dataset.rtVideo,amount=1) => {
      try { if(tracking&&permission("analytics")&&widget&&video)Promise.resolve(window.Shopify?.analytics?.publish("reeltap:interaction",{kind,video,widget,amount})).catch(()=>{}); } catch { /* non-blocking */ }
    };
    if("IntersectionObserver" in window){
      const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){emit("impression",entry.target.dataset.rtVideo);observer.unobserve(entry.target);}}},{threshold:.5});
      root.querySelectorAll("[data-rt-open]").forEach(card=>observer.observe(card));
      root.addEventListener("reeltap:dispose",()=>observer.disconnect(),{once:true});
    }
    const clear = () => { disposeProvider();disposeProvider=()=>{};flushWatch(); flushWatch=()=>{}; content.querySelectorAll("video").forEach(v => v.pause()); content.replaceChildren(); };
    function show(i) {
      if (i < 0 || i >= slides.length) return;
      clear(); index = i; status.textContent = ""; emit("open");
      content.append(slides[i].content.cloneNode(true));
      dialog.querySelector("[data-rt-position]").textContent = (i + 1) + " / " + slides.length;
      prev.disabled = i === 0; next.disabled = i === slides.length - 1;
      const video = content.querySelector("video");
      const media=content.querySelector(".rt-media");
      if(video){
        const videoId=slides[i].dataset.rtVideo;
        let timing=[],captions=[];
        try{timing=JSON.parse(media.dataset.rtTiming||"[]")||[];captions=JSON.parse(media.dataset.rtCaptions||"[]")||[];}catch{}
        if(captions.length&&typeof VTTCue!=="undefined"){
          try{const track=video.addTextTrack("captions","Captions");track.mode="hidden";for(const cue of captions)track.addCue(new VTTCue(cue.start,cue.end,cue.text));const toggle=document.createElement("button");toggle.type="button";toggle.className="rt-cc";toggle.textContent="CC";toggle.setAttribute("aria-label","Toggle captions");toggle.setAttribute("aria-pressed","false");toggle.addEventListener("click",()=>{track.mode=track.mode==="showing"?"hidden":"showing";toggle.setAttribute("aria-pressed",String(track.mode==="showing"));});media.append(toggle);}catch{}
        }
        const markers=timing.map(cue=>{const product=[...content.querySelectorAll("[data-rt-product]")].find(p=>p.dataset.rtProduct===cue.product);if(!product)return null;const button=document.createElement("button");button.type="button";button.className="rt-hotspot";button.textContent="+";button.hidden=true;button.setAttribute("aria-label","Shop "+(product.querySelector("a")?.textContent||"product").trim());button.style.left=cue.x+"%";button.style.top=cue.y+"%";button.addEventListener("click",()=>{product.querySelector("a")?.focus();product.scrollIntoView({block:"nearest"});emit("product_click",videoId);});media.append(button);return {cue,button,product};}).filter(Boolean);
        const updateCues=()=>{const bounds=video.getBoundingClientRect(),outer=media.getBoundingClientRect(),ratio=video.videoWidth&&video.videoHeight?Math.min(bounds.width/video.videoWidth,bounds.height/video.videoHeight):0;for(const m of markers){if(ratio){const width=video.videoWidth*ratio,height=video.videoHeight*ratio;m.button.style.left=(bounds.left-outer.left+(bounds.width-width)/2+width*m.cue.x/100)+"px";m.button.style.top=(bounds.top-outer.top+(bounds.height-height)/2+height*m.cue.y/100)+"px";}const visible=video.currentTime>=m.cue.start&&video.currentTime<m.cue.end;m.button.hidden=!visible&&document.activeElement!==m.button;}for(const product of content.querySelectorAll("[data-rt-product]"))product.classList.toggle("rt-highlight",markers.some(m=>m.product===product&&!m.button.hidden));};
        video.addEventListener("timeupdate",updateCues);video.addEventListener("loadedmetadata",updateCues);updateCues();
        let last=video.currentTime, seconds=0, started=false,completed=false;
        video.addEventListener("play",()=>{if(!started){emit("play",videoId);started=true;}last=video.currentTime;});
        video.addEventListener("seeking",()=>{last=video.currentTime;});
        video.addEventListener("timeupdate",()=>{const diff=video.currentTime-last;if(!video.paused&&diff>0&&diff<2)seconds+=diff;last=video.currentTime;if(!completed&&video.duration>0&&video.currentTime>=video.duration*.95){emit("complete",videoId);completed=true;}if(seconds>=30){emit("watch",videoId,Math.floor(seconds));seconds=0;}});
        flushWatch=()=>{if(seconds>=1)emit("watch",videoId,Math.min(300,Math.floor(seconds)));seconds=0;};
        video.addEventListener("ended",()=>{if(root.dataset.rtLayout==="feed"&&!reduced()&&index===i)show(i+1);});
        if(!reduced()){video.muted=true;video.playsInline=true;video.play().catch(()=>{});}
      }
    }
    root.addEventListener("click", event => {
      if(event.target.closest("[data-rt-product-link]"))emit("product_click");
      const target = event.target.closest("button");
      if (!target) return;
      if (target.hasAttribute("data-rt-open")) {
        if (activeDialog && activeDialog !== dialog) activeDialog.close();
        trigger = target;
        if (!dialog.open) { if(!activeDialog)savedOverflow=document.documentElement.style.overflow; dialog.showModal(); document.documentElement.style.overflow = "hidden"; activeDialog = dialog; }
        show(Number(target.dataset.rtOpen));
        dialog.querySelector("[data-rt-close]").focus();
      } else if (target.hasAttribute("data-rt-close")) dialog.close();
      else if(target.hasAttribute("data-rt-share")){
        const url=new URL(location.href);url.searchParams.set("reeltap",slides[index].dataset.rtVideo);if(navigator.share)navigator.share({url:url.href}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(url.href).then(()=>{status.textContent="Video link copied.";}).catch(()=>{status.textContent="Could not copy video link.";});
      }
      else if (target.hasAttribute("data-rt-prev")) show(index - 1);
      else if (target.hasAttribute("data-rt-next")) show(index + 1);
      else if (target.hasAttribute("data-rt-shop-look")) {
        const items = [...content.querySelectorAll("[data-rt-cart]")].filter(form=>form.querySelector("[data-rt-include]")?.checked).map(form=>form.querySelector("select")).filter(select=>select.value&&!select.selectedOptions[0]?.disabled).map(select=>({id:select.value,quantity:1}));
        if (!items.length) { status.textContent="Select at least one available product."; return; }
        addItems(items,target);
      } else if (target.hasAttribute("data-rt-load")) {
        const holder = target.closest(".rt-social");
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
            if(type==="onPlayerReady"){if(!reduced()){send("mute");send("play");}}
            else if(type==="onStateChange"){playing=value===1;if(playing&&!started){started=true;emit("play",videoId);}if(value===0&&!complete){complete=true;emit("complete",videoId);}}
            else if(type==="onCurrentTime"&&Number.isFinite(value?.currentTime)){const diff=value.currentTime-last;if(playing&&diff>0&&diff<2)seconds+=diff;last=value.currentTime;if(seconds>=30){emit("watch",videoId,Math.floor(seconds));seconds=0;}}
            else if(type==="onPlayerError")status.textContent="TikTok could not play this video. Use the original video link.";
          };
          window.addEventListener("message",message);
          disposeProvider=()=>{window.removeEventListener("message",message);if(seconds>=1)emit("watch",videoId,Math.min(300,Math.floor(seconds)));send("pause");};
        }
      }
    });
    dialog.addEventListener("close", () => { if(dialog.open)return; clear(); if (activeDialog === dialog) { document.documentElement.style.overflow = savedOverflow; activeDialog = null; } if (!activeDialog&&trigger?.isConnected) trigger.focus(); });
    dialog.addEventListener("keydown", event => {
      if (event.target.matches("input,select,textarea,video,iframe")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") { event.preventDefault(); show(index - 1); }
      if (event.key === "ArrowRight" || event.key === "ArrowDown") { event.preventDefault(); show(index + 1); }
    });
    content.addEventListener("touchstart", event => { if (event.target.closest(".rt-media") && !event.target.closest("button,a,iframe")) touch = {x:event.changedTouches[0].clientX,y:event.changedTouches[0].clientY}; else touch = null; }, {passive:true});
    content.addEventListener("touchend", event => { if (!touch) return; const t = event.changedTouches[0], dy = t.clientY - touch.y, dx = t.clientX - touch.x; touch = null; if (Math.abs(dy)>75 && Math.abs(dy)>Math.abs(dx)*1.5) show(index + (dy<0?1:-1)); }, {passive:true});
    content.addEventListener("touchcancel", () => { touch = null; });
    content.addEventListener("submit", async event => {
      const form = event.target;
      if (!form.matches("[data-rt-cart]")) return;
      event.preventDefault();
      const button = form.querySelector("button"), select = form.querySelector("select");
      if (button.disabled || !select.value || select.selectedOptions[0]?.disabled) return;
      await addItems([{id:select.value,quantity:1}],button);
    });
    let adding = false;
    async function addItems(items,button) {
      if(adding)return;
      adding=true; button.disabled = true; status.textContent = "Adding to cart…";
      const videoId=slides[index]?.dataset.rtVideo;
      const tagged=tracking&&permission("attribution")&&videoId&&widget?items.map(item=>({...item,properties:{_reeltap_video:videoId,_reeltap_widget:widget}})):items;
      try {
        const rootUrl = window.Shopify?.routes?.root || "/";
        const res = await fetch(rootUrl + "cart/add.js", {method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({items:tagged,sections:["cart-drawer","cart-icon-bubble"],sections_url:location.pathname})});
        if (!res.ok) throw new Error("Cart request failed");
        const added=await res.json().catch(()=>null);
        if(added?.sections?.["cart-icon-bubble"]){try{const doc=new DOMParser().parseFromString(added.sections["cart-icon-bubble"],"text/html");const fresh=doc.querySelector("#cart-icon-bubble"),current=document.querySelector("#cart-icon-bubble");if(fresh&&current)current.replaceChildren(...fresh.childNodes);}catch{}}
        const cart = await fetch(rootUrl + "cart.js").then(r => r.ok ? r.json() : null).catch(() => null);
        document.dispatchEvent(new CustomEvent("reeltap:cart-updated",{detail:{cart,sections:added?.sections||{}}}));
        emit("add_to_cart",videoId,items.length);
        status.textContent = "Added to cart"+(cart&&Number.isFinite(cart.item_count)?" · "+cart.item_count+" items in cart":"")+". Continue watching or view your cart.";
      } catch { status.textContent = "Could not add to cart. Check availability or try again."; }
      finally { button.disabled = false; adding=false; }
    }
    root.addEventListener("reeltap:dispose", () => { if(dialog.open) dialog.close(); });
    if(!sharedOpened&&!window.Shopify?.designMode){const id=new URL(location.href).searchParams.get("reeltap");const card=[...root.querySelectorAll("[data-rt-open]")].find(c=>c.dataset.rtVideo===id);if(card){sharedOpened=true;card.click();}}
  }
  function init(scope = document) { scope.querySelectorAll("[data-reeltap]").forEach(setup); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init(), {once:true}); else init();
  document.addEventListener("shopify:section:load", event => init(event.target));
  document.addEventListener("shopify:section:unload", event => event.target.querySelectorAll("[data-reeltap]").forEach(root => root.dispatchEvent(new Event("reeltap:dispose"))));
  document.addEventListener("visibilitychange", () => { if (document.hidden && activeDialog) { activeDialog.querySelectorAll("video").forEach(v => v.pause()); activeDialog.querySelectorAll("iframe").forEach(frame => { if(frame.src.startsWith("https://www.tiktok.com/"))frame.contentWindow?.postMessage({type:"pause","x-tiktok-player":true},"https://www.tiktok.com");else { const button = document.createElement("button"); button.type="button"; button.dataset.rtLoad=""; button.textContent="Load video"; frame.replaceWith(button); } }); } });
})();
