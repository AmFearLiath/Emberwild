Add-Type -AssemblyName System.IO.Compression.FileSystem

$tasks = @(
    @{
        Zip = "F:\Emberwild\downloads\assets\new\Fantasy Props MegaKit[Standard].zip"
        Dest = "F:\Emberwild\assets\props"
    },
    @{
        Zip = "F:\Emberwild\downloads\assets\new\Medieval Village MegaKit[Standard].zip"
        Dest = "F:\Emberwild\assets\village"
    },
    @{
        Zip = "F:\Emberwild\downloads\assets\new\Modular Character Outfits - Fantasy[Standard].zip"
        Dest = "F:\Emberwild\assets\outfits"
    },
    @{
        Zip = "F:\Emberwild\downloads\assets\new\Updated Modular Dungeon - May 2019.zip"
        Dest = "F:\Emberwild\assets\dungeon"
    }
)

foreach ($t in $tasks) {
    Write-Host "Extracting $($t.Zip) to $($t.Dest)..."
    if (!(Test-Path $t.Dest)) {
        New-Item -ItemType Directory -Path $t.Dest -Force | Out-Null
    }
    
    $zip = [System.IO.Compression.ZipFile]::OpenRead($t.Zip)
    $count = 0
    foreach ($entry in $zip.Entries) {
        if ([string]::IsNullOrEmpty($entry.Name)) { continue } # Directory entry
        
        # Flatten or keep clean subpath
        $targetFile = Join-Path $t.Dest $entry.FullName
        $targetDir = [System.IO.Path]::GetDirectoryName($targetFile)
        if (!(Test-Path $targetDir)) {
            New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
        }
        
        # Extract file if not exists or overwrite
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $targetFile, $true)
        $count++
    }
    $zip.Dispose()
    Write-Host "  Done: $count files extracted."
}

