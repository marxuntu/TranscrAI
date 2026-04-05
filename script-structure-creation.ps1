Get-ChildItem -Recurse | Select-Object -ExpandProperty FullName | Out-File -FilePath .\struttura.txt -Encoding UTF8
