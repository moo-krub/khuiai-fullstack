const fs = require('fs');

const content = fs.readFileSync('C:/Users/User/OneDrive/Desktop/khuiai/_next/static/chunks/app/layout-a8e592f3a44bbc4a__h2xh1l.js', 'utf8');

console.log('Layout JS length:', content.length);

// Extract strings or keywords
const keywords = ['Theme', 'theme', 'Provider', 'Athiti', 'Barlow', 'sidebar', 'Sidebar', 'discover', 'horoscope', 'leaderboard', 'creator', 'chat', 'coin', 'streak'];

keywords.forEach(kw => {
  const count = (content.match(new RegExp(kw, 'g')) || []).length;
  console.log(`Keyword '${kw}': ${count} occurrences`);
});

// Search for theme setup snippets
const themeIndex = content.indexOf('ThemeProvider') !== -1 ? content.indexOf('ThemeProvider') : content.indexOf('theme');
console.log('Sample context around theme:', content.substring(Math.max(0, themeIndex - 100), Math.min(content.length, themeIndex + 300)));
