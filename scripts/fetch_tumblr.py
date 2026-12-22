"""Add new #patterns pictures from Tumblr to content/patterns.json.
Existing entries (titles, hidden tags, threads) are never changed."""
import json, os, pathlib, re, urllib.parse, urllib.request
from html.parser import HTMLParser

BLOG, TAG = "birdeat3r", "patterns"
PATH = pathlib.Path("content/patterns.json")

class Images(HTMLParser):
    """Pictures written into a post's HTML body (most newer posts)."""
    def __init__(self):
        super().__init__()
        self.urls = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "img" and a.get("src"):
            self.urls.append(a["src"])

def images(post):
    if post.get("photos"):
        # the smallest copy that is still sharp, so the web loads quickly
        return [min((s for s in p.get("alt_sizes", []) if s["width"] >= 500), key=lambda s: s["width"],
                    default=p["original_size"])["url"] for p in post["photos"]]
    reblog = post.get("reblog") or {}
    html = [post.get("body"), post.get("caption"), reblog.get("comment")]
    html += [t.get("content") for t in post.get("trail", [])]
    for chunk in html:
        parser = Images()
        parser.feed(chunk or "")
        if parser.urls:
            return parser.urls
    return []

class Text(HTMLParser):
    """Plain text of a caption, one line per paragraph; link addresses are kept."""
    def __init__(self):
        super().__init__()
        self.parts, self.href = [], None
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.href = dict(attrs).get("href")
        if tag in ("p", "br", "div", "li", "figcaption", "blockquote"):
            self.parts.append("\n")
    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            self.parts.append(f" ({self.href})")
            self.href = None
        if tag in ("p", "div", "li", "figcaption", "blockquote"):
            self.parts.append("\n")
    def handle_data(self, data):
        self.parts.append(data)

CREDIT = re.compile(r"©|\(c\)|\b(photo(graph)?(y|ed)?|image|art|illustration)\s*(by\b|:)|\b(credit|source|via|courtesy)\b|^by\s", re.I)

def words(post):
    """(full caption, credit, credit link): whatever attribution the post carries."""
    reblog = post.get("reblog") or {}
    trail = post.get("trail") or []
    chunks = [t.get("content") for t in trail] + [reblog.get("comment")]
    if not any(chunks):
        chunks = [post.get("caption") or post.get("body")]
    lines = []
    for chunk in chunks:
        parser = Text()
        parser.feed(chunk or "")
        for line in "".join(parser.parts).split("\n"):
            line = line.strip()
            if line and line not in lines:
                lines.append(line)
    credit = [l for l in lines if CREDIT.search(l)]
    if post.get("source_title"):
        credit.append(f"Source: {post['source_title']}")
    poster = post.get("reblogged_root_name") or ((trail[0].get("blog") or {}).get("name") if trail else None)
    if poster and poster != BLOG:
        credit.append(f"Originally posted by {poster} on Tumblr")
    link = post.get("source_url") or post.get("reblogged_root_url") or ""
    return "\n".join(lines), " · ".join(dict.fromkeys(credit)), link

def posts(key):
    offset = 0
    while True:
        query = urllib.parse.urlencode({"api_key": key, "tag": TAG, "offset": offset, "limit": 20, "reblog_info": "true"})
        url = f"https://api.tumblr.com/v2/blog/{BLOG}.tumblr.com/posts?{query}"
        with urllib.request.urlopen(url, timeout=30) as response:
            batch = json.load(response)["response"]["posts"]
        if not batch:
            return
        yield from batch
        offset += len(batch)

def merge(data, found):
    items = data.setdefault("items", [])
    known = {item["id"] for item in items}
    added = 0
    for post in found:
        caption, credit, credit_link = words(post)
        for n, url in enumerate(images(post), 1):
            ident = f"t{post['id_string']}-{n}"
            if ident in known:
                continue
            items.append({"id": ident, "title": (post.get("summary") or "").strip()[:60],
                          "caption": caption, "credit": credit, "credit_link": credit_link,
                          "remote_image": url, "link": post["post_url"], "tags": []})
            known.add(ident)
            added += 1
    return added

if __name__ == "__main__":
    if not os.environ.get("TUMBLR_API_KEY"):
        print("No TUMBLR_API_KEY secret yet, nothing to import.")
        raise SystemExit(0)
    data = json.loads(PATH.read_text())
    added = merge(data, posts(os.environ["TUMBLR_API_KEY"]))
    if added:
        PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print(f"added {added}")
