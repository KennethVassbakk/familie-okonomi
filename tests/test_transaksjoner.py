import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        go = lambda t: pg.evaluate("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", t)
        w = lambda ms=300: pg.wait_for_timeout(ms); ev = pg.evaluate
        res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        cm = await ev("curMonth()")
        await ev("()=>{const m=curMonth(),a=adults()[0].id;S.transfers.push({id:'t1',owner:a,to:'f',amount:7000,date:m+'-02',name:'Til felles',rep:'',src:'',skip:[]});S.expenses.push({id:'e1',owner:'f',payer:'f',amount:450,date:m+'-03',name:'Butikk',category:'Mat',kid:''},{id:'e2',owner:a,payer:'f',amount:99,date:m+'-03',name:'Egen',category:'Fritid',kid:''});save();}")
        L = "txList(curMonth())"
        check('overføring med fra/til', await ev(f"(()=>{{const t={L}.find(x=>x.it.id==='t1');return [t.from.id,t.to.id,t.amount]}})()"), [await ev("adults()[0].id"), 'f', 7000])
        check('felles kjøp fra betaler', await ev(f"{L}.find(x=>x.it.id==='e1').from.id"), 'f')
        check('eget kjøp fra eier', await ev(f"{L}.find(x=>x.it.id==='e2').from.id"), await ev("adults()[0].id"))
        check('ingen fra andre måneder', await ev(f"{L}.every(t=>t.date.startsWith(curMonth()))"), True)
        check('uregistrert lån er planlagt', await ev(f"{L}.filter(t=>t.type==='loan').every(t=>t.planned)"), True)
        check('betalt regning ikke planlagt', await ev(f"(()=>{{const f=S.fixed.find(x=>x.due&&x.paid.includes(curMonth()));return !f||!{L}.find(t=>t.it.id===f.id).planned}})()"), True)

        await go('trans'); await w()
        check('Alle valgt', await ev("document.querySelector('[data-tacc=\"\"]').getAttribute('aria-pressed')"), 'true')
        await pg.click('[data-tacc=f]'); await w()
        # summene for felleskonto stemmer med listen
        s = await ev("""()=>{const L=txList(curMonth()).filter(t=>!t.planned&&(t.from.id==='f'||t.to.id==='f'));const inn=L.filter(t=>t.to.id==='f'&&t.from.id!=='f').reduce((s,t)=>s+t.amount,0),ut=L.filter(t=>t.from.id==='f'&&t.to.id!=='f').reduce((s,t)=>s+t.amount,0);return [inn,ut]}""")
        txt = await pg.inner_text('.card')
        check('sum inn vises', await ev("v=>kr(v)", s[0]) in txt, True)
        check('sum ut vises', await ev("v=>kr(v)", s[1]) in txt, True)
        check('overføring er +', '+' + await ev("kr(7000)") in await pg.inner_text('#main'), True)
        check('kjøp er −', '−' + await ev("kr(450)") in await pg.inner_text('#main'), True)
        check('eget kjøp ikke i felles', 'Egen' in await pg.inner_text('#main'), False)
        # trykk på en linje åpner riktig skjema
        await pg.click('[data-edit=transfer][data-id=t1]'); await w()
        check('åpner overføring', await ev("[sheetState.type, sheetState.id]"), ['transfer', 't1'])
        await ev("closeSheet()"); await w()
        # forrige måned
        await pg.click('[data-mstep="-1"]'); await w()
        check('forrige måned', 'Til felles' in await pg.inner_text('#main'), False)
        # Mer-siden har lenken
        await go('mer'); await w()
        check('i Mer', 'Transaksjoner' in await pg.inner_text('#main'), True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
