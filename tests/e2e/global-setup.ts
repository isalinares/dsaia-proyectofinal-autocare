import fs from 'node:fs';
import path from 'node:path';

export default async function globalSetup(): Promise<void> {
  const e2eDbDir = path.resolve(process.cwd(), 'data', 'autocare-e2e');
  if (fs.existsSync(e2eDbDir)) {
    fs.rmSync(e2eDbDir, { recursive: true, force: true });
  }
}
