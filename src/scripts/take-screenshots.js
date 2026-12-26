import { chromium } from 'playwright';
import sharp from 'sharp';

async function takeScreenshots() {
  console.log('Using existing dev server on port 3000');

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });

  page.on('console', (msg) => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', (error) => console.log('PAGE ERROR:', error.message));

  const baseUrl = 'http://localhost:3000';
  const pages = [
    { path: '/', filename: 'home-screenshot' },
    { path: '/fridge', filename: 'fridge-screenshot' },
    { path: '/more-cowbell', filename: 'more-cowbell-screenshot' },
    { path: '/more-cowbell/room/los-pollos-hermanos', filename: 'room-screenshot', nickname: 'walter white' },
  ];

  for (const { path, filename, nickname } of pages) {
    console.log(`Taking screenshot of ${path}...`);
    await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle' });

    if (nickname) {
      await page.waitForSelector('#nickname');
      await page.fill('#nickname', nickname);
      await page.click('button[type="submit"]');
      await page.waitForTimeout(5000);
    } else {
      await page.waitForTimeout(3000);
    }

    const fullScreenshotBuffer = await page.screenshot({ fullPage: true, type: 'png' });
    await sharp(fullScreenshotBuffer).webp({ quality: 90 }).toFile(`public/${filename}-full.webp`);

    const croppedScreenshotBuffer = await page.screenshot({
      fullPage: false,
      clip: { x: 0, y: 0, width: 1200, height: 630 },
      type: 'png',
    });
    await sharp(croppedScreenshotBuffer).webp({ quality: 90 }).toFile(`public/${filename}.webp`);

    if (filename === 'home-screenshot') {
      await sharp(croppedScreenshotBuffer).webp({ quality: 90 }).toFile('public/og-image.webp');
    }

    console.log(`Saved ${filename}.webp (both full and cropped)`);
  }

  await browser.close();
  console.log('All screenshots taken!');
}

takeScreenshots().catch(console.error);
