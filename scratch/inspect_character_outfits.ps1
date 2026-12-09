Add-Type -AssemblyName System.IO.Compression.FileSystem

$zipPath = 'F:\Emberwild\downloads\assets\new\Modular Character Outfits - Fantasy[Standard].zip'
$zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
Write-Host "GLTF files in Modular Character Outfits:"
$zip.Entries | Where-Object { $_.Name.EndsWith('.gltf') -or $_.Name.EndsWith('.glb') } | ForEach-Object { Write-Host "  $($_.FullName)" }
$zip.Dispose()

