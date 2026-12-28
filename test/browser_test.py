# Loads a Chrome-compatible copy of the extension and drives it on stand-in pages.
import json, shutil, tempfile, pathlib, time
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; d = pathlib.Path(tempfile.mkdtemp())/"x"; shutil.copytree(root/"src", d)
m = json.loads((d/"manifest.json").read_text())
m.update(manifest_version=3, background={"service_worker":"sw.js"}, web_accessible_resources=[{"resources":["ui/gate.html"],"matches":["<all_urls>"]}], action={"default_popup":"ui/panel.html"})
m["optional_host_permissions"]=m.pop("optional_permissions"); m["host_permissions"]=["*://*.example.com/*"]
for k in ("browser_specific_settings","browser_action","icons"): m.pop(k)
m["content_scripts"][0]["js"].insert(0,"shim.js"); (d/"manifest.json").write_text(json.dumps(m))
(d/"shim.js").write_text("globalThis.browser=globalThis.browser||chrome;"); (d/"sw.js").write_text('importScripts("shim.js","sites.js","bank.js","engine.js","background.js")')
b=d/"background.js"; b.write_text(b.read_text().replace('FILES = [','FILES = ["shim.js", '))
for f in ("gate","panel"): p=d/f"ui/{f}.html"; p.write_text(p.read_text().replace(f'<script src="{f}.js">',f'<script src="../shim.js"></script><script src="{f}.js">'))
PAGE="<!doctype html><title>t</title><style>body{background:#dae0e6}h3{color:#123}dialog{display:none}</style><button id=b onclick='window.hit=1'>x</button>"+"".join(f"<article style='max-width:640px;margin:20px auto;padding:20px;background:#fff;border:1px solid #ccc;font:16px sans-serif'><h3>Post number {i} about something</h3><div style='height:180px;background:hsl({i*47} 60% 60%)'></div><p>Some comment text that sits under the picture.</p></article>" for i in range(40))
shots=pathlib.Path("/tmp/shots"); shots.mkdir(exist_ok=True)
with sync_playwright() as pw:
    c=pw.chromium.launch_persistent_context(str(d.parent/"prof"),channel="chromium",headless=True,args=[f"--disable-extensions-except={d}",f"--load-extension={d}"],viewport={"width":1280,"height":800})
    c.route("**/*",lambda r: r.fulfill(body=PAGE,content_type="text/html",headers={"content-security-policy":"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-src 'none'"}) if r.request.url.startswith("https://") else r.continue_())
    sw=c.service_workers[0] if c.service_workers else c.wait_for_event("serviceworker"); ext=sw.url.split("/")[2]
    get=lambda k: sw.evaluate("k=>chrome.storage.local.get(k)",k)
    put=lambda o: sw.evaluate("o=>chrome.storage.local.set(o)",o)
    yt=c.new_page(); yt.goto("https://www.youtube.com/"); rd=c.new_page(); rd.goto("https://www.reddit.com/"); other=c.new_page(); other.goto("https://example.com/")
    locked=lambda p: p.evaluate("!!document.querySelector('dialog')?.open"); frame=lambda p: next(f for f in p.frames if "gate.html" in f.url)
    def scroll(p,secs):
        p.bring_to_front(); p.mouse.move(400,400); t=time.time()
        while time.time()-t<secs: p.mouse.wheel(0,200); p.wait_for_timeout(250)
    # idle: no lock
    put({"cfg":{"sites":{},"min":.1,"max":.1,"strict":False,"kinds":{}},"budget":{"used":0,"limit":6}})
    yt.wait_for_timeout(7000); assert not locked(yt),"locked without scrolling"; assert not get("gate")
    scroll(yt,10); yt.wait_for_timeout(800); assert locked(yt),"should lock"; assert locked(rd),"other sites lock too"; assert not locked(other)
    y=yt.evaluate("scrollY"); f=frame(yt); f.wait_for_selector("#main:not([hidden])")
    yt.mouse.wheel(0,900); yt.wait_for_timeout(300); assert yt.evaluate("scrollY")==y,"page scrolled behind cover"
    yt.evaluate("document.querySelector('dialog').remove()"); yt.wait_for_timeout(900); assert locked(yt),"cover restored"
    q1=get("gate")["gate"]["q"]; yt.reload(); yt.wait_for_timeout(1500); assert locked(yt) and get("gate")["gate"]["q"]["id"]==q1["id"],"refresh is not a way out"
    f=frame(yt); f.wait_for_selector(".opt"); yt.screenshot(path=str(shots/"q.png"))
    # settings locked
    pn=c.new_page(); pn.goto(f"chrome-extension://{ext}/ui/panel.html"); pn.wait_for_function("document.querySelector('#sum').textContent"); assert pn.evaluate("document.querySelector(\"#cfg\").disabled") and pn.locator("#strict").is_disabled(); pn.close()
    # fast wrong -> guess -> review wait -> new question
    yt.bring_to_front(); g=get("gate")["gate"]; g["at"]=int(time.time()*1000); put({"gate":g})
    wrong=(q1["answer"]+1)%5; f.locator(".opt").nth(wrong).click(); f.locator("#go").click(); f.wait_for_selector("#result:not([hidden])"); yt.wait_for_timeout(1000)
    assert f.locator("#go").is_disabled(); yt.screenshot(path=str(shots/"wrong.png")); assert f.evaluate("browser.runtime.sendMessage({t:'done',id:%s})"%json.dumps(q1["id"]))["q"]["id"]==q1["id"]
    f.wait_for_selector("#go:not([disabled])",timeout=20000); f.locator("#go").click(); yt.wait_for_timeout(600)
    q2=get("gate")["gate"]["q"]; assert q2["id"]!=q1["id"] and locked(yt)
    # right by keyboard -> unlock everywhere
    f.locator("#stim").focus(); yt.keyboard.press("abcde"[q2["answer"]]); yt.keyboard.press("Enter"); f.wait_for_selector("#result.ok"); yt.wait_for_timeout(900); yt.screenshot(path=str(shots/"right.png"))
    yt.keyboard.press("Enter"); yt.wait_for_timeout(200); yt.screenshot(path=str(shots/"exit.png")); yt.wait_for_timeout(1000); assert not locked(yt) and not locked(rd),"unlocked"; assert not get("gate")
    yt.click("#b"); assert yt.evaluate("window.hit")==1; scroll(yt,1); assert yt.evaluate("scrollY")>0
    # slow wrong answer -> one explanation, then through
    put({"budget":{"used":999,"limit":1}}); scroll(rd,7); assert locked(rd); g=get("gate")["gate"]; g["at"]-=60000; put({"gate":g}); f=frame(rd); f.wait_for_selector(".opt")
    f.locator(".opt").nth((g["q"]["answer"]+1)%5).click(); f.locator("#go").click(); f.wait_for_selector("#go:not([disabled])",timeout=20000); assert f.locator("#go").inner_text()=="Keep browsing"; f.locator("#go").click(); rd.wait_for_timeout(1200); assert not locked(rd)
    # Instagram, narrow, light and dark, then site switched off
    ig=c.new_page(); ig.set_viewport_size({"width":600,"height":850}); ig.emulate_media(color_scheme="dark"); ig.goto("https://www.instagram.com/"); put({"budget":{"used":999,"limit":1}}); scroll(ig,7); assert locked(ig); frame(ig).wait_for_selector(".opt"); ig.wait_for_timeout(1200); ig.screenshot(path=str(shots/"dark.png"))
    sw.evaluate("()=>chrome.storage.local.remove('gate')"); put({"cfg":{"sites":{"instagram":False},"min":1,"max":2,"kinds":{}},"budget":{"used":999,"limit":1}}); scroll(ig,6); assert not locked(ig)
    pn=c.new_page(); pn.set_viewport_size({"width":340,"height":640}); pn.goto(f"chrome-extension://{ext}/ui/panel.html"); pn.wait_for_selector("#kinds input",state="attached"); pn.locator("#min").fill("2"); pn.locator("#min").blur(); pn.wait_for_timeout(400); assert get("cfg")["cfg"]["min"]==2
    pn.locator("#acc summary").click(); pn.screenshot(path=str(shots/"panel.png")); h=get("hist")["hist"]; b=pn.evaluate("browser.runtime.sendMessage({t:'backup'})"); put({"hist":{"seen":{},"near":{},"last":[]}}); assert pn.evaluate("d=>browser.runtime.sendMessage({t:'restore',data:d})",b); assert get("hist")["hist"]["seen"]==h["seen"]
    # an added site (example.com access is pre-granted here, since the browser's own prompt can't be clicked)
    pn.bring_to_front(); add=lambda v:(pn.locator("#host").fill(v),pn.locator("#add button").click(),pn.wait_for_timeout(500))
    add("nonsense"); assert "Enter a website" in pn.locator("#sitemsg").inner_text(); add("https://www.reddit.com/r/all"); assert "already" in pn.locator("#sitemsg").inner_text()
    pn.evaluate("browser.permissions.request=async()=>false"); add("denied.org"); assert "denied.org" not in get("cfg")["cfg"]["extra"]
    pn.evaluate("browser.permissions.request=async()=>true"); add("https://www.example.com/feed?x=1"); assert get("cfg")["cfg"]["extra"]=={"example.com":True}; pn.screenshot(path=str(shots/"panel.png"),full_page=True)
    put({"budget":{"used":999,"limit":1}}); scroll(other,7); assert locked(other),"already-open tab on added site"; other.reload(); other.wait_for_timeout(1500); assert locked(other)
    sw.evaluate("()=>chrome.storage.local.remove('gate')"); pn.bring_to_front(); pn.reload(); pn.wait_for_selector("li button"); pn.locator("li button").click(); pn.wait_for_timeout(500); assert get("cfg")["cfg"]["extra"]=={}
    put({"budget":{"used":999,"limit":1}}); scroll(other,6); assert not locked(other),"removed site is left alone"
    print("site checks passed")
    def film(name,page,times):
        fr=frame(page)
        for i,t in enumerate(times):
            fr.evaluate("t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t})",t); page.screenshot(path=str(shots/f"{name}{i}.png"))
    put({"cfg":{"sites":{},"extra":{},"min":1,"max":2,"kinds":{}},"budget":{"used":999,"limit":1}}); rd.emulate_media(color_scheme="light"); scroll(rd,7); f=frame(rd); f.wait_for_selector(".opt"); film("enter",rd,[200,480,620])
    g=get("gate")["gate"]; f.evaluate("i=>{document.getAnimations().forEach(a=>a.finish());document.querySelectorAll('#opts input')[i].click();document.querySelector('#go').click()}",(g["q"]["answer"]+1)%5); f.wait_for_selector("#result:not([hidden])"); film("no",rd,[70,700])
    f.evaluate("document.body.dataset.play='exit'"); film("exit",rd,[150,400])
    c.close(); print("browser checks passed")
