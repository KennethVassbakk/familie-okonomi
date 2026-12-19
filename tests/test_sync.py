import asyncio, json
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
STORE = {'data': None}
async def handler(route):
    req = route.request
    hdr = {'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json'}
    if req.method == 'POST':
        body = json.loads(req.post_data); STORE['data'] = json.loads(json.dumps(body['data']))
        await route.fulfill(status=200, headers=hdr, body=json.dumps({'ok': True}))
    else:
        d = STORE['data'] or {}
        await route.fulfill(status=200, headers=hdr, body=json.dumps(d))
async def client(b, name):
    ctx = await b.new_context(viewport={'width':390,'height':844}); pg = await ctx.new_page()
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    await ctx.route('https://script.google.com/**', handler)
    await pg.goto(APP); await pg.wait_for_timeout(200)
    await pg.evaluate("()=>{const b=document.createElement('button');b.dataset.act='clearSample';document.body.appendChild(b);b.click();b.remove()}")
    return pg, errs
async def setsync(pg):
    await pg.evaluate("()=>{const b=document.createElement('button');b.dataset.tab='innst';document.body.appendChild(b);b.click();b.remove()}")
    await pg.fill('#setUrl','https://script.google.com/macros/s/x/exec'); await pg.dispatch_event('#setUrl','change')
    await pg.fill('#setTok','t'); await pg.dispatch_event('#setTok','change')
async def addexp(pg, name, amt):
    await pg.evaluate("()=>{const b=document.createElement('button');b.dataset.tab='forbruk';document.body.appendChild(b);b.click();b.remove()}")
    await pg.click('[data-add=expense] >> nth=0'); await pg.wait_for_timeout(250)
    await pg.fill('#f_amount', str(amt)); await pg.fill('#f_name', name); await pg.click('.sv'); await pg.wait_for_timeout(250)
async def names(pg): return sorted(await pg.evaluate("JSON.parse(localStorage.getItem('familieokonomi.v1')).expenses.map(e=>e.name)"))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        A, ea = await client(b,'A'); B, eb = await client(b,'B')
        await setsync(A); await A.click('[data-act=push]'); await A.wait_for_timeout(500)
        await setsync(B); await B.click('[data-act=pull]'); await B.wait_for_timeout(500)
        # concurrent edits: both offline-ish (autosync debounce 1.2s); A adds X, B adds Y
        await addexp(A, 'Fra A', 100); await addexp(B, 'Fra B', 200)
        await A.wait_for_timeout(2500); await B.wait_for_timeout(2500)
        print('store', sorted(e['name'] for e in STORE['data']['expenses']))
        # A pulls again
        await A.click('[data-nav=oversikt]'); await A.evaluate("()=>{const b=document.createElement('button');b.dataset.act='pull';document.body.appendChild(b);b.click();b.remove()}"); await A.wait_for_timeout(600)
        print('A', await names(A)); print('B', await names(B))
        # delete on A, propagate to B
        await A.evaluate("()=>{const b=document.createElement('button');b.dataset.tab='forbruk';document.body.appendChild(b);b.click();b.remove()}")
        await A.click('[data-edit=expense] >> nth=0'); await A.wait_for_timeout(250); await A.click('[data-act=delete]'); await A.wait_for_timeout(2500)
        await B.evaluate("()=>{const b=document.createElement('button');b.dataset.act='pull';document.body.appendChild(b);b.click();b.remove()}"); await B.wait_for_timeout(600)
        print('after delete A', await names(A), 'B', await names(B), 'store', sorted(e['name'] for e in STORE['data']['expenses']))
        # edit same item: B renames remaining
        print(ea, eb); await b.close()
asyncio.run(main())
