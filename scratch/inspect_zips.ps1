Add-Type -AssemblyName System.IO.Compression.FileSystem

$files = @(
    'Fantasy Props MegaKit[Standard].zip',
    'Medieval Village MegaKit[Standard].zip',
    'Modular Character Outfits - Fantasy[Standard].zip',
    'Updated Modular Dungeon - May 2019.zip'
)

foreach ($f in $files) {
    $zipPath = "F:\Emberwild\downloads\assets\new\$f"
    if ([System.IO.File]::Exists($zipPath)) {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
        Write-Host "`n======================================================="
        Write-Host "FILE: $f (Total entries: $($zip.Entries.Count))"
        Write-Host "======================================================="
        
        Write-Host "`nTop directories/sample files:"
        $zip.Entries | Select-Object -First 20 | ForEach-Object { Write-Host "  $($_.FullName)" }
        
        Write-Host "`nExtensions:"
        $zip.Entries | 
            ForEach-Object { [System.IO.Path]::GetExtension($_.Name).ToLower() } | 
            Where-Object { $_ -ne '' } | 
            Group-Object | 
            Sort-Object Count -Descending | 
            ForEach-Object { Write-Host "  $($_.Name): $($_.Count)" }
            
        $zip.Dispose()
    } else {
        Write-Host "Not found: $zipPath"
    }
}
