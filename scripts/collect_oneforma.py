#!/usr/bin/env python3
"""OneForma public projects collector; fail closed on incomplete catalogs."""
import re
import urllib.request
from urllib.parse import urljoin, urlsplit
from bs4 import BeautifulSoup
import pycountry

BASE = "https://www.oneforma.com/projects/"
ALIASES = {"Czech Republic":"CZ","South Korea":"KR","Taiwan":"TW","Russia":"RU","Vietnam":"VN","Turkey":"TR","Palestine":"PS","Hong Kong":"HK","United States":"US","United Kingdom":"GB","Syria":"SY"}
COUNTRIES = {c.name:c.alpha_2 for c in pycountry.countries}
COUNTRIES.update(ALIASES)

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent":"AI-Rater-Insider/1.0 (public vacancy research)"})
    with urllib.request.urlopen(req, timeout=40) as response:
        return BeautifulSoup(response.read(), "html.parser")

def project_url(href):
    u = urlsplit(urljoin(BASE, href))
    if u.scheme == "https" and u.hostname in ("www.oneforma.com","oneforma.com") and re.fullmatch(r"/projects/[^/]+/",u.path) and u.path != "/projects/page/":
        return "https://www.oneforma.com"+u.path
    return None

def catalog_links(soup):
    links = set()
    for h in soup.select("h2, h3, h4"):
        a = h.find("a", href=True) or h.find_parent("a", href=True)
        if a:
            url = project_url(a["href"])
            if url: links.add(url)
    return links

def is_global(text):
    # Explicit worldwide eligibility overrides catalog country tags.
    return bool(re.search(r"\bLocation\s*:?\s+(?:Open\s+)?(?:world\s*wide|global)\b|\b(?:there is )?no country requirement\b|\b(?:allowing participants to |you can )?work from anywhere\b", text, re.I))

def location_codes(location):
    aliases = {**COUNTRIES,"UAE":"AE","USA":"US","US":"US","UK":"GB","Las Vegas":"US","Nevada":"US"}
    lookup = {name.casefold():code for name,code in aliases.items()}
    parts = re.split(r"\s*(?:,|;|/|\band\b|&|[—–])\s*",location)
    codes = []
    for part in parts:
        part = part.strip(" .")
        part = re.sub(r"^(?:fully\s+)?remote\s*[-:]?\s*", "", part, flags=re.I)
        part = re.sub(r"^(?:located in|based in|residents of|residing in)\s+", "", part, flags=re.I)
        part = re.sub(r"\s+only$", "", part, flags=re.I).strip()
        if not part or re.fullmatch(r"(?:work from home|remote work from home|work from home only|work from home\.)",part,re.I):
            continue
        if part.casefold() not in lookup:
            return []
        codes.append(lookup[part.casefold()])
    return sorted(set(codes))

def geography(text):
    # Preserve the complete official multi-country list as fallback.
    # Inspect every Location field separately, including the At a glance card.
    locations = re.findall(r"\bLocation\s*:?\s+(.+?)(?=\s+(?:Time Commitment|At a glance|Work Mode|Hours|Pay|Language|Languages|Project Description|Requirements|Apply|Work format|Project period|Location)\b|$)", text, re.I)
    for location in locations:
        codes = location_codes(location)
        if codes:
            return codes
    match = re.search(r"Available in (\d+) countries\s+(.+)",text)
    if match:
        remaining = match.group(2)
        codes = []
        for _ in range(int(match.group(1))):
            found = next((name for name in sorted(COUNTRIES,key=len,reverse=True) if remaining.startswith(name+" ") or remaining==name),None)
            if not found: raise ValueError("Incomplete country list")
            codes.append(COUNTRIES[found])
            remaining = remaining[len(found):].lstrip()
        return sorted(set(codes))
    return []

def transform(url,soup):
    heading=soup.find("h1")
    if not heading: raise ValueError("Missing project title")
    title=heading.get_text(" ",strip=True)
    text=soup.get_text(" ",strip=True)
    text=re.split(r"\bSimilar projects\b",text,maxsplit=1,flags=re.I)[0]
    if "Accepting applications" not in text: raise ValueError("Project not confirmed open: "+url)
    global_eligible=is_global(text)
    codes=[] if global_eligible else geography(text)
    # Explicit country qualifiers in official project titles, not language inference.
    if not codes and not global_eligible:
        qualifiers = {
            "e-commerce email data collection (egypt and uae)": ["AE","EG"],
            "music audio annotator (india)": ["IN"],
            "traditional chinese search evaluator (taiwan)": ["TW"],
        }
        codes = qualifiers.get(title.casefold(), [])
    slug=urlsplit(url).path.strip("/").split("/")[-1]
    # Editorial exception: catalog tags may describe language markets rather than residence.
    # Keep geography unconfirmed until explicit residence eligibility is verified.
    if slug == "human-translator-and-machine-translation-post-editor" and not global_eligible:
        codes = []
    return {"id":"OneForma:"+slug,"vendor":"OneForma","source_id":slug,"title":title,"url":url,"location_raw":", ".join(codes) if codes else ("Global" if global_eligible else "Unmapped"),"countries":codes,"country":", ".join(codes) if codes else ("Global" if global_eligible else "Unmapped"),"geography_status":"mapped" if codes else ("global" if global_eligible else "unmapped"),"category":"OneForma","coverage":"public_catalog","source":BASE,"status":"active"}

def collect():
    first=fetch(BASE)
    match=re.search(r"(\d+) Open Projects",first.get_text(" ",strip=True),re.I)
    if not match: raise ValueError("Missing advertised catalog count")
    expected=int(match.group(1))
    if not 0<expected<=500: raise ValueError("Unexpected catalog count")
    links=catalog_links(first)
    for page in range(2, min(expected+1, 51)):
        if len(links)>=expected: break
        new=catalog_links(fetch(BASE+"page/"+str(page)+"/"))
        if not new-links: break
        links.update(new)
    if len(links)!=expected: raise ValueError(f"Incomplete catalog: {len(links)}/{expected}")
    return [transform(url,fetch(url)) for url in sorted(links)]
