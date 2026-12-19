import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        w = lambda ms=300: pg.wait_for_timeout(ms); ev = pg.evaluate
        res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        # tre barn
        await ev("()=>{S.settings.people.push({id:'k2',name:'Barn 3',role:'child'});Object.assign(S,normalize(S));save();render();}")
        kids = await ev("children().map(p=>p.id)"); check('tre barn', len(kids), 3)

        async def new_expense(boxes):
            await ev("openForm('expense')"); await w()
            check('avkrysning vises', await ev("document.querySelectorAll('[data-k=kid] [data-kidbox]').length"), 3)
            for k in boxes: await pg.click(f'[data-k=kid] label:has(input[value={k}])')
            await pg.fill('#f_amount', '300'); await pg.fill('#f_name', 'Test-' + ('-'.join(boxes) or 'ingen')); await pg.click('.sv'); await w()
            return await ev("n=>S.expenses.find(e=>e.name===n).kid", 'Test-' + ('-'.join(boxes) or 'ingen'))
        check('ingen', await new_expense([]), '')
        check('ett barn', await new_expense(['k0']), 'k0')
        check('to barn', await new_expense(['k0', 'k2']), 'k0,k2')
        check('alle -> both', await new_expense(['k0', 'k1', 'k2']), 'both')

        # navn og fordeling
        check('navn to', await ev("kidName('k0,k2')"), await ev("pById('k0').name+' og '+pById('k2').name"))
        check('navn alle', await ev("kidName('both')"), 'Alle barna')

        # redigering viser riktige avkrysninger
        eid = await ev("S.expenses.find(e=>e.kid==='k0,k2').id")
        await ev("id=>openForm('expense',id)", eid); await w()
        check('avkrysset ved redigering', await ev("[...document.querySelectorAll('[data-k=kid] [data-kidbox]:checked')].map(x=>x.value)"), ['k0', 'k2'])
        await pg.click('[data-k=kid] label:has(input[value=k2])'); await pg.click('.sv'); await w()
        check('fjerne ett', await ev("id=>S.expenses.find(e=>e.id===id).kid", eid), 'k0')

        # sparing: skjult når eier er et barn, flere barn ellers
        await ev("openForm('saving','xbarn')"); await w()
        check('skjult for barnets konto', await ev("document.querySelector('[data-k=kid]').hidden"), True)
        await ev("closeSheet()"); await w()
        await ev("()=>{const s=S.savings.find(x=>x.id==='xbuf');s.kid='k1,k2';save();}")
        check('kidAccounts', await ev("[kidAccounts('k1').some(x=>x.id==='xbuf'), kidAccounts('k0').some(x=>x.id==='xbuf')]"), [True, False])

        # normalisering
        check('normalisering', await ev("[normalize({...S,expenses:[{...S.expenses[0],kid:'0,2,tull'}]}).expenses[0].kid, normalize({...S,expenses:[{...S.expenses[0],kid:'both'}]}).expenses[0].kid, normalize({...S,expenses:[{...S.expenses[0],kid:1}]}).expenses[0].kid]"), ['k0,k2', 'both', 'k1'])

        # alle faner rendres uten feil
        for t in ['oversikt','forbruk','faste','sparing','rapport']:
            await ev("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", t); await w(150)
        await pg.screenshot(path='/tmp/v_kids_ov.png', full_page=True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
