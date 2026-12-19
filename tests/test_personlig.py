import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        ev = pg.evaluate; res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        a = await ev("adults()[0].id")
        left = lambda s='a': ev(f"Math.round(calc(curMonth(),'{s}').left)".replace("'a'", f"'{a}'") if s=='a' else f"Math.round(calc(curMonth(),'{s}').left)")
        # felles utgift fra felleskonto påvirker ikke den voksne
        b0 = await left(); await ev("()=>{S.expenses.push({id:'x1',owner:'f',payer:'f',amount:8000,date:today(),name:'Felles',category:'Bolig',kid:''});save();}")
        check('felles fra felleskonto: uendret for voksen', await left() - b0, 0)
        # overføring til felles trekkes fra den voksne
        b0 = await left(); await ev("a=>{S.transfers.push({id:'x2',owner:a,to:'f',amount:1000,date:today(),name:'',rep:'',src:'',skip:[]});save();}", a)
        check('overføring trekkes fra voksen', b0 - await left(), 1000)
        # felles utgift betalt av den voksne selv trekkes fra
        b0 = await left(); await ev("a=>{S.expenses.push({id:'x3',owner:'f',payer:a,amount:300,date:today(),name:'Lagt ut',category:'Mat',kid:''});save();}", a)
        check('felles betalt selv trekkes fra', b0 - await left(), 300)
        # egen utgift trekkes fra
        b0 = await left(); await ev("a=>{S.expenses.push({id:'x4',owner:a,payer:'f',amount:200,date:today(),name:'Eget',category:'Fritid',kid:''});save();}", a)
        check('egen utgift trekkes fra', b0 - await left(), 200)
        # Alle = voksne + felles
        check('alle = voksne + felles', await ev("(()=>{const m=curMonth();return Math.round(calc(m,'all').left)-Math.round(calc(m,'f').left+adults().reduce((s,p)=>s+calc(m,p.id).left,0))})()"), 0)
        # prosent av bidrag summerer til 100
        check('prosent 100', await ev("Math.round(adults().reduce((s,p)=>s+calc(curMonth(),p.id).toutPct,0)*100)"), 100)
        # regninger: felles fra felleskonto vises ikke for den voksne, men under Felles
        await ev("()=>{S.fixed.push({id:'b1',name:'Husleie',owner:'f',payer:'f',amount:5000,freq:'m',due:28,category:'Bolig',paid:[],kid:'',actual:{},est:''},{id:'b2',name:'Strøm',owner:'f',payer:adults()[0].id,amount:900,freq:'m',due:28,category:'Strøm',paid:[],kid:'',actual:{},est:''});Object.assign(S,normalize(S));}")
        check('regninger voksen', await ev("a=>bills(curMonth(),a).map(b=>b.it.id).filter(i=>i==='b1'||i==='b2')", a), ['b2'])
        check('regninger felles', await ev("bills(curMonth(),'f').map(b=>b.it.id).filter(i=>i==='b1'||i==='b2')"), ['b1'])
        # visning
        await ev("render()"); await pg.click(f'[data-scope={a}]'); await pg.wait_for_timeout(300)
        check('tekst', 'Til felles' in await pg.inner_text('.hero'), True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
