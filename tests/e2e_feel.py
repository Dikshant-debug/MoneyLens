import sys
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (1100,390):
        pg=b.new_page(viewport={"width":w,"height":850})
        pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.add_init_script("window.__vib=[];navigator.vibrate=p=>{window.__vib.push(p);return true}")
        pg.goto("file:///home/claude/moneylens-app/index.html?nointro");pg.wait_for_timeout(300);pg.click("[data-act=demo]");pg.wait_for_timeout(1200)
        # haptic on add + rolling digits on the hero number
        before=pg.inner_text(".hnum")
        pg.fill("#qa","777");pg.fill("#qn","tea");pg.click("form.quick .qbtn");pg.wait_for_timeout(250)
        assert pg.locator(".hnum.odo").count()==1,"hero number rolls"
        assert pg.evaluate("window.__vib.length")>=1,"vibrated"
        pg.wait_for_timeout(1300)
        assert pg.locator(".hnum.odo").count()==0 and pg.inner_text(".hnum")!=before
        # tab switch haptic
        n=pg.evaluate("window.__vib.length");pg.click("[data-act=tab][data-k=plan]");assert pg.evaluate("window.__vib.length")>n
        # feel card
        pg.click("[data-act=tab][data-k=data]");pg.wait_for_timeout(300)
        assert pg.locator("[data-feel=sound]").count()==1
        pg.check("[data-feel=sound]");assert pg.evaluate("JSON.parse(localStorage['moneylens.feel']).sound")==True
        pg.uncheck("[data-feel=haptics]");n=pg.evaluate("window.__vib.length");pg.click("[data-act=tab][data-k=dash]");pg.wait_for_timeout(200)
        assert pg.evaluate("window.__vib.length")==n,"haptics off respected"
        # card expand: ghost appears then goes, page changes
        pg.click("[data-go=insights]") if pg.locator("[data-go=insights]").count() else None
        pg.wait_for_timeout(120)
        assert pg.locator(".expand-ghost").count()==1 or pg.evaluate("ui.tab")=="insights"
        pg.wait_for_timeout(900)
        assert pg.evaluate("ui.tab")=="insights" and pg.locator(".expand-ghost").count()==0
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        pg.close()
print("ERRORS:",errs);sys.exit(1 if errs else 0)
