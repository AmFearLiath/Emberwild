import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const base = 'F:/Emberwild';
const zipPath = 'F:/Emberwild/backups/vaelith_live_update_patch.zip';
const tempDir = 'F:/Emberwild/backups/temp_patch';

if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
fs.mkdirSync(tempDir, { recursive: true });

const files = [
  'server/vaelith-server.mjs',
  'src/core/save.js',
  'src/core/settings.js',
  'src/game/potions.js',
  'src/game/potionDrops.js',
  'src/ui/icons.js',
  'src/ui/hud/layout.js',
  'src/ui/hud/frame.js',
  'src/ui/hud/skillbar.js',
  'src/admin/modules/backupManager.js',
  'src/admin/modules/todoBoard.js',
  'src/admin/adminDashboard.js'
];

for (const f of files) {
  const src = path.join(base, f);
  const dst = path.join(tempDir, f);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  console.log('Included:', f);
}

if (!fs.existsSync(path.dirname(zipPath))) {
  fs.mkdirSync(path.dirname(zipPath), { recursive: true });
}
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

// Compress using PowerShell Compress-Archive
const psCommand = `Compress-Archive -Path "${tempDir}/*" -DestinationPath "${zipPath}" -Force`;
execSync(`powershell -NoProfile -Command "${psCommand}"`, { stdio: 'inherit' });

fs.rmSync(tempDir, { recursive: true, force: true });

const stat = fs.statSync(zipPath);
console.log(`\nSuccessfully generated: ${zipPath}`);
console.log(`Size: ${(stat.size / 1024).toFixed(1)} KB (${stat.size} bytes)`);

