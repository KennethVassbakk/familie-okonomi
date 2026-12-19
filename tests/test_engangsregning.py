import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        ev = pg.evaluate; w = lambda ms=300: pg.wait_for_timeout(ms); res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        await ev("()=>{S.fixed.forEach(f=>f.due=0);S.loans.forEach(l=>l.due=0);save();render();}")
        # via Legg til-menyen
        await ev("()=>{const b=document.createElement('button');b.dataset.add='choose';document.body.appendChild(b);b.click();b.remove()}"); await w()
        await pg.click('[data-add=bill]'); await w()
        check('tittel', await ev("document.querySelector('.shead h3').textContent"), 'Ny regning')
        check('status ikke betalt', await ev("document.querySelector('#f_bill').value"), 'open')
        d = await ev("addMonth(curMonth(),1)+'-15'")
        await pg.fill('#f_amount', '2500'); await pg.fill('#f_name', 'Tannlege'); await pg.fill('#f_date', d); await pg.click('.sv'); await w()
        e = "S.expenses.find(x=>x.name==='Tannlege')"
        check('lagret som ubetalt', await ev(f"[{e}.bill,{e}.date]"), ['open', d])
        # vises i regninger neste måned, ikke denne
        check('ikke i denne måneden', await ev("bills(curMonth(),'all').some(b=>b.it.name==='Tannlege')"), False)
        check('i neste måned', await ev("bills(addMonth(curMonth(),1),'all').find(b=>b.it.name==='Tannlege')?.paid"), False)
        # planlagt i Transaksjoner
        check('planlagt i transaksjoner', await ev("txList(addMonth(curMonth(),1)).find(t=>t.title==='Tannlege').planned"), True)
        # hake av
        await ev("()=>{ui.month=addMonth(curMonth(),1);render();}"); await w()
        eid = await ev(f"{e}.id")
        await pg.click(f'[data-act=paybill][data-id="{eid}"]'); await w()
        check('betalt', await ev(f"{e}.bill"), 'paid')
        check('fortsatt i listen som betalt', await ev("bills(addMonth(curMonth(),1),'all').find(b=>b.it.name==='Tannlege')?.paid"), True)
        await pg.click('#toastundo'); await w()
        check('angre', await ev(f"{e}.bill"), 'open')
        # vanlig kjøp er ikke regning
        await ev("openForm('expense')"); await w()
        check('kjøp standard', await ev("document.querySelector('#f_bill').value"), '')
        check('kjøp-tittel', await ev("document.querySelector('.shead h3').textContent"), 'Nytt kjøp')
        await ev("closeSheet()"); await w()
        # Felles-regning fra felleskonto vises under Felles, ikke hos voksen
        check('scope', await ev("[bills(addMonth(curMonth(),1),'f').some(b=>b.it.name==='Tannlege'), bills(addMonth(curMonth(),1),adults()[0].id).some(b=>b.it.name==='Tannlege')]"), [True, False])
        check('normalisering', await ev("[normalize({...S,expenses:[{...S.expenses[0],bill:'tull'}]}).expenses[0].bill, normalize({...S,expenses:[{...S.expenses[0],bill:'open'}]}).expenses[0].bill]"), ['', 'open'])
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
