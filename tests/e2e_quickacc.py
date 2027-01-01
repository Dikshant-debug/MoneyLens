"""Quick add and voice ask which account the money came from."""
import os
from playwright.sync_api import sync_playwright
U="file://"+os.path.abspath(os.path.join(os.path.dirname(__file__),"..","index.html"))
FAKE="""window.__said='';window.SpeechRecognition=class{start(){window.__rec=this;setTimeout(()=>{this.onresult({resultIndex:0,results:[Object.assign([{transcript:window.__said}],{isFinal:true})]})},40)}stop(){setTimeout(()=>this.onend&&this.onend(),30)}abort(){}};"""
errs=[]
def say(pg,t):
    pg.evaluate("t=>{window.__said=t}",t);pg.click("#mic");pg.wait_for_timeout(100);pg.evaluate("window.__rec.stop()");pg.wait_for_timeout(350)
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (1100,390):
        pg=b.new_page(viewport={"width":w,"height":900});pg.on("pageerror",lambda e:errs.append(str(e)));pg.add_init_script(FAKE)
        pg.goto(U);pg.wait_for_timeout(300);pg.click("[data-act=demo]");pg.wait_for_timeout(600)
        accs=pg.evaluate("state.accounts");assert len(accs)>=2,accs
        a1,a2=accs[0],accs[1]
        assert pg.locator("#qacc").count()==1,"picker shown"
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),"overflow %d"%w
        # 1. pick an account in Quick add
        pg.select_option("#qacc",a2);pg.fill("#qa","123");pg.fill("#qn","test chai");pg.press("#qn","Enter");pg.wait_for_timeout(400)
        t=pg.evaluate("state.tx.at(-1)");assert t["account"]==a2 and t["amount"]==12300,t
        assert a2 in pg.inner_text("#toast"),pg.inner_text("#toast")
        assert pg.evaluate("document.querySelector('#qacc').value")==a2,"remembers the last choice"
        # 2. voice: spoken account fills the picker, nothing opens, nothing saved until Add
        n=pg.evaluate("state.tx.length")
        say(pg,"spent 300 on petrol from "+a1)
        assert pg.locator("#modal form[data-form=tx]").count()==0,"stays in quick add"
        assert pg.evaluate("document.querySelector('#qacc').value")==a1 and pg.input_value("#qa")=="300"
        assert pg.evaluate("state.tx.length")==n
        pg.press("#qn","Enter");pg.wait_for_timeout(300)
        assert pg.evaluate("state.tx.at(-1).account")==a1
        # 3. voice, no account said: the picker's current choice is used
        pg.select_option("#qacc",a2);say(pg,"150 tea");pg.press("#qn","Enter");pg.wait_for_timeout(300)
        assert pg.evaluate("state.tx.at(-1).account")==a2
        # 4. several entries: one "Paid from" for the sheet, a spoken account still wins
        n=pg.evaluate("state.tx.length")
        say(pg,"300 petrol and 150 tea and 80 water from "+a1)
        assert pg.locator("#vacc").count()==1,"sheet has a Paid from picker"
        say_ok=pg.evaluate("voiceItems.every(i=>i.account===%s)"%repr(a1));assert say_ok
        pg.click("[data-act=close]");pg.wait_for_timeout(200)
        say(pg,"300 petrol and 150 tea")
        pg.select_option("#vacc",a2);pg.wait_for_timeout(200)
        assert pg.locator(".vrow").count()==2 and a2 in pg.inner_text(".vrow")
        pg.click("[data-act=voicesave]");pg.wait_for_timeout(400)
        last=pg.evaluate("state.tx.slice(-2).map(t=>t.account)");assert last==[a2,a2],last
        assert pg.evaluate("state.lastAccount")==a2
        # 5. one account only: no picker, quick add still works
        pg.evaluate("state.accounts=[state.accounts[0]];state.lastAccount='';save();render()");pg.wait_for_timeout(300)
        assert pg.locator("#qacc").count()==0
        pg.fill("#qa","10");pg.fill("#qn","x");pg.press("#qn","Enter");pg.wait_for_timeout(300)
        assert pg.evaluate("state.tx.at(-1).account")==a1
        pg.close()
print("ERRORS:",errs)
