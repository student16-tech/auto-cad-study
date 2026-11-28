# Local preview: http://localhost:8021/
# Run: powershell -ExecutionPolicy Bypass -File serve.ps1
# Like GitHub Pages: a missing address gets 404.html with status 404, a folder without "/" is redirected to "folder/".
# -Base /acad21/ serves the site from a subfolder, as a GitHub Pages project site does (http://localhost:8021/acad21/).
param([int]$Port = $(if ($env:PORT) { [int]$env:PORT } else { 8021 }), [string]$Base = '/')
$root = $PSScriptRoot
if (-not $Base.StartsWith('/')) { $Base = '/' + $Base }
if (-not $Base.EndsWith('/')) { $Base += '/' }
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8';
            '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.md'='text/plain; charset=utf-8' }
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Site: http://localhost:$Port$Base  (Ctrl+C to stop)"
function Send-File($ctx, [string]$file) {
  $res = $ctx.Response
  $bytes = [IO.File]::ReadAllBytes($file)
  $ext = [IO.Path]::GetExtension($file).ToLower()
  $res.ContentType = if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' }
  $res.ContentLength64 = $bytes.Length
  if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
}
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  $url = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
  $file = $null
  if ($url.StartsWith($Base)) {
    $path = $url.Substring($Base.Length)
    $full = [IO.Path]::GetFullPath((Join-Path $root $path))
    if ($full.StartsWith($root) -and (Test-Path $full -PathType Container) -and $path -ne '' -and -not $path.EndsWith('/')) {
      $res.StatusCode = 301; $res.RedirectLocation = $url + '/'; $res.Close(); continue
    }
    if ($path -eq '' -or $path.EndsWith('/')) { $path += 'index.html' }
    $full = [IO.Path]::GetFullPath((Join-Path $root $path))
    if ($full.StartsWith($root) -and (Test-Path $full -PathType Leaf)) { $file = $full }
  }
  try {
    if ($file) { Send-File $ctx $file }
    else { $res.StatusCode = 404; Send-File $ctx (Join-Path $root '404.html') }
  } catch { Write-Warning "$url : $($_.Exception.Message)" }
  $res.Close()
}
