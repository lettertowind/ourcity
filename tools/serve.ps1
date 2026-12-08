# 水脉地图 · Windows 本地预览服务器
# 由 START-Windows.bat 调用；只用 Windows 自带的 PowerShell，不需要安装 Python 或 Node。
# 只监听本机（localhost），关掉这个窗口即停止。
param([int]$Port = 8000)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$types = @{
  '.html'='text/html; charset=utf-8'; '.htm'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8';
  '.css'='text/css; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg';
  '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.gif'='image/gif'; '.ico'='image/x-icon'; '.woff2'='font/woff2'; '.woff'='font/woff';
  '.glb'='model/gltf-binary'; '.gltf'='model/gltf+json'; '.hdr'='application/octet-stream'; '.mp3'='audio/mpeg'; '.ogg'='audio/ogg';
  '.mp4'='video/mp4'; '.gpx'='application/gpx+xml'; '.md'='text/markdown; charset=utf-8'; '.txt'='text/plain; charset=utf-8'; '.pdf'='application/pdf'
}
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://localhost:$p/")
  try { $l.Start(); $listener = $l; $Port = $p; break } catch { $l.Close() }
}
if (-not $listener) { Write-Host "没有找到可用的端口（$Port 起的 20 个都被占用）。"; Read-Host '按回车退出'; exit 1 }
$url = "http://localhost:$Port/index.html"
Write-Host ''
Write-Host "  水脉地图已在本机启动： $url"
Write-Host '  浏览器没有自动打开的话，把上面的网址复制到浏览器里。'
Write-Host '  看完关掉这个窗口即可停止。'
Write-Host ''
try { Start-Process $url } catch { }
while ($listener.IsListening) {
  try { $ctx = $listener.GetContext() } catch { break }
  $res = $ctx.Response
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($rel -eq '' -or $rel.EndsWith('/')) { $rel = $rel + 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if (-not $file.StartsWith($root) -or -not [IO.File]::Exists($file)) {
      $res.StatusCode = 404; $msg = [Text.Encoding]::UTF8.GetBytes('404 Not Found'); $res.OutputStream.Write($msg, 0, $msg.Length)
    } else {
      $ext = [IO.Path]::GetExtension($file).ToLower()
      if ($types.ContainsKey($ext)) { $res.ContentType = $types[$ext] } else { $res.ContentType = 'application/octet-stream' }
      $res.AddHeader('Cache-Control', 'no-cache')
      $bytes = [IO.File]::ReadAllBytes($file)
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    }
  } catch { } finally { try { $res.Close() } catch { } }
}
