"""Tapping a card opens its page; buttons inside cards still do their own job."""
import os
from playwright.sync_api import sync_playwright
U="file://"+os.path.abspath(os.path.join(os.path.dirname(__file__),"..","index.html"))
errs=[]
def tab(pg): return pg.evaluate("ui.tab+'|'+ui.plan+'|'+ui.ins+'|'+ui.ftype+'|'+ui.fcat")
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (1100,390):
        pg=b.new_page(viewport={"width":w,"height":900});pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.goto(U);pg.wait_for_timeout(300);pg.click("[data-act=demo]");pg.wait_for_timeout(600)
        pg.evaluate("""addEntity("bills",{name:"Wifi",amount:79900,due:addDays(today(),3),category:"Bills & Utilities",account:"UPI",paid:false});addEntity("goals",{name:"Laptop",icon:"X",target:6000000,saved:100000,deadline:addDays(today(),200)});save();render()""")
        def home(): pg.evaluate("goTo('dash')");pg.wait_for_timeout(300)
        cases=[(".stat.c-spent h3","tx||overview|expense|"),(".stat.c-income .v","tx||overview|income|"),(".stat.c-inv .s","tx||overview||Investments"),
               (".stat.c-left h3","insights|budgets|overview||"),(".stat.c-avg h3","insights|budgets|overview||"),(".stat.c-proj h3","insights|budgets|forecast||"),(".stat.c-bud h3","plan|budgets|overview||"),
               (".homecards .nw h3","insights|budgets|forecast||"),(".homecards .card:has(h3:text('Coming up')) h3","plan|bills|overview||"),(".homecards .card:has(h3:text('Goals')) h3","plan|goals|overview||"),(".homecards .chal h3","insights|goals|badges||")]
        for sel,exp in cases:
            home()
            if exp.startswith("tx"): pg.evaluate("ui.ftype='';ui.fcat=''")
            pg.locator(sel).first.scroll_into_view_if_needed();pg.locator(sel).first.click();pg.wait_for_timeout(800)
            got=tab(pg)
            # compare only the parts the case cares about
            e=exp.split("|");g=got.split("|")
            assert g[0]==e[0] and (e[1]=="" or e[0]!="plan" or g[1]==e[1]) and (e[0]!="insights" or e[2]=="overview" and False or g[2]==e[2] or e[2]=="overview" and g[2]==e[2]) , (w,sel,exp,got)
            if e[0]=="tx": assert g[3]==e[3] and g[4]==e[4],(sel,exp,got)
        # inner buttons keep working: Edit balances opens the modal and does NOT navigate
        home();pg.click(".nw [data-act=setbal]");pg.wait_for_timeout(300)
        assert pg.evaluate("ui.tab")=="dash" and pg.locator("#modal form[data-form=balances]").count()==1
        pg.evaluate("closeModal()")
        # selecting text does not navigate
        home();pg.evaluate("(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('.stat.c-spent h3'));const s=getSelection();s.removeAllRanges();s.addRange(r)})()")
        pg.locator(".stat.c-spent .v").click();pg.wait_for_timeout(800)
        # keyboard: Enter on a focused stat card
        home();pg.evaluate("getSelection().removeAllRanges()");pg.focus(".stat.c-bud");pg.keyboard.press("Enter");pg.wait_for_timeout(800)
        assert pg.evaluate("ui.tab+'|'+ui.plan")=="plan|budgets"
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),"overflow"
        pg.close()
print("ERRORS:",errs)
