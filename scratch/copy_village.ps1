$srcDir = "F:\Emberwild\assets\village\Medieval Village MegaKit[Standard]\glTF"
$destDir = "F:\Emberwild\assets\village\models"
if (-not (Test-Path $destDir)) {
    New-Item -ItemType Directory -Path $destDir -Force | Out-Null
}
Get-ChildItem -LiteralPath $srcDir -File | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $destDir $_.Name) -Force
}
$count = (Get-ChildItem -Path $destDir -Filter "*.gltf").Count
Write-Host "Copied $count gltf files to $destDir"

