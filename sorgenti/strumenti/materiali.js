// Stampa in PDF le pagine preparate da materiali.py e fotografa le slide in WebP.
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const lavori = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = await chromium.launch();
  let errori = 0;
  await Promise.all([0, 1, 2].map(async w => {
    const pagina = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const tela = await browser.newPage();
    for (const l of lavori.filter((_, i) => i % 3 === w)) {
      await pagina.goto(l.html);
      await pagina.evaluate(() => document.fonts.ready);
      if (l.tipo !== 'slide') {
        await pagina.pdf({
          path: l.pdf, format: 'A4', printBackground: true, displayHeaderFooter: true, tagged: true,
          margin: { top: '18mm', bottom: '20mm', left: '18mm', right: '18mm' }, headerTemplate: '<span></span>',
          footerTemplate: '<div style="font:8pt sans-serif;color:#5A5A5A;width:100%;padding:0 18mm;display:flex;justify-content:space-between"><span>© 2026 Antonio Scaramuzzino. Tutti i diritti riservati.</span><span class="pageNumber"></span></div>',
        });
        continue;
      }
      await pagina.pdf({ path: l.pdf, width: '1600px', height: '900px', printBackground: true, tagged: true });
      const sezioni = await pagina.$$('section');
      for (const [i, s] of sezioni.entries()) {
        // il contenuto non deve uscire dalla slide né toccare il piè di pagina
        const fuori = await s.evaluate(n => {
          const piede = n.querySelector('footer').getBoundingClientRect().top;
          const r = n.getBoundingClientRect();
          return [...n.querySelectorAll('h1,p,li,td,img')].some(x => {
            const b = x.getBoundingClientRect();
            return !n.classList.contains('copertina') && (b.bottom > piede - 8 || b.right > r.right - 60 || b.top < r.top + 40);
          });
        });
        if (fuori) { errori++; console.error('testo fuori dalla slide:', l.pdf, i + 1); }
        const png = (await s.screenshot()).toString('base64');
        const webp = await tela.evaluate(async b => {
          const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode();
          const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
          c.getContext('2d').drawImage(im, 0, 0);
          return c.toDataURL('image/webp', 0.86).split(',')[1];
        }, png);
        fs.writeFileSync(`${l.slide}/${String(i + 1).padStart(2, '0')}.webp`, Buffer.from(webp, 'base64'));
      }
    }
  }));
  await browser.close();
  process.exit(errori ? 1 : 0);
})();
