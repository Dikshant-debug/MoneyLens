import sys
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (1100,390):
        pg=b.new_page(viewport={"width":w,"height":850},device_scale_factor=2 if w==390 else 1)
        pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.goto("file:///home/claude/moneylens-app/index.html?nointro");pg.wait_for_timeout(300);pg.click("[data-act=demo]");pg.wait_for_timeout(600)
        # demo month is the current month and today is early: last month's card may or may not show; open via action
        pg.evaluate("window.__wm=[0,1,2,3].map(i=>addMonth(ui.month,-i)).find(m=>monthWrapped(m))");print("month",pg.evaluate("window.__wm"));pg.evaluate("A.wrapped({dataset:{m:window.__wm}})");pg.wait_for_timeout(500)
        assert pg.locator("#wrapped").count()==1
        n=pg.locator(".wr-prog i").count(); assert n>=6,n
        pg.screenshot(path=f"/tmp/wr_{w}_1.png")
        pg.click(".wr-zones i:nth-child(2)");pg.wait_for_timeout(1000)
        pg.screenshot(path=f"/tmp/wr_{w}_2.png")
        pg.click(".wr-zones i:nth-child(1)");pg.wait_for_timeout(300)
        assert pg.evaluate("WR.i")==0,"back"
        for k in range(n-1): pg.keyboard.press("ArrowRight");pg.wait_for_timeout(120)
        pg.wait_for_timeout(900);pg.screenshot(path=f"/tmp/wr_{w}_last.png")
        assert pg.locator("[data-act=wrshare]").is_visible()
        # share/download path
        with pg.expect_download(timeout=5000) as d: pg.click("[data-act=wrshare]")
        assert d.value.suggested_filename.startswith("moneylens-wrapped-")
        pg.click("[data-act=wrclose]");pg.wait_for_timeout(200)
        assert pg.locator("#wrapped").count()==0
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        # auto advance
        pg.evaluate("A.wrapped({dataset:{m:window.__wm}})");pg.wait_for_timeout(6200)
        assert pg.evaluate("WR.i")>=1,"auto advance"
        pg.keyboard.press("Escape");pg.wait_for_timeout(100)
        assert pg.locator("#wrapped").count()==0
        pg.close()
print("ERRORS:",errs);sys.exit(1 if errs else 0)
