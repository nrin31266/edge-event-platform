$stateRoot = [System.IO.Path]::GetFullPath(
    (Join-Path $PSScriptRoot "..\.wrangler\state\v3\d1")
)
$workspaceRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))

if (-not $stateRoot.StartsWith($workspaceRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to reset D1 state outside the repository."
}

if (Test-Path -LiteralPath $stateRoot) {
    Remove-Item -LiteralPath $stateRoot -Recurse -Force
    Write-Host "Removed local D1 state: $stateRoot"
} else {
    Write-Host "No local D1 state found."
}
