param(
  [string]$Chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe",
  [string]$Url = "http://127.0.0.1:4183",
  [string]$OutDir = (Resolve-Path (Join-Path $PSScriptRoot "..\screenshots")).Path
)

# 复现 README 中的四张 Phong 三分量对比截图；需先启动 scripts/serve.mjs
$shots = @(
  @("ambient", "01-ambient-only.png"),
  @("diffuse", "02-diffuse-only.png"),
  @("specular", "03-specular-only.png"),
  @("all", "04-all-on.png")
)

$i = 0
foreach ($s in $shots) {
  $i++
  & $Chrome --headless=new --enable-unsafe-swiftshader `
    --user-data-dir="$env:TEMP\chrome-ap3-$i" `
    --window-size=1280,800 --hide-scrollbars `
    --virtual-time-budget=4000 `
    --screenshot="$OutDir\$($s[1])" `
    "$Url/index.html?shot=$($s[0])"
}
Write-Output "Screenshots written to $OutDir"
