const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));
  page.on('request', request => console.log('REQ:', request.url()));
  page.on('response', response => console.log('RES:', response.url(), response.status()));
  try {
    await page.goto('http://localhost:5173', { waitUntil: 'load', timeout: 15000 });
  } catch (e) {
    console.log("GOTO ERROR:", e.message);
  }
  await browser.close();
})();
