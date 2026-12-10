$ErrorActionPreference = 'Stop'
$shareRoot = Split-Path $PSScriptRoot -Parent
$sharePaths = @{
 TEMP="$shareRoot\temp"; TMP="$shareRoot\temp"; TMPDIR="$shareRoot\temp"
 NPM_CONFIG_CACHE="$shareRoot\cache\npm"; PIP_CACHE_DIR="$shareRoot\cache\pip"
 XDG_CACHE_HOME="$shareRoot\cache\xdg"; PLAYWRIGHT_BROWSERS_PATH="$shareRoot\cache\playwright"
 PYTHONPYCACHEPREFIX="$shareRoot\cache\pycache"; UV_CACHE_DIR="$shareRoot\cache\uv"
}
foreach ($entry in $sharePaths.GetEnumerator()) {
 New-Item -ItemType Directory -Force -Path $entry.Value | Out-Null
 [Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, 'Process')
}
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONNOUSERSITE='1'
$env:GIT_TERMINAL_PROMPT='0'
$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD='1'
