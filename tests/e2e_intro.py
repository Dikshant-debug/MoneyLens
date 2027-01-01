"""Entry-screen test: number matches Home, name never clipped at 5 widths, Skip/Esc/Enter, once a day, reduced motion."""
from playwright.sync_api import sync_playwright
errs=[];import os
U="file://"+os.path.abspath(os.path.join(os.path.dirname(__file__),"..","index.html"))
with sync_playwright() as p:
    b=p.chromium.launch()
    # 1. automated browsers skip it by default
    pg=b.new_page(viewport={"width":390,"height":800});pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(U);pg.wait_for_timeout(400)
    assert pg.locator("#intro").count()==0,"default skip under webdriver"
    # 2. real numbers + count-up equals hero
    pg.click("[data-act=demo]");pg.wait_for_timeout(500)
    pg.wait_for_timeout(2500);hero=pg.inner_text(".hero .hnum").strip()
    pg.evaluate("showIntro(true)");pg.wait_for_timeout(7200)
    got=pg.inner_text("#isn").strip()
    assert got==hero,(got,hero)
    print("number ok",got,"| streak:",pg.locator(".ist").inner_text() if pg.locator(".ist").count() else "none")
    pg.screenshot(path="/tmp/intro_390.png")
    pg.keyboard.press("Escape");pg.wait_for_timeout(600)
    assert pg.locator("#intro").count()==0,"escape closes"
    assert pg.evaluate("!document.documentElement.classList.contains('intro-open')")
    pg.evaluate("showIntro(true)");pg.wait_for_timeout(300);pg.click(".iskip");pg.wait_for_timeout(600)
    assert pg.locator("#intro").count()==0,"skip closes"
    pg.click("[data-act=replayintro]");pg.wait_for_timeout(300);assert pg.locator("#intro").count()==1,"replay";pg.keyboard.press("Enter");pg.wait_for_timeout(600)
    # 3. name never clipped at any width
    for w,h in ((320,640),(360,740),(390,800),(768,1024),(1280,720)):
        q=b.new_page(viewport={"width":w,"height":h});q.on("pageerror",lambda e:errs.append(str(e)))
        q.goto(U+"?intro=1");q.wait_for_timeout(7000)
        r=q.evaluate("""()=>{const n=document.querySelector('.inm').getBoundingClientRect();
          const sp=[...document.querySelectorAll('.inm span')].map(s=>{const r=s.getBoundingClientRect();return [r.left,r.right]});
          const btn=document.querySelector('.ibtn').getBoundingClientRect();
          return {l:n.left,r:n.right,sp,btnB:btn.bottom,sw:document.documentElement.scrollWidth,iw:innerWidth,ih:innerHeight,sh:document.querySelector('#intro').scrollHeight}}""")
        ok=all(a>=0 and c<=w for a,c in r['sp']) and r['btnB']<=h and r['sw']<=w+1
        print(w,"x",h,"name",round(r['l']),"-",round(r['r']),"ok" if ok else "PROBLEM",r)
        assert ok,(w,r)
        if w in (320,1280): q.screenshot(path=f"/tmp/intro_{w}.png")
        q.close()
    # 4. once per day
    c=b.new_context(viewport={"width":390,"height":800});a=c.new_page()
    a.goto(U+"?intro=auto");a.wait_for_timeout(500);assert a.locator("#intro").count()==1,"first open shows"
    a.click(".ibtn");a.wait_for_timeout(600)
    a.goto(U+"?intro=auto");a.wait_for_timeout(500);assert a.locator("#intro").count()==0,"second open same day hidden"
    # 5. reduced motion: finished frame immediately
    c2=b.new_context(viewport={"width":390,"height":800},reduced_motion="reduce");d=c2.new_page()
    d.goto(U+"?intro=1");d.wait_for_timeout(400)
    op=d.evaluate("getComputedStyle(document.querySelector('.inm')).opacity+'|'+getComputedStyle(document.querySelector('.ibtn')).opacity")
    assert op=="1|1",op
    d.screenshot(path="/tmp/intro_reduced.png")
print("ERRORS:",errs)
