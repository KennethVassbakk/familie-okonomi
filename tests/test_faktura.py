# Krever pdf.js lokalt (npm i pdfjs-dist@3.11.174 i ../pdfjs) og en test-PDF (lages av testen hvis reportlab finnes)
import asyncio, os
from playwright.async_api import async_playwright
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
APP = (ROOT / 'index.html').as_uri()
PDFJS = Path(os.environ.get('PDFJS_DIR', '/home/claude/pdfjs/node_modules/pdfjs-dist/build'))
PDF = os.environ.get('FAKTURA_PDF', '/home/claude/testdata/kortfaktura.pdf')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        async def route(r):
            name = r.request.url.rsplit('/', 1)[-1]
            await r.fulfill(path=str(PDFJS / name), content_type='application/javascript')
        await pg.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/**', route)
        await pg.goto(APP); await pg.wait_for_timeout(300)
        ev = pg.evaluate; w = lambda ms=300: pg.wait_for_timeout(ms); res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        await ev("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", 'import'); await w()
        await pg.set_input_files('#impFile', PDF); await pg.wait_for_timeout(2500)
        tx = await ev("ui.imp ? ui.imp.txs.map(t=>[t.date,t.name,t.amount,t.cat]) : null")
        check('fem kjøp funnet (innbetaling og sum hoppet over)', len(tx or []), 5)
        d = {t[1]: t for t in (tx or [])}
        check('Rema = Mat', d.get('REMA 1000 SENTRUM', [0,0,0,''])[3], 'Mat')
        check('Circle K = Transport', d.get('CIRCLE K MAJORSTUEN', [0,0,0,''])[3], 'Transport')
        check('tusenskille', d.get('H&M OSLO CITY', [0,0,0])[2], 1299)
        check('valuta: NOK-beløpet', [t[2] for t in (tx or []) if t[1].startswith('AMAZON')], [312.15])
        check('år fra i dag', d.get('KIWI 123 TORSHOV', [''])[0][:4] in ('2026','2025'), True)
        # konto per rad
        A = await ev("adults()[0].id")
        await pg.select_option('[data-impwho="0"]', A); await w(100)
        await pg.click('[data-act=impDo]'); await w()
        got = await ev("S.expenses.filter(e=>e.ref&&e.ref.includes('|')).slice(-5).map(e=>[e.owner,e.payer])")
        check('første rad privat', got.count([A, 'f']) >= 1, True)
        check('resten felles', got.count(['f', 'f']) >= 4, True)
        # CSV: kortbetaling i kontoutskrift ikke valgt
        await ev("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", 'import'); await w()
        await ev("()=>{impSetup('Dato;Forklaring;Beløp\\n01.12.2026;REMA 1000;-300,00\\n15.12.2026;Kredittkort Bank Norwegian;-12000,00',undefined);render();}"); await w()
        check('kortbetaling ikke valgt', await ev("ui.imp.txs.map(t=>[t.cat,t.on])"), [['Kredittkort', False], ['Mat', True]])
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
