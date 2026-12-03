/** Shared entry point for merchant import workflows. */
export default function AddVideoModal(){
 return <s-modal id="rt-add-videos" heading="Add videos"><div className="rt-import-options">
 {[
 {name:"Upload videos",description:"Add a video from your device",url:"/app/import?source=upload",symbol:"↑"},
 {name:"Shopify Files",description:"Choose a video already in your store",url:"/app/import?source=files",symbol:"▤"},
 {name:"Import from a link",description:"Instagram Reels or TikTok",url:"/app/import?source=social",symbol:"↗"}
 ].map(item=><a key={item.url} className="rt-import-option" href={item.url}><span className="rt-import-symbol" aria-hidden="true">{item.symbol}</span><span><strong>{item.name}</strong><small>{item.description}</small></span><span aria-hidden="true">›</span></a>)}
 </div><s-button slot="secondary-actions" commandFor="rt-add-videos" command="--hide">Cancel</s-button></s-modal>;
}
