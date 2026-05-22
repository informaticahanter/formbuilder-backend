const fs = require('fs');
const path = require('path');

const baseDir = 'c:/Users/CENTRAL/Documents/formbuilder/formbuilder-backend';
const foldersToScan = ['routes', 'controllers', 'middleware'];

function scanDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      scanDir(fullPath);
    } else if (file.endsWith('.js')) {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (content.includes('req.user.empresaId')) {
        console.log(`🔍 Found "req.user.empresaId" in file: ${fullPath}`);
        // Find line numbers
        const lines = content.split('\n');
        lines.forEach((line, idx) => {
          if (line.includes('req.user.empresaId')) {
            console.log(`  Line ${idx + 1}: ${line.trim()}`);
          }
        });
      }
    }
  }
}

foldersToScan.forEach(folder => {
  const dirPath = path.join(baseDir, folder);
  if (fs.existsSync(dirPath)) {
    scanDir(dirPath);
  }
});
console.log('✅ Scan finished.');
