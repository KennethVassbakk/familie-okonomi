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

        # Ny fast utgift via skjema med varierende beløp
        await ev("()=>{S.fixed.forEach(f=>f.due=0);S.loans.forEach(l=>l.due=0);save();render();}")
        await ev("openForm('fixed')"); await w()
        await pg.fill('#f_name', 'Kommunale avgifter'); await pg.fill('#f_amount', '1800'); await pg.select_option('#f_est', '1')
        await pg.fill('#f_due', '5'); await pg.select_option('#f_category', 'Bolig'); await pg.click('.sv'); await w()
        f = "S.fixed.find(x=>x.name==='Kommunale avgifter')"
        check('lagret som varierer', await ev(f"{f}.est"), '1')
        bill = await ev("()=>[...document.querySelectorAll('.bill')].map(x=>x.innerText.replace(/\\s+/g,' ')).find(t=>t.includes('Kommunale'))||''")
        check('regning viser ca.', 'ca. 1' in bill and '800' in bill, True)

        # Avhaking åpner beløpsskjema med anslaget markert
        fid = await ev(f"{f}.id")
        await pg.click(f'[data-act=paybill][data-id="{fid}"]'); await w()
        check('beløpsskjema åpent', await ev("!!document.querySelector('#actfrm')"), True)
        check('anslag forhåndsutfylt', await ev("n(document.querySelector('#f_actual').value)"), 1800)
        check('markert', await ev("document.activeElement.id"), 'f_actual')
        await pg.keyboard.type('1950'); await pg.click('#actfrm .sv'); await w()
        check('faktisk lagret', await ev(f"{f}.actual[curMonth()]"), 1950)
        check('merket betalt', await ev(f"{f}.paid.includes(curMonth())"), True)
        check('beregning bruker faktisk', await ev(f"perMonth({f},curMonth())"), 1950)
        check('neste måned bruker snitt', await ev(f"perMonth({f},addMonth(curMonth(),1))"), 1950)
        await pg.click('#toastundo'); await w()
        check('angre', await ev(f"[{f}.actual[curMonth()], {f}.paid.includes(curMonth())]"), [None, False])

        # Snitt av tre siste
        await ev(f"()=>{{const x={f};const m=curMonth();x.actual={{[addMonth(m,-4)]:9999,[addMonth(m,-3)]:1700,[addMonth(m,-2)]:1900,[addMonth(m,-1)]:2100}};save();}}")
        check('snitt tre siste', await ev(f"fixEst({f})"), 1900)
        check('tom verdi avvises', await ev(f"""async()=>{{openActual({f},curMonth());await new Promise(r=>setTimeout(r,200));document.querySelector('#f_actual').value='';document.querySelector('#actfrm').requestSubmit();return document.querySelector('#ferr').textContent}}"""), 'Skriv inn et beløp over 0.')
        await ev("closeSheet()"); await w()

        # Faste-listen
        await go('faste'); await w()
        txt = await pg.inner_text('#main')
        check('listen viser ca. og varierer', 'ca. 1' in txt and 'varierer' in txt, True)

        # Kvartalsvis: fordeles med snittet
        await ev(f"()=>{{const x={f};x.freq='q';x.dueMonth=Number(curMonth().slice(5));save();}}")
        check('kvartal fordeles', await ev(f"Math.round(perMonth({f},curMonth()))"), round(1900/3))

        # Fast igjen
        await ev(f"()=>{{const x={f};x.freq='m';x.est='';save();}}")
        check('fast bruker beløp', await ev(f"perMonth({f},curMonth())"), 1800)

        # Normalisering fra Sheets
        check('normalisering', await ev("""()=>{const r=normalize({...S,fixed:[{...S.fixed[0],est:1,actual:'{"2026-11":"2100","tull":5,"2026-10":0}'}]}).fixed[0];return [r.est,r.actual]}"""), ['1', {'2026-11': 2100}])

        for name, ok, got, want in res:
            print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
