import asyncio, sys
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
CSV = "Dato;Forklaring;Rentedato;Ut fra konto;Inn på konto\n17.12.2026;*4321 15.12 NOK 389.50 REMA 1000 SENTRUM Kurs: 1.0000;17.12.2026;389,50;\n16.12.2026;Lønn;16.12.2026;;48 000,00\n15.12.2026;Varekjøp CIRCLE K MAJORSTUEN;15.12.2026;612,00;\n14.12.2026;NETFLIX.COM;14.12.2026;179,00;\n13.12.2026;SATS NORGE;13.12.2026;549,00;\n12.12.2026;Ukjent butikk AS;12.12.2026;250,00;\n"
open('/tmp/test.csv','w',encoding='cp1252').write(CSV)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name,vp,scheme in [('m',{'width':390,'height':844},'light'),('d',{'width':1280,'height':900},'light'),('md',{'width':390,'height':844},'dark')]:
            ctx = await b.new_context(viewport=vp, device_scale_factor=2 if name!='d' else 1, color_scheme=scheme)
            pg = await ctx.new_page()
            errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(APP); await pg.wait_for_timeout(300)
            await pg.screenshot(path=f'/tmp/v_{name}_over.png', full_page=True)
            if name=='md': print(name, errs); await ctx.close(); continue
            for t in ['kategorier','faste','inntekt','forbruk','lan','sparing','eiendeler','bidrag','aar','innst','import']:
                await pg.evaluate(f"document.querySelector('[data-tab={t}],[data-nav={t}]') ? null : null")
                await pg.evaluate("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", t)
                await pg.wait_for_timeout(120)
                if name=='m': await pg.screenshot(path=f'/tmp/v_{name}_{t}.png', full_page=True)
            # mer via nav
            if name=='m':
                await pg.click('nav [data-nav=mer]'); await pg.wait_for_timeout(100); await pg.screenshot(path='/tmp/v_m_mer.png')
                await pg.click('nav [data-nav=oversikt]'); await pg.wait_for_timeout(100)
                await pg.click('[data-act=paybill] >> nth=0'); await pg.wait_for_timeout(200)
                await pg.click('[data-add=choose]'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/v_m_choose.png')
                await pg.click('#scrim [data-add=fixed]'); await pg.wait_for_timeout(300)
                await pg.fill('#f_name','Test'); await pg.fill('#f_amount','1234,5'); await pg.select_option('#f_freq','y'); await pg.fill('#f_due','10')
                await pg.screenshot(path='/tmp/v_m_fixedform.png')
                await pg.click('.sv'); await pg.wait_for_timeout(300)
                # budget
                await pg.evaluate("()=>{const b=document.createElement('button');b.dataset.tab='kategorier';document.body.appendChild(b);b.click();b.remove()}")
                await pg.click('[data-budget=Bolig]'); await pg.wait_for_timeout(300); await pg.fill('#f_budget','5000'); await pg.click('#bfrm .sv'); await pg.wait_for_timeout(300)
                await pg.click('[data-act=suggestBudget]'); await pg.wait_for_timeout(200)
                # loan rate change
                await pg.evaluate("()=>{const b=document.createElement('button');b.dataset.tab='lan';document.body.appendChild(b);b.click();b.remove()}")
                await pg.click('[data-edit=loan] >> nth=0'); await pg.wait_for_timeout(300); await pg.fill('#f_rate','5,4'); await pg.click('.sv'); await pg.wait_for_timeout(300)
                # import
                await pg.evaluate("()=>{const b=document.createElement('button');b.dataset.tab='import';document.body.appendChild(b);b.click();b.remove()}")
                await pg.set_input_files('#impFile','/tmp/test.csv'); await pg.wait_for_timeout(500)
                await pg.screenshot(path='/tmp/v_m_import2.png', full_page=True)
                await pg.select_option('[data-impcat="0"]','Helse')
                await pg.click('[data-act=impDo]'); await pg.wait_for_timeout(400)
                await pg.screenshot(path='/tmp/v_m_afterimport.png')
                # bidrag equalize
                await pg.evaluate("()=>{const b=document.createElement('button');b.dataset.tab='bidrag';document.body.appendChild(b);b.click();b.remove()}")
                if await pg.query_selector('[data-act=equalize]'):
                    await pg.click('[data-act=equalize]'); await pg.wait_for_timeout(300); await pg.click('.sv'); await pg.wait_for_timeout(300)
                print('rules', await pg.evaluate("JSON.parse(localStorage.getItem('familieokonomi.v1')).settings.rules"))
                print('rates', await pg.evaluate("JSON.parse(localStorage.getItem('familieokonomi.v1')).loans[0].rates"))
            print(name, errs); await ctx.close()
        await b.close()
asyncio.run(main())
