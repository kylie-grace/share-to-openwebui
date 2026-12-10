import { existsSync } from 'node:fs';
export function bravePath() {
  if (process.env.BRAVE_PATH) return process.env.BRAVE_PATH;
  const candidates = process.platform === 'win32'
    ? ['C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe', 'C:/Program Files (x86)/BraveSoftware/Brave-Browser/Application/brave.exe']
    : process.platform === 'darwin' ? ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser']
      : ['/usr/bin/brave-browser', '/usr/bin/brave', '/opt/brave.com/brave/brave-browser'];
  const installed = candidates.find(existsSync);
  if (!installed) throw new Error('Install Brave or set BRAVE_PATH to its executable. No browser is downloaded by these tests.');
  return installed;
}
