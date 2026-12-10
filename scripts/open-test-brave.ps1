. "$PSScriptRoot\environment.ps1"
$shareRoot = Split-Path $PSScriptRoot -Parent
$bravePath = 'C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe'
if (-not (Test-Path -LiteralPath $bravePath)) { throw 'Brave was not found at its standard installation path.' }
# Dedicated profile on F:, installed through normal Load unpacked. No server/key in arguments.
Start-Process -FilePath $bravePath -WindowStyle Hidden -ArgumentList @(
  ('--user-data-dir="' + $shareRoot + '\private\brave-profile"'),
  ('--disk-cache-dir="' + $shareRoot + '\cache\brave"'),
  '--no-first-run', '--no-default-browser-check', 'https://example.com/'
)
