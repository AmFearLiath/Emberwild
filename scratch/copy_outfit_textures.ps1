$srcDir = "F:\Emberwild\assets\outfits\Modular Character Outfits - Fantasy[Standard]\Exports\glTF (Godot-Unreal)\Modular Parts"
$destDir = "F:\Emberwild\assets\outfits\models"
Get-ChildItem -LiteralPath $srcDir -Filter "*.png" | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $destDir $_.Name) -Force
}
$count = (Get-ChildItem -LiteralPath $destDir -Filter "*.png").Count
Write-Host "Copied $count outfit texture pngs to $destDir"

