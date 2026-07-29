param (
    [string]$SourceImage,
    [string]$TargetFolder
)

Add-Type -AssemblyName System.Drawing

$img = [System.Drawing.Image]::FromFile($SourceImage)

$sizes = @(16, 48, 128)

foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $graph = [System.Drawing.Graphics]::FromImage($bmp)
    $graph.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    
    $graph.DrawImage($img, 0, 0, $size, $size)
    
    $targetPath = Join-Path $TargetFolder "icon$size.png"
    $bmp.Save($targetPath, [System.Drawing.Imaging.ImageFormat]::Png)
    
    $graph.Dispose()
    $bmp.Dispose()
    Write-Host "Created icon$size.png"
}

$img.Dispose()
Write-Host "Done"
