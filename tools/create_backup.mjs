/**
 * CLI command to create an immediate backup.
 * Usage: node tools/create_backup.mjs [label]
 */

import { BackupEngine } from './backupEngine.mjs';

const label = process.argv[2] || 'pre_engine_refactor';
console.log(`[Emberwild Backup] Starte Backup-Erstellung (Label: "${label}")...`);

const engine = new BackupEngine();
const start = performance.now();

try {
  const result = engine.createBackup(label);
  const durMs = Math.round(performance.now() - start);
  console.log(`[Emberwild Backup] ✓ Backup erfolgreich erstellt in ${durMs} ms!`);
  console.log(`  - Datei:      ${result.filename}`);
  console.log(`  - Pfad:       ${result.path}`);
  console.log(`  - Größe:      ${result.sizeMB} MB (${result.sizeBytes.toLocaleString()} Bytes)`);
  console.log(`  - Dateien:    ${result.fileCount} Quellcode- & Konfigurationsdateien`);
  console.log(`  - Zeitstempel: ${result.timestamp}`);
} catch (e) {
  console.error('[Emberwild Backup] ✗ Fehler beim Erstellen des Backups:', e);
  process.exit(1);
}

