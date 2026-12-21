# Packs the DocGen Desktop build (src-tauri/target/release/docgen.exe) into an MSIX for the Microsoft Store.
# Run from document-generator/ after `npx tauri build` on Windows (the GitHub Windows build does it):
#   pwsh msix/make-msix.ps1 -OutDir ../out
#
# The package identity must match Partner Center exactly (the app → Product management → Product identity).
# Set these repository variables (GitHub → Settings → Secrets and variables → Actions → Variables):
#   MSIX_IDENTITY_NAME            Package/Identity/Name                 e.g. 12345ReyvenTechnologies.DocGenDesktop
#   MSIX_PUBLISHER                Package/Identity/Publisher            e.g. CN=1A2B3C4D-…
#   MSIX_PUBLISHER_DISPLAY_NAME   Package/Properties/PublisherDisplayName  (default: Reyven Technologies)
#   MSIX_DISPLAY_NAME             the app name reserved in Partner Center  (default: DocGen Desktop)
# Without the first two the package is still made (to check it builds), named …-TEST.msix: the Store refuses it.
param([string]$OutDir = '../out')
$ErrorActionPreference = 'Stop'

$conf = Get-Content 'src-tauri/tauri.conf.json' -Raw | ConvertFrom-Json
# MSIX versions have four parts; the Store needs the last one to be 0.
$version = "$($conf.version).0"
$identity = $env:MSIX_IDENTITY_NAME
$publisher = $env:MSIX_PUBLISHER
$ready = [bool]$identity -and [bool]$publisher
if (-not $ready) {
  Write-Host '::warning::MSIX_IDENTITY_NAME / MSIX_PUBLISHER are not set: building a TEST package the Store will refuse. Copy them from Partner Center (Product identity) into the repository variables.'
  $identity = 'ReyvenTechnologies.DocGenDesktop.Test'
  $publisher = 'CN=00000000-0000-0000-0000-000000000000'
}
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
$name = if ($ready) { "DocGen_$($conf.version)_x64.msix" } else { "DocGen_$($conf.version)_x64-TEST.msix" }
$package = Join-Path $OutDir $name
# makeappx also checks the manifest against the MSIX schema: a mistake stops the build here.
& $makeappx.FullName pack /d $layout /p $package /o
if ($LASTEXITCODE -ne 0) { throw "makeappx failed ($LASTEXITCODE)" }
Remove-Item $layout -Recurse -Force
Write-Host "MSIX package: $package (identity $identity, version $version)"
