Add-Type -AssemblyName System.IO.Compression.FileSystem

function SampleZip($zipPath, $title, $count=25) {
    $zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
    Write-Host "`n=== $title ==="
    $zip.Entries | Where-Object { $_.Name.EndsWith('.gltf') } | Select-Object -First $count | ForEach-Object {
        Write-Host "  $($_.Name)"
    }
    $total = ($zip.Entries | Where-Object { $_.Name.EndsWith('.gltf') }).Count
    Write-Host "Total .gltf models: $total"
    $zip.Dispose()
}

SampleZip 'F:\Emberwild\downloads\assets\new\Fantasy Props MegaKit[Standard].zip' 'Fantasy Props MegaKit' 25
SampleZip 'F:\Emberwild\downloads\assets\new\Medieval Village MegaKit[Standard].zip' 'Medieval Village MegaKit' 30

