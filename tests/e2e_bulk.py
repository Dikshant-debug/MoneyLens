"""Activity: select several entries, shift-range, select all, delete, undo."""
import sys
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (1100,390):
        pg=b.new_page(viewport={"width":w,"height":850})
        pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.goto("file:///home/claude/moneylens-app/index.html?nointro");pg.wait_for_timeout(300);pg.click("[data-act=demo]");pg.wait_for_timeout(500)
        pg.evaluate("ui.month=addMonth(monthOf(today()),-1);render()")
        pg.click("[data-act=tab][data-k=tx]");pg.wait_for_timeout(500)
        total=pg.evaluate("state.tx.length"); vis=pg.locator(".tx").count(); assert vis>=6,vis
        assert pg.locator(".selbar").count()==0
        pg.click("[data-act=selmode]");pg.wait_for_timeout(200)
        assert pg.locator(".tx.selrow").count()==vis and pg.locator(".selbar").count()==1
        assert pg.locator("[data-act=seldel]").is_disabled()
        # tapping a row selects it (and does not open the edit form)
        pg.locator(".tx.selrow").nth(1).click();pg.wait_for_timeout(150)
        assert pg.locator("#modal form").count()==0 and "1 selected" in pg.inner_text(".selbar")
        # shift range
        pg.locator(".tx.selrow").nth(4).click(modifiers=["Shift"]);pg.wait_for_timeout(150)
        assert "4 selected" in pg.inner_text(".selbar"),pg.inner_text(".selbar")
        # select all, then clear, then pick three again
        pg.click("[data-act=selall]");pg.wait_for_timeout(150);assert f"{vis} selected" in pg.inner_text(".selbar")
        pg.click("[data-act=selall]");pg.wait_for_timeout(150);assert "Tap entries" in pg.inner_text(".selbar")
        for k in (0,1,2): pg.locator(".tx.selrow").nth(k).click();pg.wait_for_timeout(80)
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        pg.screenshot(path=f"/tmp/bulk_{w}.png")
        ids=pg.evaluate("[...ui.sel]")
        pg.click("[data-act=seldel]");pg.wait_for_timeout(200)
        pg.click("#ask [data-ask=yes]");pg.wait_for_timeout(300)
        assert pg.evaluate("state.tx.length")==total-3
        assert not any(pg.evaluate("(ids)=>ids.map(i=>state.tx.some(t=>t.id===i))",ids))
        assert pg.locator(".selbar").count()==1 and pg.locator("#toast.show").count()==1
        pg.click("#toast [data-act=undo]");pg.wait_for_timeout(300)
        assert pg.evaluate("state.tx.length")==total,"undo restored"
        # leaving the tab ends select mode
        pg.locator(".tx.selrow").nth(0).click()
        pg.click("[data-act=tab][data-k=plan]");pg.click("[data-act=tab][data-k=tx]");pg.wait_for_timeout(300)
        assert pg.locator(".selbar").count()==0 and pg.locator(".tx.selrow").count()==0
        # filter while selecting: only visible entries stay selected
        pg.click("[data-act=selmode]");pg.locator(".tx.selrow").nth(0).click();pg.wait_for_timeout(100)
        pg.click("[data-act=setf][data-f=ftype][data-v=income]");pg.wait_for_timeout(200)
        assert pg.evaluate("ui.sel.every(id=>state.tx.find(t=>t.id===id).type==='income')")
        pg.close()
print("ERRORS:",errs);sys.exit(1 if errs else 0)
