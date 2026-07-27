const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '../../public');
const srcDir = path.join(__dirname, '../../src');

function getAllFiles(dirPath, arrayOfFiles = []) {
  const files = fs.readdirSync(dirPath);

  files.forEach(file => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
    } else {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

console.log('--- PUBLIC ASSETS VERIFICATION ---');
const allPublicFiles = getAllFiles(publicDir);
console.log(`Total files found in public/: ${allPublicFiles.length}`);

let emptyFiles = [];
let suspiciousNames = [];
let svgErrors = [];

allPublicFiles.forEach(file => {
  const relPath = path.relative(publicDir, file).replace(/\\/g, '/');
  const stat = fs.statSync(file);

  if (stat.size === 0) {
    emptyFiles.push(relPath);
  }

  const filename = path.basename(file);
  if (filename.startsWith('-') || filename.startsWith('_')) {
    suspiciousNames.push(relPath);
  }

  if (filename.endsWith('.svg')) {
    try {
      const content = fs.readFileSync(file, 'utf8');
      if (!content.includes('<svg') || !content.includes('</svg>')) {
        svgErrors.push({ path: relPath, reason: 'Invalid SVG content (missing <svg> or </svg> tags)' });
      }
    } catch (err) {
      svgErrors.push({ path: relPath, reason: err.message });
    }
  }
});

console.log(`\nEmpty Files (0 bytes): ${emptyFiles.length}`);
emptyFiles.forEach(f => console.log(`  - ${f}`));

console.log(`\nSuspicious/Leading Special Char Filenames: ${suspiciousNames.length}`);
suspiciousNames.forEach(f => console.log(`  - ${f}`));

console.log(`\nSVG Errors: ${svgErrors.length}`);
svgErrors.forEach(f => console.log(`  - ${f.path}: ${f.reason}`));

// Search src/ for references to public assets
console.log('\n--- SRC PUBLIC ASSET REFERENCE CHECK ---');

function getAllSrcFiles(dirPath, arrayOfFiles = []) {
  if (!fs.existsSync(dirPath)) return arrayOfFiles;
  const files = fs.readdirSync(dirPath);

  files.forEach(file => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      arrayOfFiles = getAllSrcFiles(fullPath, arrayOfFiles);
    } else {
      if (/\.(tsx?|jsx?|css|html)$/.test(file)) {
        arrayOfFiles.push(fullPath);
      }
    }
  });

  return arrayOfFiles;
}

const srcFiles = getAllSrcFiles(srcDir);
const assetRegex = /\/(?:[a-zA-Z0-9_\-\/]+\.(?:png|jpg|jpeg|svg|gif|webp|ico))/g;
let missingReferencedAssets = new Set();
let totalReferences = 0;

srcFiles.forEach(sf => {
  const content = fs.readFileSync(sf, 'utf8');
  const matches = content.match(assetRegex) || [];
  matches.forEach(ref => {
    totalReferences++;
    // clean query params or leading slash
    const cleanRef = ref.split('?')[0].replace(/^\//, '');
    const actualPath = path.join(publicDir, cleanRef);
    if (!fs.existsSync(actualPath)) {
      missingReferencedAssets.add(`${ref} (referenced in ${path.relative(srcDir, sf)})`);
    }
  });
});

console.log(`Total image/asset string references matched in src/: ${totalReferences}`);
console.log(`Missing assets referenced in src/: ${missingReferencedAssets.size}`);
missingReferencedAssets.forEach(m => console.log(`  - MISSING: ${m}`));

