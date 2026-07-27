const fs = require('fs');
const path = require('path');

const chunksDir = 'C:/Users/User/OneDrive/Desktop/khuiai/_next/static/chunks';
const files = fs.readdirSync(chunksDir).filter(f => f.endsWith('.js'));

const routes = new Set();
const providers = new Set();
const icons = new Set();

files.forEach(file => {
  const content = fs.readFileSync(path.join(chunksDir, file), 'utf8');

  // Find strings like "/discover", "/chat/", "/creator", "/profile", "/leaderboard", "/horoscope"
  const paths = content.match(/"\/(discover|chat|creator|profile|leaderboard|horoscope|auth|checkin|missions|coins)[^"]*"/g);
  if (paths) {
    paths.forEach(p => routes.add(p));
  }

  // Find Lucide icon usages or icon names
  const lucideIcons = content.match(/"Lucide[A-Za-z0-9]+"/g);
  if (lucideIcons) {
    lucideIcons.forEach(i => icons.add(i));
  }

  // Find provider strings
  const providerMatches = content.match(/"[A-Za-z0-9]+Provider"/g);
  if (providerMatches) {
    providerMatches.forEach(pr => providers.add(pr));
  }
});

console.log('Routes:', Array.from(routes));
console.log('Providers:', Array.from(providers));
console.log('Icons sample:', Array.from(icons).slice(0, 20));
