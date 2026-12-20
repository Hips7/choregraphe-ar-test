# Met en ligne : numérote les modules, copie gibus/ dans le dépôt de déploiement (%TEMP%\gibus-deploy), commit et push. Usage : powershell -File tools\deployer.ps1 "message"
param([string]$msg = "Gibus : mise à jour")
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot; $dep = Join-Path $env:TEMP 'gibus-deploy'
$ver = Get-Date -Format 'yyyyMMdd-HHmm'
Push-Location $src; python -I tools/versionner.py $ver; Pop-Location
Push-Location $dep; git pull -q --rebase; Pop-Location
robocopy $src (Join-Path $dep 'gibus') /MIR /XD node_modules raw prive __pycache__ .git /XF '*.pyc' 'package-lock.json' /NFL /NDL /NJH /NJS /NP | Out-Null
Push-Location $dep
git add -A; git commit -q -m $msg; git push -q origin main
Write-Host "https://hips7.github.io/choregraphe-ar-test/gibus/?v=$($ver.Substring(9))"
Pop-Location
