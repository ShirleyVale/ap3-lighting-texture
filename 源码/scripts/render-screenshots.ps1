param(
  [string]$Chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe",
  [string]$Url = "http://127.0.0.1:4183",
  [string]$OutDir = (Resolve-Path (Join-Path $PSScriptRoot "..\screenshots")).Path
)

# 复现 README 中的对比截图；需先启动 scripts/serve.mjs
$shots = @(
  @("ambient", "01-ambient-only.png", ""),
  @("diffuse", "02-diffuse-only.png", ""),
  @("specular", "03-specular-only.png", ""),
  @("all", "04-all-on.png", ""),
  @("all", "05-bump-comparison.png", ""),
  @("all", "06-blinn-phong.png", "&compare=1"),
  @("all", "07-transparent-glass.png", "")
)

$i = 0
foreach ($s in $shots) {
  $i++
  Start-Sleep -Milliseconds 800
  & $Chrome --headless=new --enable-unsafe-swiftshader `
    --user-data-dir="$env:TEMP\chrome-ap3-$i" `
    --window-size=1280,800 --hide-scrollbars `
    --virtual-time-budget=4000 `
    --screenshot="$OutDir\$($s[1])" `
    "$Url/index.html?shot=$($s[0])$($s[2])"
}
Write-Output "Screenshots written to $OutDir"
