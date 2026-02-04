/**
 * PDF Generator - Clean version without emoji encoding issues
 */

import PDFDocument from 'pdfkit';
import fs from 'fs';
import https from 'https';
import http from 'http';

async function downloadImageToBuffer(url) {
  return new Promise((resolve) => {
    if (!url || url.startsWith('data:')) {
      resolve(null);
      return;
    }

    const protocol = url.startsWith('https') ? https : http;
    const timeout = setTimeout(() => resolve(null), 8000);

    protocol
      .get(url, { timeout: 8000 }, (response) => {
        clearTimeout(timeout);
        if (response.statusCode !== 200) {
          if (response.statusCode === 301 || response.statusCode === 302) {
            downloadImageToBuffer(response.headers.location).then(resolve);
            return;
          }
          resolve(null);
          return;
        }
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => resolve(Buffer.concat(chunks)));
        response.on('error', () => resolve(null));
      })
      .on('error', () => {
        clearTimeout(timeout);
        resolve(null);
      });
  });
}

export async function generatePDF(profileData, outputPath) {
  console.log('Generating PDF...');

  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 50, bottom: 50, left: 50, right: 50 },
    bufferPages: true,
  });

  const stream = fs.createWriteStream(outputPath);
  doc.pipe(stream);

  const colors = {
    primary: '#0A66C2',
    secondary: '#666666',
    text: '#333333',
    light: '#f8fafc',
  };

  const addSection = (title) => {
    doc.moveDown(0.8);
    doc.fillColor(colors.primary).fontSize(16).font('Helvetica-Bold').text(title);
    doc.strokeColor(colors.primary).lineWidth(2)
       .moveTo(50, doc.y + 5).lineTo(545, doc.y + 5).stroke();
    doc.moveDown(0.6);
    doc.fillColor(colors.text).font('Helvetica').fontSize(11);
  };

  // === HEADER ===
  doc.fillColor(colors.primary).fontSize(28).font('Helvetica-Bold')
     .text('LinkedIn Profile Report', { align: 'center' });

  doc.moveDown(0.3);
  doc.fillColor(colors.secondary).fontSize(10).font('Helvetica')
     .text(`Generated: ${new Date().toLocaleString('fr-FR')}`, { align: 'center' });

  doc.moveDown(0.3);
  doc.fillColor('#0077b5').fontSize(9)
     .text(profileData.url, { align: 'center', link: profileData.url });

  doc.moveDown(1.5);

  // === PROFILE BOX ===
  const boxY = doc.y;
  doc.fillColor(colors.light).rect(50, boxY, 495, 130).fill();
  doc.strokeColor(colors.primary).lineWidth(1).rect(50, boxY, 495, 130).stroke();

  doc.y = boxY + 20;

  // Name
  doc.fillColor(colors.text).fontSize(26).font('Helvetica-Bold')
     .text(profileData.profile.name || 'LinkedIn Profile', 70, doc.y, { width: 455 });

  doc.moveDown(0.4);

  // Headline
  if (profileData.profile.headline) {
    doc.fillColor(colors.secondary).fontSize(14).font('Helvetica')
       .text(profileData.profile.headline, 70, doc.y, { width: 455 });
  }

  doc.moveDown(0.4);

  // Location
  if (profileData.profile.location) {
    doc.fillColor(colors.text).fontSize(11)
       .text('Location: ' + profileData.profile.location, 70, doc.y, { width: 455 });
  }

  // Connections & Followers
  const stats = [];
  if (profileData.profile.followers) stats.push(profileData.profile.followers + ' followers');
  if (profileData.profile.connections) stats.push(profileData.profile.connections + ' connections');
  if (stats.length > 0) {
    doc.moveDown(0.3);
    doc.fillColor(colors.secondary).fontSize(10)
       .text(stats.join('  |  '), 70, doc.y, { width: 455 });
  }

  doc.y = boxY + 145;
  doc.x = 50;

  // === ABOUT ===
  if (profileData.profile.about) {
    addSection('About');
    doc.fillColor(colors.text).fontSize(11).font('Helvetica')
       .text(profileData.profile.about, { align: 'justify', width: 495 });
  }

  // === EXPERIENCE ===
  if (profileData.experience && profileData.experience.length > 0) {
    addSection('Experience');

    profileData.experience.forEach((exp, i) => {
      if (i > 0) doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(12).fillColor(colors.text)
         .text(exp.title || 'Position');
      doc.font('Helvetica').fontSize(11).fillColor(colors.secondary);
      if (exp.company) doc.text(exp.company);
      if (exp.duration) doc.text(exp.duration);
      if (exp.description) {
        doc.moveDown(0.3).fillColor(colors.text).fontSize(10)
           .text(exp.description, { align: 'justify' });
      }
    });
  }

  // === EDUCATION ===
  if (profileData.education && profileData.education.length > 0) {
    addSection('Education');

    profileData.education.forEach((edu, i) => {
      if (i > 0) doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(12).fillColor(colors.text)
         .text(edu.school || 'School');
      doc.font('Helvetica').fontSize(11).fillColor(colors.secondary);
      if (edu.degree) doc.text(edu.degree);
      if (edu.dates) doc.text(edu.dates);
    });
  }

  // === LANGUAGES ===
  if (profileData.languages && profileData.languages.length > 0) {
    addSection('Languages');
    profileData.languages.forEach((lang) => {
      doc.font('Helvetica').fontSize(11).fillColor(colors.text).text('- ' + lang);
    });
  }

  // === ACTIVITY ===
  if (profileData.activity && profileData.activity.length > 0) {
    addSection('Recent Activity');
    profileData.activity.forEach((act, i) => {
      if (i > 0) doc.moveDown(0.3);
      doc.font('Helvetica').fontSize(10).fillColor(colors.text)
         .text('- ' + act.substring(0, 150) + (act.length > 150 ? '...' : ''));
      if (doc.y > 700) doc.addPage();
    });
  }

  // === POSTS ===
  if (profileData.posts && profileData.posts.length > 0) {
    addSection('Posts');
    profileData.posts.forEach((post, i) => {
      if (i > 0) doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(11).fillColor(colors.primary)
         .text(post.title || 'Post', { link: post.link || null });
      if (post.content) {
        doc.font('Helvetica').fontSize(10).fillColor(colors.text)
           .text(post.content.substring(0, 250) + '...');
      }
      if (doc.y > 700) doc.addPage();
    });
  }

  // === SCREENSHOTS ===
  if (profileData.screenshots && profileData.screenshots.length > 0) {
    const labels = {
      'linkedin_full': 'LinkedIn Profile Page',
      'duckduckgo_search': 'DuckDuckGo Search Results',
      'bing_search': 'Bing Search Results',
      'bing_images': 'Bing Image Search',
      'linkedin_direct': 'LinkedIn Page',
      'google_search': 'Google Search Results',
      'google_images': 'Google Image Search',
      'google_cache': 'Google Cache',
    };

    for (const screenshot of profileData.screenshots) {
      try {
        doc.addPage();
        doc.fillColor(colors.primary).fontSize(14).font('Helvetica-Bold')
           .text(labels[screenshot.name] || screenshot.name, { align: 'center' });
        doc.moveDown(0.5);

        const imgBuffer = Buffer.from(screenshot.data, 'base64');
        doc.image(imgBuffer, 50, doc.y, { fit: [495, 680], align: 'center' });
      } catch (e) {
        console.log('Screenshot error:', screenshot.name);
      }
    }
  }

  // === IMAGES ===
  if (profileData.images && profileData.images.length > 0) {
    if (doc.y > 500) doc.addPage();
    addSection('Found Images');

    let added = 0;
    for (const imgUrl of profileData.images) {
      if (added >= 4) break;
      try {
        const imgBuffer = await downloadImageToBuffer(imgUrl);
        if (imgBuffer && imgBuffer.length > 1000) {
          doc.image(imgBuffer, { fit: [180, 180], align: 'center' });
          doc.moveDown(0.5);
          added++;
          if (doc.y > 620) doc.addPage();
        }
      } catch (e) {}
    }
  }

  // === FOOTER ===
  const pageCount = doc.bufferedPageRange().count;
  for (let i = 0; i < pageCount; i++) {
    doc.switchToPage(i);
    doc.fontSize(8).fillColor(colors.secondary)
       .text(`LinkedIn Spy Report - Page ${i + 1}/${pageCount}`, 50, doc.page.height - 30,
             { align: 'center', width: 495 });
  }

  doc.end();

  return new Promise((resolve, reject) => {
    stream.on('finish', () => {
      console.log('PDF saved:', outputPath);
      resolve(outputPath);
    });
    stream.on('error', reject);
  });
}
