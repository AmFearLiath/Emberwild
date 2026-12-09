import fs from 'node:fs';

const path = 'F:/Emberwild/src/entities/animals/animal.js';
let content = fs.readFileSync(path, 'utf8');

const isCrlf = content.includes('\r\n');
const nl = isCrlf ? '\r\n' : '\n';

const target = [
  "    } else if (this.state === 'wander' && this.moveTarget) {",
  "      this._moveTowards(this.moveTarget, this.species.speed, 'Walk', dt);",
  "      const dist = Math.hypot(this.pos.x - this.moveTarget.x, this.pos.z - this.moveTarget.z);",
  "      if (dist < 0.6) {",
  "        this.state = 'idle';",
  "        this.stateTimer = 2 + Math.random() * 4;",
  "      }"
].join(nl);

const replacement = [
  "    } else if (this.state === 'wander' && this.moveTarget) {",
  "      this._moveTowards(this.moveTarget, this.species.speed, 'Walk', dt);",
  "      if (this.moveTarget) {",
  "        const dist = Math.hypot(this.pos.x - this.moveTarget.x, this.pos.z - this.moveTarget.z);",
  "        if (dist < 0.6) {",
  "          this.state = 'idle';",
  "          this.stateTimer = 2 + Math.random() * 4;",
  "          this.moveTarget = null;",
  "        }",
  "      }"
].join(nl);

if (!content.includes(target)) {
  console.error('Target not found!');
  process.exit(1);
}

content = content.replace(target, replacement);
fs.writeFileSync(path, content, 'utf8');
console.log('✓ Successfully patched animal.js null check');
