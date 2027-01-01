"""Split picker: Quick add (equal / amounts / percent), Add form, voice, undo."""
import sys
from playwright.sync_api import sync_playwright
URL = "file:///home/claude/moneylens-app/index.html?nointro"
errs = []
FAKE = """
window.__said='900 dinner split with rahul and meera';
window.SpeechRecognition=class{start(){window.__rec=this;setTimeout(()=>{this.onresult({resultIndex:0,results:[Object.assign([{transcript:window.__said}],{isFinal:true})]})},50)}
stop(){setTimeout(()=>this.onend&&this.onend(),30)} abort(){}};
Object.defineProperty(window,"speechSynthesis",{value:{speak(){},cancel(){}},configurable:true});window.SpeechSynthesisUtterance=function(t){this.t=t};
"""
def owed(pg): return pg.evaluate("state.owed.filter(o=>o.splitId).map(o=>[o.person,o.amount])")
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in (1100, 390):
        pg = b.new_page(viewport={"width": w, "height": 900})
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script(FAKE)
        pg.goto(URL); pg.wait_for_timeout(300); pg.click("[data-act=demo]"); pg.wait_for_timeout(500)
        n0 = pg.evaluate("state.tx.length"); o0 = pg.evaluate("state.owed.length")
        # --- equal
        pg.fill("#qa", "900"); pg.fill("#qn", "dinner")
        pg.click("[data-act=spktog][data-ctx=q]")
        pg.fill(".spk-name[data-ctx=q]", "Rahul"); pg.keyboard.press("Enter")
        pg.fill(".spk-name[data-ctx=q]", "Meera"); pg.keyboard.press("Enter")
        assert pg.locator(".spk-chip").count() == 2, "chips"
        assert "300" in pg.inner_text(".spk[data-ctx=q] [data-sum]"), pg.inner_text(".spk[data-ctx=q] [data-sum]")
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), "overflow %d" % w
        pg.screenshot(path="/tmp/split_q_%d.png" % w)
        pg.click("form.quick .qbtn"); pg.wait_for_timeout(300)
        assert pg.evaluate("state.tx.length") == n0 + 1
        assert pg.evaluate("state.tx[state.tx.length-1].amount") == 30000 or pg.evaluate("state.tx.some(t=>t.splitId&&t.amount===30000)")
        assert sorted(owed(pg)) == [["Meera", 30000], ["Rahul", 30000]], owed(pg)
        assert pg.locator(".spk-body").count() == 0, "picker closes after save"
        # undo removes all
        pg.click("#toast button") if pg.locator("#toast button").count() else None
        pg.wait_for_timeout(300)
        assert pg.evaluate("state.owed.length") == o0, "undo"
        # --- percent
        pg.fill("#qa", "1000"); pg.fill("#qn", "movie")
        pg.click("[data-act=spktog][data-ctx=q]")
        pg.fill(".spk-name[data-ctx=q]", "Rahul"); pg.keyboard.press("Enter")
        pg.click("[data-act=spkmode][data-m=percent]")
        pg.fill("[data-spv=Rahul]", "25")
        assert "250" in pg.inner_text(".spk[data-ctx=q] [data-share=Rahul]").replace(",", "")
        assert "750" in pg.inner_text(".spk[data-ctx=q] [data-you]").replace(",", "")
        pg.fill("[data-spv=Rahul]", "130")
        assert "100%" in pg.inner_text(".spk[data-ctx=q] [data-sum]")
        pg.click("form.quick .qbtn"); pg.wait_for_timeout(200)
        assert pg.evaluate("state.owed.length") == o0, "blocked on bad percent"
        pg.fill("[data-spv=Rahul]", "25")
        pg.click("form.quick .qbtn"); pg.wait_for_timeout(300)
        assert ["Rahul", 25000] in owed(pg), owed(pg)
        # --- amounts
        pg.fill("#qa", "500"); pg.click("[data-act=spktog][data-ctx=q]")
        pg.fill(".spk-name[data-ctx=q]", "Meera"); pg.keyboard.press("Enter")
        pg.click("[data-act=spkmode][data-m=amount]"); pg.fill("[data-spv=Meera]", "120")
        pg.click("form.quick .qbtn"); pg.wait_for_timeout(300)
        assert ["Meera", 12000] in owed(pg), owed(pg)
        # --- add form
        pg.click("[data-act=qmore]"); pg.wait_for_timeout(300)
        pg.fill("#f-amount", "600"); pg.fill("#f-note", "cab")
        pg.click("[data-act=spktog][data-ctx=m]")
        pg.fill(".spk-name[data-ctx=m]", "Sam"); pg.keyboard.press("Enter")
        pg.screenshot(path="/tmp/split_m_%d.png" % w)
        pg.click("#modal button.pri"); pg.wait_for_timeout(400)
        assert ["Sam", 30000] in owed(pg), owed(pg)
        # income hides the picker
        pg.click("[data-act=qmore]"); pg.wait_for_timeout(200)
        pg.click("[data-act=settype][data-t=income]")
        assert not pg.locator("#f-splitwrap").is_visible()
        pg.click("[data-act=close]"); pg.wait_for_timeout(200)
        # --- voice
        pg.click("#mic"); pg.wait_for_timeout(150); pg.evaluate("window.__rec.stop()"); pg.wait_for_timeout(400)
        assert pg.locator(".spk-chip").count() == 2, "voice filled the people"
        assert pg.input_value("#qa") == "900"
        pg.click("form.quick .qbtn"); pg.wait_for_timeout(300)
        assert ["Rahul", 30000] in owed(pg) and ["Meera", 30000] in owed(pg)
        # multi voice
        pg.evaluate("window.__said='300 petrol and 900 lunch split with rahul'")
        pg.click("#mic"); pg.wait_for_timeout(150); pg.evaluate("window.__rec.stop()"); pg.wait_for_timeout(400)
        assert "split with Rahul" in pg.inner_text(".vrow >> nth=1") and "split with" not in pg.inner_text(".vrow >> nth=0")
        n1 = pg.evaluate("state.owed.length")
        pg.click("[data-act=voicesave]"); pg.wait_for_timeout(300)
        assert pg.evaluate("state.owed.length") == n1 + 1, "only lunch split with rahul"
        pg.close()
print("ERRORS:", errs)
sys.exit(1 if errs else 0)
