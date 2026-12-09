# Clean up and normalize asset folder structures
$srcProps = "F:\Emberwild\assets\props\Exports\glTF"
$dstProps = "F:\Emberwild\assets\props\models"
if (!(Test-Path $dstProps)) {
    Move-Item -Path $srcProps -Destination $dstProps -Force
    Write-Host "Moved props glTF to $dstProps"
}

$srcVillage = "F:\Emberwild\assets\village\Medieval Village MegaKit[Standard]\glTF"
$dstVillage = "F:\Emberwild\assets\village\models"
if (!(Test-Path $dstVillage)) {
    Move-Item -Path $srcVillage -Destination $dstVillage -Force
    Write-Host "Moved village glTF to $dstVillage"
}

$srcOutfitsParts = "F:\Emberwild\assets\outfits\Modular Character Outfits - Fantasy[Standard]\Exports\glTF (Godot-Unreal)\Modular Parts"
$dstOutfits = "F:\Emberwild\assets\outfits\models"
if (!(Test-Path $dstOutfits)) {
    New-Item -ItemType Directory -Path $dstOutfits -Force | Out-Null
    Copy-Item -Path "$srcOutfitsParts\*" -Destination $dstOutfits -Recurse -Force
    $srcOutfitsFull = "F:\Emberwild\assets\outfits\Modular Character Outfits - Fantasy[Standard]\Exports\glTF (Godot-Unreal)\Outfits"
    Copy-Item -Path "$srcOutfitsFull\*" -Destination $dstOutfits -Recurse -Force
    Write-Host "Organized outfits glTF to $dstOutfits"
}

$srcDungeonObj = "F:\Emberwild\assets\dungeon\.Updated Modular Dungeon - May 2019\OBJs"
$dstDungeon = "F:\Emberwild\assets\dungeon\models"
if (!(Test-Path $dstDungeon)) {
    New-Item -ItemType Directory -Path $dstDungeon -Force | Out-Null
    Copy-Item -Path "$srcDungeonObj\*" -Destination $dstDungeon -Recurse -Force
    $tex = "F:\Emberwild\assets\dungeon\.Updated Modular Dungeon - May 2019\Textures"
    if (Test-Path $tex) {
        Copy-Item -Path "$tex\*" -Destination $dstDungeon -Recurse -Force
    }
    Write-Host "Organized dungeon models to $dstDungeon"
}

