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
        await ev("()=>{const a=adults();S.fixed.forEach(f=>f.due=0);S.loans.forEach(l=>l.due=0);S.fixed.push({id:'p1',name:'Mobil',owner:a[0].id,payer:'f',amount:399,freq:'m',due:27,category:'Abonnement',paid:[],kid:'',actual:{},est:''},{id:'p2',name:'Strøm',owner:'f',payer:a[1].id,amount:900,freq:'m',due:27,category:'Strøm',paid:[],kid:'',actual:{},est:''},{id:'p3',name:'Husleie',owner:'f',payer:'f',amount:5000,freq:'m',due:27,category:'Bolig',paid:[],kid:'',actual:{},est:''});S.loans.find(l=>l.id==='xbolig').due=27;S.payments=S.payments.filter(p=>!(p.loanId==='xbolig'&&p.date.startsWith(curMonth())));Object.assign(S,normalize(S));render();}")
        await pg.wait_for_timeout(300)
        pills = await ev("Object.fromEntries([...document.querySelectorAll('.bill')].map(b=>[b.querySelector('.bt span').textContent,b.querySelector('.pill').textContent]))")
        A = await ev("adults().map(p=>p.name)")
        check('personlig regning: eieren', pills.get('Mobil'), A[0])
        check('felles betalt av voksen: den voksne', pills.get('Strøm'), A[1])
        check('felles fra felleskonto: Felles', pills.get('Husleie'), 'Felles')
        check('lån fra lånekonto: Felles', pills.get('Boliglån'), 'Felles')
        check('farge per voksen', await ev("[...document.querySelectorAll('.bill')].find(b=>b.innerText.includes('Mobil')).querySelector('.pill').style.getPropertyValue('--c')"), await ev("ownerCol(adults()[0].id)"))
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
