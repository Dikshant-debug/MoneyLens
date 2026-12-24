"""Playwright smoke test for the feature screens. Run: python3 tests/e2e_features.py [url]"""
import sys, json, os
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "file://" + os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "index.html"))
errs = []
def tab(pg, k): pg.click(f"#tabs [data-k={k}]"); pg.wait_for_timeout(150)
def sub(pg, g, k): pg.click(f"[data-act=sub][data-g={g}][data-k={k}]"); pg.wait_for_timeout(150)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1100, "height": 1000})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(URL); pg.wait_for_timeout(300)
    pg.click("[data-act=demo]"); pg.wait_for_timeout(400)
    assert pg.locator(".homecards .nw").count() == 1, "net worth card"
    # set balances
    pg.click("[data-act=setbal]"); pg.fill("input[name=b2]", "25000"); pg.click("#modal .btn.pri"); pg.wait_for_timeout(200)
    assert "₹" in pg.inner_text(".nw"), "nw text"
    print("NW:", pg.inner_text(".nw").replace("\n", " | ")[:120])
    # plan tabs
    tab(pg, "plan")
    for k in ["goals", "bills", "owed", "budgets"]: sub(pg, "plan", k)
    sub(pg, "plan", "goals"); pg.click("[data-act=goalnew]")
    pg.fill("input[name=name]", "Laptop"); pg.fill("input[name=target]", "60000")
    pg.fill("input[name=deadline]", "2027-06-30"); pg.click("#modal .btn.pri"); pg.wait_for_timeout(200)
    assert "Laptop" in pg.inner_text("#main")
    pg.click("[data-act=goaladd]"); pg.fill("input[name=amount]", "6000"); pg.click("#modal .btn.pri"); pg.wait_for_timeout(300)
    print("GOAL:", pg.inner_text(".goal").replace("\n", " | ")[:200])
    assert "10%" in pg.inner_text(".goal")
    # bill
    sub(pg, "plan", "bills"); pg.click("[data-act=billnew]")
    pg.fill("input[name=name]", "Credit card due"); pg.fill("input[name=amount]", "4200")
    pg.click("#modal .btn.pri"); pg.wait_for_timeout(200)
    assert "Credit card due" in pg.inner_text("#main")
    n_before = pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).tx.length")
    pg.click("[data-act=billpay]"); pg.wait_for_timeout(200)
    assert pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).tx.length") == n_before + 1
    # owed
    sub(pg, "plan", "owed"); pg.click("[data-act=owednew]")
    pg.fill("input[name=person]", "Rahul"); pg.fill("input[name=amount]", "800"); pg.click("#modal .btn.pri"); pg.wait_for_timeout(200)
    assert "Rahul" in pg.inner_text("#main")
    pg.click("[data-act=owedsettle]"); pg.wait_for_timeout(200); pg.click("#modal .btn.pri"); pg.wait_for_timeout(200)
    # impulse via quick add
    tab(pg, "dash")
    pg.fill("#qa", "199"); pg.fill("#qn", "chai"); pg.check(".qimp input"); pg.click(".qbtn"); pg.wait_for_timeout(300)
    assert pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).tx.some(t=>t.tag==='impulse')"), "impulse tag saved"
    # insights
    tab(pg, "insights")
    assert "impulse tracker" in pg.inner_text("#main").lower()
    sub(pg, "ins", "calendar")
    assert pg.locator(".hday[data-d]").count() >= 28
    pg.locator(".hday.l1,.hday.l2,.hday.l3,.hday.l4").first.click(); pg.wait_for_timeout(250)
    assert "only" in pg.inner_text("#main"), "day filter banner"
    pg.click("[data-act=clearday]")
    tab(pg, "insights"); sub(pg, "ins", "badges")
    assert "badges" in pg.inner_text("#main").lower() and "challenge" in pg.inner_text("#main").lower()
    sub(pg, "ins", "year")
    assert "month by month" in pg.inner_text("#main").lower()
    # data tab cards
    tab(pg, "data")
    assert "cloud sync" in pg.inner_text("#main").lower() and "evening reminder" in pg.inner_text("#main").lower()
    # tx form tag + edit
    pg.click(".fab"); pg.fill("#f-amount", "75"); pg.fill("#f-note", "movie"); pg.click(".tagseg label:has-text('planned')")
    pg.click("#modal .btn.pri"); pg.wait_for_timeout(250)
    assert pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).tx.some(t=>t.tag==='planned' && t.note==='movie')")
    # --- shortcuts, learn, voice ---
    tab(pg, "dash")
    pg.click("[data-act=tplnew]"); pg.fill("#modal input[name=label]", "Chai"); pg.fill("#modal input[name=amount]", "20")
    pg.select_option("#modal select[name=category]", "Food & Dining"); pg.click("#modal .btn.pri"); pg.wait_for_timeout(250)
    assert "Chai" in pg.inner_text("#qshort")
    n0 = pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).tx.length")
    pg.click("[data-act=usetpl]"); pg.wait_for_timeout(250)
    assert pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).tx.length") == n0 + 1
    pg.click("#toast [data-act=undo]"); pg.wait_for_timeout(200)
    assert pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).tx.length") == n0
    # learn: type an unknown merchant, pick a chip -> rule added, next guess works
    pg.fill("#qa", "250"); pg.fill("#qn", "Zorbaz grill"); pg.click("#qchips .chip2[data-n='Food & Dining']"); pg.click(".qbtn"); pg.wait_for_timeout(400)
    assert "zorbaz" in pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).rules['Food & Dining']")
    pg.fill("#qn", "zorbaz again"); pg.wait_for_timeout(200)
    assert "Food" in pg.inner_text("#qprev"), pg.inner_text("#qprev")
    # voice: simulate recogniser by calling the same code path
    pg.evaluate("applyVoice('spent 300 on petrol')"); pg.wait_for_timeout(200)
    assert pg.input_value("#qa") == "300" and pg.input_value("#qn") == "Petrol"
    assert "Transport" in pg.inner_text("#qprev")
    pg.evaluate("applyVoice('received 5000 salary')"); pg.wait_for_timeout(250)
    assert pg.input_value("#f-amount") == "5000"
    pg.click("#modal [data-act=close]")
    tab(pg, "data"); assert "shortcuts" in pg.inner_text("#main").lower()
    # --- forecast, report, search ---
    pg.evaluate("setAccountBalance('Bank', 150000); save()")
    tab(pg, "insights"); sub(pg, "ins", "forecast")
    assert "cash forecast" in pg.inner_text("#main").lower() and "how accurate" in pg.inner_text("#main").lower()
    pg.locator(".hit").nth(5).hover(); pg.wait_for_timeout(200)
    assert "Balance" in pg.inner_text("#tip")
    sub(pg, "ins", "report"); assert "where the money went" in pg.inner_text("#report").lower()
    pdf = pg.pdf(width="210mm", height="297mm", print_background=True)
    assert pdf[:4] == b"%PDF", "print produces a PDF"
    pg.keyboard.press("Escape")
    tab(pg, "dash"); pg.locator("body").click(position={"x": 5, "y": 300}); pg.keyboard.press("/"); pg.wait_for_timeout(200)
    pg.keyboard.type("laptop"); pg.wait_for_timeout(200)
    assert "Laptop" in pg.inner_text("#gres"), "search finds the goal"
    pg.click("#gres .gi:has-text('of ₹60,000')"); pg.wait_for_timeout(250)  # the goal row (the contribution tx also matches)
    assert "goals" in pg.inner_text(".subtabs .on").lower()
    # mobile
    pg.set_viewport_size({"width": 390, "height": 800})
    for k in ["dash", "plan", "insights", "data"]:
        tab(pg, k)
        w = pg.evaluate("document.documentElement.scrollWidth")
        assert w <= 392, f"horizontal overflow on {k}: {w}"
    tab(pg, "dash"); pg.screenshot(path="/tmp/ml_home_mobile.png", full_page=True)
    pg.set_viewport_size({"width": 1100, "height": 1000})
    tab(pg, "dash"); pg.screenshot(path="/tmp/ml_home.png", full_page=True)
    tab(pg, "plan"); sub(pg, "plan", "goals"); pg.screenshot(path="/tmp/ml_goals.png")
    tab(pg, "insights"); sub(pg, "ins", "calendar"); pg.screenshot(path="/tmp/ml_cal.png")
    sub(pg, "ins", "badges"); pg.screenshot(path="/tmp/ml_badges.png")
    # old v1 data survives: reload keeps state
    pg.reload(); pg.wait_for_timeout(300)
    assert pg.evaluate("JSON.parse(localStorage.getItem('moneylens.v1')).goals.length") == 1
    b.close()
print("ERRORS:", errs)
sys.exit(1 if errs else 0)
