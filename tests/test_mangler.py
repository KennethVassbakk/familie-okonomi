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
        go = lambda t: ev("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", t)
        A = await ev("adults()[0].id")

        # 1. Overføringer: kvartal, gjentas til, ikke etterfylling
        await ev("a=>{S.transfers=[];const m=addMonth(curMonth(),-9);S.transfers.push({id:'q',owner:a,to:'f',amount:3000,date:m+'-10',name:'Kvartal',rep:'q',end:'',repFrom:'',src:'',skip:[]});Object.assign(S,normalize(S));render();}", A)
        check('kvartal: hver 3. mnd', await ev("S.transfers.filter(t=>t.src==='q').map(t=>t.date.slice(0,7))"), await ev("[addMonth(curMonth(),-6),addMonth(curMonth(),-3),curMonth()]"))
        await ev("a=>{S.transfers=[];const m=addMonth(curMonth(),-5);S.transfers.push({id:'e',owner:a,to:'f',amount:100,date:m+'-10',name:'Til',rep:'m',end:addMonth(curMonth(),-3)+'-28',repFrom:'',src:'',skip:[]});Object.assign(S,normalize(S));render();}", A)
        check('stopper ved gjentas til', await ev("S.transfers.filter(t=>t.src==='e').length"), 2)
        await ev("a=>{S.transfers=[];const m=addMonth(curMonth(),-5);S.transfers.push({id:'r',owner:a,to:'f',amount:100,date:m+'-10',name:'Av',rep:'',end:'',repFrom:'',src:'',skip:[]});Object.assign(S,normalize(S));save();render();}", A)
        await ev("openForm('transfer','r')"); await w(); await pg.select_option('#f_rep','m'); await w(100)
        check('gjentas til vises', await ev("!document.querySelector('[data-k=end]').hidden"), True)
        await pg.click('.sv'); await w()
        check('på igjen: bare fra nå', await ev("S.transfers.filter(t=>t.src==='r').map(t=>t.date.slice(0,7))"), [await ev("curMonth()")])

        # 2. Inntekt som varierer
        await ev("a=>{S.income.push({id:'ov',name:'Overtid',owner:a,to:'',category:'Lønn',amount:3000,freq:'m',est:'1',actual:{},start:'',end:'',date:'',due:0,dueMonth:0});Object.assign(S,normalize(S));}", A)
        await go('inntekt'); await w()
        check('kort for varierer', 'Varierer' in await pg.inner_text('#main'), True)
        await pg.click('[data-act=incActual][data-id=ov]'); await w()
        await pg.fill('#f_actual','4200'); await pg.click('#actfrm .sv'); await w()
        check('faktisk registrert', await ev("S.income.find(i=>i.id==='ov').actual[curMonth()]"), 4200)
        check('beregning bruker faktisk', await ev("perMonth(S.income.find(i=>i.id==='ov'),curMonth())"), 4200)
        check('anslag neste mnd', await ev("perMonth(S.income.find(i=>i.id==='ov'),addMonth(curMonth(),1))"), 4200)
        check('ingen paid på inntekt', await ev("'paid' in S.income.find(i=>i.id==='ov')"), False)

        # 3. Lån: første betaling
        await ev("()=>{const l=S.loans.find(l=>l.id==='xbolig');l.start=addMonth(curMonth(),2)+'-01';S.payments=S.payments.filter(p=>p.loanId!=='xbolig'||!p.date.startsWith(curMonth()));l.due=15;save();}")
        check('ingen termin før start', await ev("loanMonthly(S.loans.find(l=>l.id==='xbolig'),curMonth())"), 0)
        check('termin fra start', await ev("loanMonthly(S.loans.find(l=>l.id==='xbolig'),addMonth(curMonth(),2))>0"), True)
        check('ikke i regninger før start', await ev("bills(curMonth(),'all').some(b=>b.it.id==='xbolig')"), False)
        check('ikke i transaksjoner før start', await ev("txList(curMonth()).some(t=>t.it.id==='xbolig')"), False)

        # 4. Helg -> neste virkedag
        check('lørdag -> mandag', await ev("workDay('2027-03',6)"), 8)
        check('søndag -> mandag', await ev("workDay('2027-03',7)"), 8)
        check('ukedag uendret', await ev("workDay('2027-03',10)"), 10)
        check('månedsslutt -> fredag før', await ev("workDay('2027-01',31)"), 29)

        # 5. Forfalte regninger
        await ev("()=>{const d=Number(today().slice(8));S.fixed.push({id:'late',name:'Strøm sen',owner:'f',payer:'f',amount:900,freq:'m',due:1,category:'Strøm',paid:[],kid:'',actual:{},est:'',dueMonth:0,start:'',end:''},{id:'prev',name:'Glemt',owner:'f',payer:'f',amount:500,freq:'m',due:28,category:'Annet',paid:[curMonth()],kid:'',actual:{},est:'',dueMonth:0,start:addMonth(curMonth(),-1)+'-01',end:''});Object.assign(S,normalize(S));}")
        await go('oversikt'); await w()
        warn = await ev("[...document.querySelectorAll('.billwarn')].map(x=>x.textContent).join(' | ')")
        late_expected = await ev("workDay(curMonth(),1) < Number(today().slice(8))")
        check('varsel denne mnd', ('Strøm sen' in warn) == late_expected, True)
        check('varsel forrige mnd', str(await ev("bills(addMonth(curMonth(),-1),'all').filter(b=>!b.paid).length")) + ' fra' in warn, True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
