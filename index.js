#!/usr/bin/env node

/**
 * LinkedIn Spy - Profile Scraper with PDF Export
 *
 * Usage:
 *   npm run login          # First time: authenticate with LinkedIn
 *   npm run scrape <url>   # Scrape a profile and generate PDF
 *
 * Example:
 *   node index.js https://www.linkedin.com/in/satya-nadella/
 */

import { scrapeLinkedInProfile } from './scraper.js';
import { generatePDF } from './pdf-generator.js';
import { program } from 'commander';
import ora from 'ora';
import chalk from 'chalk';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Ensure output directory exists
const OUTPUT_DIR = path.join(__dirname, 'reports');
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

program
  .name('linkedin-spy')
  .description('Scrape LinkedIn profiles and generate PDF reports')
  .version('1.0.0')
  .argument('[url]', 'LinkedIn profile URL to scrape')
  .option('-o, --output <filename>', 'Output PDF filename')
  .option('--json', 'Also save raw JSON data')
  .parse();

const options = program.opts();
const profileUrl = program.args[0];

async function main() {
  console.log(chalk.blue('\n╔════════════════════════════════════════╗'));
  console.log(chalk.blue('║') + chalk.white.bold('       🔍 LinkedIn Spy v1.0.0          ') + chalk.blue('║'));
  console.log(chalk.blue('╚════════════════════════════════════════╝\n'));

  if (!profileUrl) {
    console.log(chalk.yellow('Usage:'));
    console.log('  1. First time, run: ' + chalk.cyan('npm run login'));
    console.log('  2. Then scrape:     ' + chalk.cyan('npm run scrape <linkedin-url>\n'));
    console.log(chalk.yellow('Example:'));
    console.log(chalk.gray('  node index.js https://www.linkedin.com/in/satya-nadella/\n'));

    // Check if cookies exist
    const cookiesPath = path.join(__dirname, 'cookies.json');
    if (!fs.existsSync(cookiesPath)) {
      console.log(chalk.red('⚠️  No session found. Please run "npm run login" first.\n'));
    } else {
      console.log(chalk.green('✓ Session found. Ready to scrape!\n'));
    }
    return;
  }

  // Validate URL
  if (!profileUrl.includes('linkedin.com/in/')) {
    console.log(chalk.red('❌ Invalid URL. Please provide a LinkedIn profile URL.'));
    console.log(chalk.gray('   Example: https://www.linkedin.com/in/username/\n'));
    return;
  }

  // Extract username for filename
  const usernameMatch = profileUrl.match(/linkedin\.com\/in\/([^\/\?]+)/);
  const username = usernameMatch ? usernameMatch[1] : 'profile';
  const timestamp = new Date().toISOString().slice(0, 10);
  const outputFilename = options.output || `${username}_${timestamp}.pdf`;
  const outputPath = path.join(OUTPUT_DIR, outputFilename);

  const spinner = ora();

  try {
    // Scrape profile
    spinner.start(chalk.blue('Scraping LinkedIn profile...'));
    const profileData = await scrapeLinkedInProfile(profileUrl);
    spinner.succeed(chalk.green('Profile scraped successfully!'));

    // Display summary
    console.log('\n' + chalk.white.bold('Profile Summary:'));
    console.log(chalk.gray('─'.repeat(40)));
    console.log(`  Name:        ${chalk.cyan(profileData.profile.name || 'N/A')}`);
    console.log(`  Headline:    ${chalk.gray(profileData.profile.headline?.substring(0, 50) || 'N/A')}...`);
    console.log(`  Location:    ${profileData.profile.location || 'N/A'}`);
    console.log(`  Experience:  ${profileData.experience?.length || 0} positions`);
    console.log(`  Education:   ${profileData.education?.length || 0} entries`);
    console.log(`  Skills:      ${profileData.skills?.length || 0} skills`);
    console.log(`  Posts:       ${profileData.posts?.length || 0} recent posts`);
    console.log(`  Activity:    ${profileData.activity?.length || 0} recent activities`);
    console.log(chalk.gray('─'.repeat(40)) + '\n');

    // Save JSON if requested
    if (options.json) {
      const jsonPath = outputPath.replace('.pdf', '.json');
      fs.writeFileSync(jsonPath, JSON.stringify(profileData, null, 2));
      console.log(chalk.gray(`  JSON saved to: ${jsonPath}`));
    }

    // Generate PDF
    spinner.start(chalk.blue('Generating PDF report...'));
    await generatePDF(profileData, outputPath);
    spinner.succeed(chalk.green('PDF report generated!'));

    console.log('\n' + chalk.green.bold('✨ Done!'));
    console.log(chalk.white(`   Report saved to: ${chalk.cyan(outputPath)}\n`));

    // Open PDF on macOS
    if (process.platform === 'darwin') {
      const { exec } = await import('child_process');
      exec(`open "${outputPath}"`);
    }

  } catch (error) {
    spinner.fail(chalk.red('Error occurred'));
    console.error(chalk.red('\n❌ ' + error.message));

    if (error.message.includes('cookies') || error.message.includes('session')) {
      console.log(chalk.yellow('\n💡 Tip: Run "npm run login" to authenticate.\n'));
    }

    process.exit(1);
  }
}

main().catch(console.error);
