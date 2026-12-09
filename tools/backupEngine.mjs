/**
 * Emberwild Automated Backup Engine.
 * Creates clean, versioned date-stamped ZIP snapshots of all game code, schemas,
 * blueprints, tools, and documentation.
 * Strictly excludes: assets/, downloads/, ASHFALL/, backups/, *.zip, .git/, and credentials.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKUPS_DIR = path.join(ROOT_DIR, 'backups');

// Excluded directories and patterns
const EXCLUDE_DIRS = new Set([
  'assets',
  'downloads',
  'ashfall',
  'ashfall-ultracode',
  'backups',
  '.git',
  '.gemini',
  '.vscode',
  'node_modules',
  'scratch',
]);

const EXCLUDE_EXTS = new Set([
  '.zip',
  '.tar',
  '.gz',
  '.rar',
  '.7z',
  '.glb',
  '.gltf',
  '.mp3',
  '.ogg',
  '.wav',
  '.mp4',
  '.webm',
  '.png',
  '.jpg',
  '.jpeg',
  '.exe',
  '.log',
  '.env',
]);

const SENSITIVE_PATTERNS = [
  /\.env/i,
  /id_rsa/i,
  /\.pem$/i,
  /\.key$/i,
  /credentials/i,
  /secret/i,
];

export class BackupEngine {
  constructor(rootDir = ROOT_DIR, backupsDir = BACKUPS_DIR) {
    this.rootDir = rootDir;
    this.backupsDir = backupsDir;
    this._ensureBackupsDir();
  }

  _ensureBackupsDir() {
    if (!fs.existsSync(this.backupsDir)) {
      fs.mkdirSync(this.backupsDir, { recursive: true });
    }
  }

  isExcluded(relPath) {
    const norm = relPath.replace(/\\/g, '/').toLowerCase();
    const parts = norm.split('/');

    // Check directory exclusion
    for (const part of parts) {
      if (EXCLUDE_DIRS.has(part)) return true;
    }

    // Check extension
    const ext = path.extname(norm);
    if (EXCLUDE_EXTS.has(ext)) return true;

    // Check sensitive patterns
    for (const pat of SENSITIVE_PATTERNS) {
      if (pat.test(norm)) return true;
    }

    return false;
  }

  /**
   * Scan all eligible code and config files in project.
   */
  scanFiles() {
    const files = [];

    const walk = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.relative(this.rootDir, fullPath);

        if (this.isExcluded(relPath)) continue;

        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.isFile()) {
          const stat = fs.statSync(fullPath);
          files.push({
            fullPath,
            relPath: relPath.replace(/\\/g, '/'),
            size: stat.size,
            mtime: stat.mtime,
          });
        }
      }
    };

    walk(this.rootDir);
    return files;
  }

  /**
   * Create a new versioned snapshot backup.
   * @param {string} [label] Optional descriptive label.
   */
  createBackup(label = 'manual') {
    this._ensureBackupsDir();

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    const cleanLabel = label.replace(/[^a-zA-Z0-9_-]/g, '_');
    const backupName = `Emberwild_${timestamp}_${cleanLabel}.zip`;
    const destZipPath = path.join(this.backupsDir, backupName);

    // Staging temporary folder for compression
    const stagingDir = path.join(this.backupsDir, `temp_stage_${timestamp}`);
    fs.mkdirSync(stagingDir, { recursive: true });

    try {
      const files = this.scanFiles();
      let totalBytes = 0;

      // Copy eligible files to staging
      for (const file of files) {
        const targetPath = path.join(stagingDir, file.relPath);
        const targetDir = path.dirname(targetPath);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        fs.copyFileSync(file.fullPath, targetPath);
        totalBytes += file.size;
      }

      // Add a backup manifest
      const manifest = {
        name: backupName,
        createdAt: now.toISOString(),
        timestamp,
        label,
        fileCount: files.length,
        totalBytesUncompressed: totalBytes,
        includedCategories: ['src', 'documents', 'docs', 'tools', 'blueprints', 'configurations'],
        excluded: ['assets', 'downloads', 'ASHFALL', 'backups', '*.zip', 'sensitive credentials'],
      };
      fs.writeFileSync(path.join(stagingDir, 'backup_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

      // Execute PowerShell Compress-Archive for rock-solid native Windows compression
      const stagingArg = path.join(stagingDir, '*');
      const psCommand = `powershell -NoProfile -Command "Compress-Archive -Path '${stagingArg}' -DestinationPath '${destZipPath}' -CompressionLevel Optimal -Force"`;
      execSync(psCommand, { stdio: 'pipe' });

      // Clean up staging folder
      fs.rmSync(stagingDir, { recursive: true, force: true });

      const zipStat = fs.statSync(destZipPath);
      return {
        success: true,
        filename: backupName,
        path: destZipPath,
        sizeBytes: zipStat.size,
        sizeMB: (zipStat.size / (1024 * 1024)).toFixed(2),
        fileCount: files.length,
        timestamp,
        createdAt: now.toISOString(),
      };
    } catch (err) {
      if (fs.existsSync(stagingDir)) {
        try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch (e) {}
      }
      throw err;
    }
  }

  /**
   * List all existing versioned backups.
   */
  listBackups() {
    this._ensureBackupsDir();
    const entries = fs.readdirSync(this.backupsDir, { withFileTypes: true });
    const list = [];

    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith('.zip') && entry.name.startsWith('Emberwild_')) {
        const fullPath = path.join(this.backupsDir, entry.name);
        const stat = fs.statSync(fullPath);
        list.push({
          filename: entry.name,
          path: fullPath,
          sizeBytes: stat.size,
          sizeMB: (stat.size / (1024 * 1024)).toFixed(2),
          mtime: stat.mtime,
          createdAt: stat.birthtime || stat.mtime,
        });
      }
    }

    // Sort newest first
    list.sort((a, b) => b.mtime - a.mtime);
    return list;
  }
}

if (process.argv[1] && (process.argv[1].endsWith('backupEngine.mjs') || process.argv[1].includes('backupEngine'))) {
  const note = process.argv[2] || 'phase_2_1_ember_kernel_und_disposal';
  const engine = new BackupEngine();
  const res = engine.createBackup(note);
  console.log('✓ Backup created successfully:', res.filename, `(${res.sizeMB} MB)`);
}

