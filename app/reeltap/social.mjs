// Only canonical, public video links are accepted. Never download media or fetch user-supplied hosts.
export function parseSocial(input) {
  const url = new URL(input.trim());
  if (url.protocol !== "https:" || url.username || url.password || url.port) throw new Error("Use a public HTTPS video URL.");
  const host = url.hostname.toLowerCase();
  if (["instagram.com", "www.instagram.com"].includes(host)) {
    const match = url.pathname.match(/^\/reels?\/([A-Za-z0-9_-]{3,64})\/?$/);
    if (!match) throw new Error("Use a full Instagram Reel link.");
    return { platform: "instagram", externalId: match[1], permalink: "https://www.instagram.com/reel/" + match[1] + "/" };
  }
  if (["tiktok.com", "www.tiktok.com"].includes(host)) {
    const match = url.pathname.match(/^\/@([A-Za-z0-9._]{1,30})\/video\/(\d{5,25})\/?$/);
    if (!match) throw new Error("Use the full TikTok video URL, not a shortened link.");
    return { platform: "tiktok", externalId: match[2], permalink: "https://www.tiktok.com/@" + match[1] + "/video/" + match[2] };
  }
  throw new Error("Only Instagram Reels and TikTok videos are supported.");
}
export function instagramUsername(input) {
  const name = input.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(name)) throw new Error("Enter an Instagram username, not a URL.");
  return name;
}
export function uniqueLinks(input) {
  const links = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (!links.length || links.length > 25) throw new Error("Enter 1–25 video links, one per line.");
  return [...new Set(links)];
}
