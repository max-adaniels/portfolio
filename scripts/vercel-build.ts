// Vercel's build command. Production deploys run the launch build (no draft ribbon, TBD gate on);
// preview deploys keep the draft build so unfinished content can still be shared for feedback.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function buildScriptFor(env: Record<string, string | undefined>): 'build' | 'build:launch' {
  return env.VERCEL_ENV === 'production' ? 'build:launch' : 'build';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const script = buildScriptFor(process.env);
  console.log(`vercel-build: npm run ${script} (VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'})`);
  const { status } = spawnSync('npm', ['run', script], { stdio: 'inherit', shell: true });
  process.exit(status ?? 1);
}
