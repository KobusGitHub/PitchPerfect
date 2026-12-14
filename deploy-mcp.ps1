# Deploys ONLY the MCP server Cloud Functions: "mcp" (lets Claude read your camp sites and stands)
# and "budgetGuard" (its cost kill switch). Deploying also switches "mcp" back on if budgetGuard turned it off.
# The other functions (createUser, updateUser, deleteUser) and Firestore rules are not touched.
#
# First time only: create the token-signing secret (any long random string; changing it later signs Claude out):
#   npx firebase-tools functions:secrets:set MCP_JWT_SECRET --project pitchperfect-faedb
#
# Usage:  powershell -ExecutionPolicy Bypass -File ./deploy-mcp.ps1  [-BuildOnly]
param([switch]$BuildOnly)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

# Google API calls can time out on networks without working IPv6 (Node 22 races IPv6/IPv4). Use IPv4 only.
$env:NODE_OPTIONS = '--no-network-family-autoselection --dns-result-order=ipv4first'

Write-Host 'Building functions...'
npm --prefix functions ci
if ($LASTEXITCODE -ne 0) { throw "npm ci failed (exit code $LASTEXITCODE)" }
npm --prefix functions run build
if ($LASTEXITCODE -ne 0) { throw "Function build failed (exit code $LASTEXITCODE)" }

if ($BuildOnly) {
    Write-Host 'Function build ready in functions/lib.'
    return
}

Write-Host 'Deploying MCP functions to Firebase (pitchperfect-faedb)...'
npx --yes firebase-tools deploy --only functions:mcp,functions:budgetGuard --project pitchperfect-faedb --non-interactive
if ($LASTEXITCODE -ne 0) { throw "Firebase deploy failed (exit code $LASTEXITCODE)" }

Write-Host ''
Write-Host 'Done. Connector URL for Claude: <function run.app URL>/mcp  (use the run.app URL, not cloudfunctions.net)'
