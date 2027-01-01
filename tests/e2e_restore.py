"""Restore backup through the real UI: file picker, confirm dialog, data still there after the sync window."""
import os, json, tempfile
from playwright.sync_api import sync_playwright
U="file://"+os.path.abspath(os.path.join(os.path.dirname(__file__),"..","index.html"))
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1100,"height":900})
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(U);pg.wait_for_timeout(300)
    pg.click("[data-act=demo]");pg.wait_for_timeout(500)
    n=pg.evaluate("state.tx.length");assert n>20,n
    backup=pg.evaluate("JSON.stringify(state)")
    path=os.path.join(tempfile.mkdtemp(),"moneylens-backup.json");open(path,"w").write(backup)
    # delete things after the backup, like a user who then regrets it
    pg.evaluate("removeTx(state.tx.slice(0,15).map(t=>t.id));save();render()")
    assert pg.evaluate("state.tx.length")==n-15
    pg.click("#tabs [data-k=data]");pg.wait_for_timeout(300)
    with pg.expect_file_chooser() as fc:
        pg.click("[data-act=restore]")
    el=fc.value.element
    assert el.get_attribute("accept") is None,"no accept filter (phones grey out .json files)"
    assert el.evaluate("e=>e.isConnected"),"picker must be attached to the page (iOS drops detached inputs)"
    fc.value.set_files(path);pg.wait_for_timeout(400)
    pg.click("#ask [data-ask=yes]");pg.wait_for_timeout(400)
    assert pg.evaluate("state.tx.length")==n,"restored"
    assert "Restored" in pg.inner_text("#toast"),pg.inner_text("#toast")
    pg.wait_for_timeout(4000)   # the old bug showed up a few seconds later
    assert pg.evaluate("state.tx.length")==n,"still there after waiting"
    pg.reload();pg.wait_for_timeout(500)
    assert pg.evaluate("state.tx.length")==n,"still there after reload"
    # a file that is not a backup is refused, data untouched
    bad=os.path.join(os.path.dirname(path),"x.json");open(bad,"w").write('{"hello":1}')
    pg.click("#tabs [data-k=data]");pg.wait_for_timeout(300)
    with pg.expect_file_chooser() as fc2: pg.click("[data-act=restore]")
    fc2.value.set_files(bad);pg.wait_for_timeout(400)
    assert pg.evaluate("state.tx.length")==n and "doesn't look like" in pg.inner_text("#toast")
    # a phone may hand over a renamed file with a BOM: .json.txt
    odd=os.path.join(os.path.dirname(path),"moneylens-backup.json.txt");open(odd,"w",encoding="utf-8-sig").write(backup)
    pg.evaluate("removeTx(state.tx.slice(0,10).map(t=>t.id));save();render()")
    pg.click("#tabs [data-k=data]");pg.wait_for_timeout(300)
    with pg.expect_file_chooser() as fc3: pg.click("[data-act=restore]")
    fc3.value.set_files(odd);pg.wait_for_timeout(400);pg.click("#ask [data-ask=yes]");pg.wait_for_timeout(400)
    assert pg.evaluate("state.tx.length")==n,"renamed .json.txt with BOM restores"
    # fallback for pickers that will not show the file: paste the text
    pg.evaluate("removeTx(state.tx.slice(0,12).map(t=>t.id));save();render()")
    pg.click("#tabs [data-k=data]");pg.wait_for_timeout(300)
    pg.click("[data-act=restorepaste]");pg.wait_for_timeout(300)
    pg.click("[data-act=restorepasteok]");assert "Paste your backup" in pg.inner_text("#toast")
    pg.fill("#bkpaste",backup);pg.click("[data-act=restorepasteok]");pg.wait_for_timeout(300)
    pg.click("#ask [data-ask=yes]");pg.wait_for_timeout(400)
    assert pg.evaluate("state.tx.length")==n,"paste restore"
    pg.click("#tabs [data-k=data]");pg.wait_for_timeout(300);pg.click("[data-act=restorepaste]");pg.fill("#bkpaste","not json");pg.click("[data-act=restorepasteok]");pg.wait_for_timeout(300)
    assert "doesn't look like" in pg.inner_text("#toast") and pg.evaluate("state.tx.length")==n
    # phone-width layout of the Backup card
    m=b.new_page(viewport={"width":390,"height":800});m.goto(U);m.wait_for_timeout(300);m.click("[data-act=demo]");m.wait_for_timeout(400)
    m.click("#tabs [data-k=data]");m.wait_for_timeout(300)
    assert m.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),"overflow on phone"
print("ERRORS:",errs)
