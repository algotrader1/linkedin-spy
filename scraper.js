/**
 * LinkedIn Profile Scraper - Enhanced extraction
 * Extracts all visible text from LinkedIn even with auth popups
 */

import puppeteer from 'puppeteer';

const delay = (min, max) =>
  new Promise((resolve) =>
    setTimeout(resolve, Math.random() * (max - min) + min)
  );

export async function scrapeLinkedInProfile(profileUrl, onLog = console.log) {
  onLog('Lancement du navigateur...');

  const usernameMatch = profileUrl.match(/linkedin\.com\/in\/([^\/\?]+)/);
  if (!usernameMatch) {
    throw new Error('URL LinkedIn invalide');
  }
  const username = usernameMatch[1];

  const browser = await puppeteer.launch({
    headless: 'new',
    defaultViewport: { width: 1400, height: 1200 },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--lang=fr-FR',
    ],
  });

  const page = await browser.newPage();

  await page.setUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
  );

  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    window.chrome = { runtime: {} };
  });

  const profileData = {
    url: profileUrl,
    username,
    scrapedAt: new Date().toISOString(),
    profile: {
      name: '',
      headline: '',
      location: '',
      about: '',
      connections: '',
      followers: '',
    },
    experience: [],
    education: [],
    languages: [],
    activity: [],
    skills: [],
    screenshots: [],
  };

  try {
    // === LINKEDIN DIRECT - Main source ===
    onLog('Acces LinkedIn...');

    await page.goto(profileUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    await delay(2000, 3000);

    // Try to close cookie banner
    onLog('Fermeture popups...');
    try {
      await page.evaluate(() => {
        // Click accept cookies
        const acceptBtn = document.querySelector('button[action-type="ACCEPT"]') ||
                         document.querySelector('[data-tracking-control-name="cookies-policy-dialog-accept"]') ||
                         document.querySelector('button.artdeco-global-alert__action');
        if (acceptBtn) acceptBtn.click();
      });
      await delay(500, 1000);
    } catch (e) {}

    // Try to close login modal by clicking outside or X
    try {
      await page.evaluate(() => {
        // Close modal
        const closeBtn = document.querySelector('[data-tracking-control-name="public_profile_contextual-sign-in-modal_modal_dismiss"]') ||
                        document.querySelector('.modal__dismiss') ||
                        document.querySelector('[aria-label="Dismiss"]') ||
                        document.querySelector('.artdeco-modal__dismiss');
        if (closeBtn) closeBtn.click();

        // Or click backdrop
        const backdrop = document.querySelector('.modal-backdrop-rect');
        if (backdrop) backdrop.click();
      });
      await delay(500, 1000);
    } catch (e) {}

    // Scroll down to load more content
    onLog('Chargement du contenu...');
    for (let i = 0; i < 5; i++) {
      await page.evaluate((scrollY) => window.scrollTo(0, scrollY), i * 800);
      await delay(800, 1200);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await delay(500, 1000);

    // Take full page screenshot
    const screenshot1 = await page.screenshot({ fullPage: true, type: 'png' });
    profileData.screenshots.push({
      name: 'linkedin_full',
      data: screenshot1.toString('base64'),
    });

    // === EXTRACT ALL VISIBLE TEXT ===
    onLog('Extraction du texte...');

    const extractedData = await page.evaluate(() => {
      const data = {
        name: '',
        headline: '',
        location: '',
        about: '',
        followers: '',
        connections: '',
        experience: [],
        education: [],
        languages: [],
        activity: [],
        fullText: ''
      };

      // Get full page text for parsing
      data.fullText = document.body.innerText;

      // === NAME ===
      const nameSelectors = [
        'h1.top-card-layout__title',
        'h1.text-heading-xlarge',
        '.pv-text-details__left-panel h1',
        '.top-card__title',
        'h1'
      ];
      for (const sel of nameSelectors) {
        const el = document.querySelector(sel);
        if (el && el.innerText && el.innerText.length > 2 && el.innerText.length < 100) {
          data.name = el.innerText.trim();
          break;
        }
      }

      // === HEADLINE (title/profession) ===
      const headlineSelectors = [
        '.top-card-layout__headline',
        '.text-body-medium.break-words',
        '.top-card__subline-item--bullet',
        '.pv-text-details__left-panel .text-body-medium'
      ];
      for (const sel of headlineSelectors) {
        const el = document.querySelector(sel);
        if (el && el.innerText && el.innerText.length > 5) {
          data.headline = el.innerText.trim();
          break;
        }
      }

      // === LOCATION ===
      const locSelectors = [
        '.top-card-layout__first-subline',
        '.top-card__subline-item:not(.top-card__subline-item--bullet)',
        '.text-body-small.inline.t-black--light.break-words'
      ];
      for (const sel of locSelectors) {
        const el = document.querySelector(sel);
        if (el && el.innerText) {
          const text = el.innerText.trim();
          if (text.includes(',') || text.includes('France') || text.includes('Paris')) {
            data.location = text;
            break;
          }
        }
      }

      // === FOLLOWERS & CONNECTIONS from text ===
      const statsText = document.body.innerText;
      const follMatch = statsText.match(/(\d+[\s,.]?\d*)\s*(?:abonnés|followers)/i);
      const connMatch = statsText.match(/(\d+[\s,.]?\d*)\s*(?:relations|connections)/i);
      if (follMatch) data.followers = follMatch[1].replace(/\s/g, '');
      if (connMatch) data.connections = connMatch[1].replace(/\s/g, '');

      // === ABOUT section ===
      const aboutSection = document.querySelector('#about');
      if (aboutSection) {
        const container = aboutSection.closest('section') || aboutSection.parentElement?.parentElement;
        if (container) {
          const aboutText = container.innerText.replace(/^À propos\s*/i, '').replace(/^About\s*/i, '');
          data.about = aboutText.substring(0, 1000).trim();
        }
      }
      // Fallback: look for about text pattern
      if (!data.about) {
        const aboutMatch = statsText.match(/À propos\s+([\s\S]{20,800}?)(?=Activité|Expérience|Experience|Formation|Education|Langues|Languages)/i);
        if (aboutMatch) {
          data.about = aboutMatch[1].replace(/voir plus/gi, '').trim();
        }
      }

      // === EXPERIENCE ===
      const expSection = document.querySelector('#experience');
      if (expSection) {
        const container = expSection.closest('section') || expSection.parentElement?.parentElement;
        if (container) {
          const items = container.querySelectorAll('li');
          items.forEach((item, i) => {
            if (i < 5) {
              const title = item.querySelector('.t-bold span, [aria-hidden="true"]')?.innerText?.trim() || '';
              const company = item.querySelector('.t-normal span')?.innerText?.trim() || '';
              if (title || company) {
                data.experience.push({ title: title || company, company: company || '' });
              }
            }
          });
        }
      }
      // Fallback: parse from text
      if (data.experience.length === 0) {
        const expMatch = statsText.match(/(?:Expérience et formation|Experience)\s+([\s\S]{10,500}?)(?=Formation|Education|Langues|Languages|Compétences|Skills|Recommandations)/i);
        if (expMatch) {
          const lines = expMatch[1].split('\n').filter(l => l.trim().length > 3);
          lines.forEach((line, i) => {
            if (i < 5 && !line.includes('Voir toute') && !line.includes('S\'identifier')) {
              data.experience.push({ title: line.trim(), company: '' });
            }
          });
        }
      }

      // === EDUCATION ===
      const eduMatch = statsText.match(/(?:Formation|Education)\s+([\s\S]{10,300}?)(?=Langues|Languages|Compétences|Skills|Activité|Activity)/i);
      if (eduMatch) {
        const lines = eduMatch[1].split('\n').filter(l => l.trim().length > 3 && !l.includes('Voir'));
        lines.forEach((line, i) => {
          if (i < 3) {
            data.education.push({ school: line.trim(), degree: '' });
          }
        });
      }

      // === LANGUAGES ===
      const langMatch = statsText.match(/Langues\s+([\s\S]{10,300}?)(?=Compétences|Skills|Plus d'activités|Recommandations|$)/i);
      if (langMatch) {
        const langText = langMatch[1];
        const langs = langText.match(/(English|French|Français|Hebrew|German|Spanish|Italian|Portuguese|Arabic|Chinese|Japanese|Korean|Russian)[^\n]*/gi);
        if (langs) {
          langs.forEach(l => {
            data.languages.push(l.trim());
          });
        }
      }

      // === ACTIVITY (posts liked, shared) ===
      const activityMatch = statsText.match(/Activité\s+([\s\S]{10,800}?)(?=Expérience|Experience|Plus d'activités|Langues|$)/i);
      if (activityMatch) {
        const actText = activityMatch[1];
        const posts = actText.match(/(.{20,150}?)(?:Aimé par|Liked by|Partagé par|Shared by)/gi);
        if (posts) {
          posts.forEach((p, i) => {
            if (i < 5) {
              data.activity.push(p.replace(/Aimé par.*|Liked by.*/gi, '').trim());
            }
          });
        }
      }

      // Also get "Plus d'activités"
      const moreActivityMatch = statsText.match(/Plus d'activités de \w+\s+([\s\S]{10,500}?)(?=Afficher|$)/i);
      if (moreActivityMatch) {
        const lines = moreActivityMatch[1].split('\n').filter(l => l.trim().length > 20);
        lines.forEach((line, i) => {
          if (i < 5 && !data.activity.includes(line.trim())) {
            data.activity.push(line.trim().replace(/Aimé par.*/gi, ''));
          }
        });
      }

      return data;
    });

    // Update profile data
    if (extractedData.name) profileData.profile.name = extractedData.name;
    if (extractedData.headline) profileData.profile.headline = extractedData.headline;
    if (extractedData.location) profileData.profile.location = extractedData.location;
    if (extractedData.about) profileData.profile.about = extractedData.about;
    if (extractedData.followers) profileData.profile.followers = extractedData.followers;
    if (extractedData.connections) profileData.profile.connections = extractedData.connections;
    if (extractedData.experience?.length) profileData.experience = extractedData.experience;
    if (extractedData.education?.length) profileData.education = extractedData.education;
    if (extractedData.languages?.length) profileData.languages = extractedData.languages;
    if (extractedData.activity?.length) profileData.activity = extractedData.activity;

    // === BING SEARCH for additional info ===
    onLog('Recherche Bing complementaire...');

    try {
      const bingUrl = `https://www.bing.com/search?q=site%3Alinkedin.com%2Fin%2F${username}`;
      await page.goto(bingUrl, { waitUntil: 'networkidle2', timeout: 20000 });
      await delay(1500, 2000);

      const bingScreenshot = await page.screenshot({ type: 'png' });
      profileData.screenshots.push({
        name: 'bing_search',
        data: bingScreenshot.toString('base64'),
      });

      const bingData = await page.evaluate(() => {
        const result = {};
        const firstResult = document.querySelector('.b_algo');
        if (firstResult) {
          const titleEl = firstResult.querySelector('h2 a');
          if (titleEl) {
            const parts = titleEl.innerText.split(' - ');
            if (parts.length >= 2) result.headline = parts[1].replace(' | LinkedIn', '').trim();
          }
          const snippet = firstResult.querySelector('.b_caption p');
          if (snippet) result.snippet = snippet.innerText;
        }
        return result;
      });

      // Fill in missing data from Bing
      if (!profileData.profile.headline && bingData.headline) {
        profileData.profile.headline = bingData.headline;
      }
      if (!profileData.profile.about && bingData.snippet) {
        profileData.profile.about = bingData.snippet;
      }
    } catch (e) {
      onLog('Bing non disponible');
    }

    // === BING IMAGES ===
    onLog('Recherche images...');

    try {
      const searchName = profileData.profile.name || username.replace(/-/g, ' ');
      const bingImgUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(searchName + ' linkedin')}`;
      await page.goto(bingImgUrl, { waitUntil: 'networkidle2', timeout: 20000 });
      await delay(1000, 1500);

      const imgScreenshot = await page.screenshot({ type: 'png' });
      profileData.screenshots.push({
        name: 'bing_images',
        data: imgScreenshot.toString('base64'),
      });
    } catch (e) {}

    // Fallback name from username
    if (!profileData.profile.name) {
      profileData.profile.name = username.split('-')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ').replace(/\d+$/, '').trim();
    }

    onLog('Scraping termine!');

  } catch (error) {
    onLog(`Erreur: ${error.message}`);
    throw error;
  } finally {
    await browser.close();
  }

  return profileData;
}
