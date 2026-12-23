# Packs the DocGen Desktop build (src-tauri/target/release/docgen.exe) into an MSIX for the Microsoft Store.
# Run from document-generator/ after `npx tauri build` on Windows (the GitHub Windows build does it):
#   pwsh msix/make-msix.ps1 -OutDir ../out
#
# The package identity must match Partner Center exactly (DocGen Desktop → Product management → Product identity).
# DocGen's own values are built in below; Partner Center checks them on upload:
#   Package/Identity/Name                     ReyvenTechnologies.DocGenDesktop
#   Package/Identity/Publisher                CN=337986BF-B0EA-4405-A8CE-8CC645800A81
#   Package family name (made by Windows)     ReyvenTechnologies.DocGenDesktop_s50n8vzaa1zdg
#   Package/Properties/PublisherDisplayName   Reyven Technologies
#   DisplayName (the name reserved in Partner Center)  DocGen Desktop
# Repository variables override them, for another Partner Center app (GitHub → Settings → Secrets and variables →
# Actions → Variables): MSIX_IDENTITY_NAME, MSIX_PUBLISHER, MSIX_PUBLISHER_DISPLAY_NAME, MSIX_DISPLAY_NAME.
param([string]$OutDir = '../out')
$ErrorActionPreference = 'Stop'

$conf = Get-Content 'src-tauri/tauri.conf.json' -Raw | ConvertFrom-Json
# MSIX versions have four parts; the Store needs the last one to be 0.
$version = "$($conf.version).0"
$identity = if ($env:MSIX_IDENTITY_NAME) { $env:MSIX_IDENTITY_NAME } else { 'ReyvenTechnologies.DocGenDesktop' }
$publisher = if ($env:MSIX_PUBLISHER) { $env:MSIX_PUBLISHER } else { 'CN=337986BF-B0EA-4405-A8CE-8CC645800A81' }
$displayName = if ($env:MSIX_DISPLAY_NAME) { $env:MSIX_DISPLAY_NAME } else { 'DocGen Desktop' }
$publisherName = if ($env:MSIX_PUBLISHER_DISPLAY_NAME) { $env:MSIX_PUBLISHER_DISPLAY_NAME } else { 'Reyven Technologies' }

$esc = { param($s) [System.Security.SecurityElement]::Escape($s) }
$layout = Join-Path ([System.IO.Path]::GetTempPath()) "docgen-msix-$PID"
Remove-Item $layout -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path "$layout/Assets" | Out-Null

Copy-Item 'src-tauri/target/release/docgen.exe' "$layout/DocGen.exe"
foreach ($logo in 'StoreLogo', 'Square44x44Logo', 'Square150x150Logo') {
  Copy-Item "src-tauri/icons/$logo.png" "$layout/Assets/$logo.png"
}
(Get-Content 'msix/AppxManifest.xml' -Raw).
  Replace('{{IDENTITY_NAME}}', (& $esc $identity)).
  Replace('{{PUBLISHER}}', (& $esc $publisher)).
  Replace('{{VERSION}}', $version).
  Replace('{{DISPLAY_NAME}}', (& $esc $displayName)).
  Replace('{{PUBLISHER_DISPLAY_NAME}}', (& $esc $publisherName)) |
  Set-Content "$layout/AppxManifest.xml" -Encoding utf8

# makeappx.exe from the newest Windows SDK on the machine (the GitHub Windows runners have it).
$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" |
  Sort-Object { [version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
if (-not $makeappx) { throw 'makeappx.exe not found: install the Windows 10/11 SDK.' }

New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
$package = Join-Path $OutDir "DocGen_$($conf.version)_x64.msix"
# makeappx also checks the manifest against the MSIX schema: a mistake stops the build here.
& $makeappx.FullName pack /d $layout /p $package /o
if ($LASTEXITCODE -ne 0) { throw "makeappx failed ($LASTEXITCODE)" }
Remove-Item $layout -Recurse -Force
Write-Host "MSIX package: $package (identity $identity, version $version)"
