param(
  [string]$Chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe",
  [string]$Url = ([uri](Resolve-Path (Join-Path $PSScriptRoot "..\dist\index.html")).Path).AbsoluteUri,
  [string]$OutDir = (Resolve-Path (Join-Path $PSScriptRoot "..\screenshots")).Path
)

$ErrorActionPreference = "Stop"
$shots = [ordered]@{
  "01-ambient-only.png"      = "?shot=ambient"
  "02-diffuse-only.png"      = "?shot=diffuse"
  "03-specular-only.png"     = "?shot=specular"
  "04-all-on.png"           = "?shot=all"
  "05-bump-comparison.png"  = "?shot=all&focus=stone"
  "06-blinn-phong.png"      = "?shot=all&compare=1"
  "07-transparent-glass.png"= "?shot=all&focus=glass"
  "08-courtyard.png"        = ""
}

foreach ($shot in $shots.GetEnumerator()) {
  $profile = Join-Path ([IO.Path]::GetTempPath()) ("ap3-shot-" + [guid]::NewGuid())
  $target = Join-Path $OutDir $shot.Key
  $startInfo = [Diagnostics.ProcessStartInfo]::new($Chrome)
  $startInfo.UseShellExecute = $false
  foreach ($arg in @(
    "--headless=new", "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
    "--user-data-dir=$profile", "--window-size=1440,900", "--hide-scrollbars",
    "--force-device-scale-factor=1", "--virtual-time-budget=4000",
    "--screenshot=$target", ($Url + $shot.Value)
  )) { $startInfo.ArgumentList.Add($arg) }
  $proc = [Diagnostics.Process]::Start($startInfo)
  $proc.WaitForExit()
  if ($proc.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $target)) {
    throw "Chrome failed to capture $($shot.Key)"
  }
}
Write-Output "Screenshots written to $OutDir"
