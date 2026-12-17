import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const getBuildMeta = () => {
  let appVersion = '1.0.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8'));
    if (pkg.version) appVersion = pkg.version;
  } catch {}

  let buildSha = (process.env.GITHUB_SHA || '').slice(0, 7);
  if (!buildSha) {
    try {
      buildSha = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    } catch {
      buildSha = 'dev';
    }
  }

  return { appVersion, buildSha, buildTime: new Date().toISOString() };
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const { appVersion, buildSha, buildTime } = getBuildMeta();
  return {
    base: process.env.GITHUB_ACTIONS ? '/Quiz-Master-Public/' : './',
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [tailwindcss(), react()],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
      '__APP_VERSION__': JSON.stringify(appVersion),
      '__BUILD_SHA__': JSON.stringify(buildSha),
      '__BUILD_TIME__': JSON.stringify(buildTime),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      }
    }
  };
});
