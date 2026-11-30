param(
    [ValidateSet('Prepare', 'Start', 'Frontend', 'Verify', 'Stop')]
    [string]$Action = 'Start',
    [switch]$Quick
)

$ErrorActionPreference = 'Stop'
$runtime = Join-Path $PSScriptRoot '.local'
$config = Join-Path $runtime 'supabase'
$migrations = Join-Path $config 'migrations'
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$source = Join-Path $project 'supabase/migrations/20261129153424_202611290002_auth_notifications.sql'

if ($Action -in @('Prepare', 'Start', 'Frontend')) {
    $sql = [IO.File]::ReadAllText($source)
    $start = $sql.IndexOf('create table canteen_private.password_attempts')
    $end = $sql.IndexOf('create table canteen_private.order_emails')
    if ($start -lt 0 -or $end -le $start) {
        throw 'Could not locate the lockout function in the project migration.'
    }
    $hook = $sql.Substring($start, $end - $start)
    $fixtureSql = @"
begin;
create schema canteen_private;
revoke all on schema canteen_private from public;
grant usage on schema public to supabase_auth_admin;
$hook
commit;
"@
    New-Item -ItemType Directory -Force -Path $migrations | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'config.toml') -Destination $config -Force
    [IO.File]::WriteAllText((Join-Path $migrations '20261129000100_password_lockout.sql'), $fixtureSql)
    Write-Output "Prepared the FR-02 stack in $runtime"
}

if ($Action -eq 'Prepare') { return }
if (!(Test-Path -LiteralPath (Join-Path $config 'config.toml'))) {
    throw 'Run this script with -Action Start first.'
}

$cli = Get-Command supabase.cmd -ErrorAction SilentlyContinue
if ($cli) {
    $command = $cli.Source
    $prefix = @()
} else {
    $command = (Get-Command npx.cmd).Source
    $prefix = @('--yes', 'supabase')
}

Push-Location -LiteralPath $runtime
try {
    if ($Action -in @('Start', 'Frontend')) {
        & $command @prefix start | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Supabase start failed with exit code $LASTEXITCODE." }
        Write-Output 'Local Auth is ready at http://127.0.0.1:55421.'
        if ($Action -eq 'Start') { return }
    }
    if ($Action -eq 'Stop') {
        & $command @prefix stop
        if ($LASTEXITCODE -ne 0) { throw "Supabase stop failed with exit code $LASTEXITCODE." }
        return
    }

    $status = & $command @prefix status --output json
    if ($LASTEXITCODE -ne 0) { throw 'The local Supabase stack is unavailable. Start it before verifying.' }
    $settings = ($status -join "`n") | ConvertFrom-Json
    $key = if ($settings.PUBLISHABLE_KEY) { $settings.PUBLISHABLE_KEY } else { $settings.ANON_KEY }
    if (!$settings.API_URL -or !$key) { throw 'The local API URL or public key is missing from Supabase status.' }
    if ($Action -eq 'Frontend') {
        $apiUri = [uri]$settings.API_URL
        if ($apiUri.Scheme -ne 'http' -or $apiUri.Host -notin @('127.0.0.1', 'localhost') -or $apiUri.Port -ne 55421) {
            throw 'The frontend demo requires the isolated local Supabase API on port 55421.'
        }
        Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'frontend.sql') |
            & docker.exe exec -i supabase_db_foodorder-fr02-demo psql -X -q -U postgres -d postgres -v ON_ERROR_STOP=1
        if ($LASTEXITCODE -ne 0) { throw "Local demo fixtures failed with exit code $LASTEXITCODE." }
        $env:VITE_SUPABASE_URL = $settings.API_URL
        $env:VITE_SUPABASE_ANON_KEY = $key
        $frontend = Join-Path $runtime 'frontend'
        Set-Location -LiteralPath $project
        & node 'node_modules/vite/bin/vite.js' build --outDir $frontend
        if ($LASTEXITCODE -ne 0) { throw "Demo frontend build failed with exit code $LASTEXITCODE." }
        Write-Output 'Open the browser demo at http://127.0.0.1:55425/login.'
        & node 'node_modules/vite/bin/vite.js' preview --outDir $frontend --host 127.0.0.1 --port 55425 --strictPort
        if ($LASTEXITCODE -ne 0) { throw "Demo frontend preview failed with exit code $LASTEXITCODE." }
        return
    }
    $verificationMode = if ($Quick) { 'quick' } else { 'full' }
    @{ apiUrl = $settings.API_URL; apiKey = $key; mode = $verificationMode } |
        ConvertTo-Json -Compress | & node (Join-Path $PSScriptRoot 'verify.cjs')
    if ($LASTEXITCODE -ne 0) { throw "The FR-02 verification failed with exit code $LASTEXITCODE." }
} finally {
    Pop-Location
}
