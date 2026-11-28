@echo off
setlocal DisableDelayedExpansion
set "REPO_URL=https://github.com/cartesi0/direttatv.git"
set "TARGET=%~dp0direttatv"
set "GIT_EXE="

call :find_git
if defined GIT_EXE goto download

echo Git non trovato. Avvio l'installazione di Git per Windows.
where.exe winget.exe >nul 2>nul
if errorlevel 1 goto standalone
winget install --id Git.Git --exact --source winget
if errorlevel 1 goto install_failed
goto check_git

:standalone
echo WinGet non disponibile. Scarico l'installer ufficiale di Git per Windows.
powershell.exe -NoLogo -NoProfile -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $arch=$env:PROCESSOR_ARCHITEW6432; if(-not $arch){$arch=$env:PROCESSOR_ARCHITECTURE}; $suffix=switch($arch){'AMD64'{'64-bit'} 'ARM64'{'arm64'} default {throw 'Architettura Windows non supportata da questo installer.'}}; $release=Invoke-RestMethod 'https://api.github.com/repos/git-for-windows/git/releases/latest'; $pattern='^https://github\.com/git-for-windows/git/releases/download/[^/]+/Git-[^/]+-'+$suffix+'\.exe$'; $asset=$release.assets | Where-Object {$_.browser_download_url -match $pattern} | Select-Object -First 1; if(-not $asset){throw 'Installer ufficiale non trovato.'}; $installer=Join-Path ([IO.Path]::GetTempPath()) ('direttatv-git-'+[guid]::NewGuid()+'.exe'); try {Invoke-WebRequest -UseBasicParsing $asset.browser_download_url -OutFile $installer; if((Get-AuthenticodeSignature -LiteralPath $installer).Status -ne 'Valid'){throw 'Firma digitale di Git non valida.'}; $process=Start-Process -FilePath $installer -Wait -PassThru; if($process.ExitCode -ne 0){throw ('Installazione interrotta. Codice: '+$process.ExitCode)}} finally {if(Test-Path -LiteralPath $installer){Remove-Item -LiteralPath $installer -Force}}"
if errorlevel 1 goto install_failed

:check_git
call :find_git
if not defined GIT_EXE goto git_not_found

:download
if exist "%TARGET%\.git" goto update
echo Scarico il repository privato DirettaTV. Se richiesto, accedi a GitHub.
"%GIT_EXE%" clone --branch main "%REPO_URL%" "%TARGET%"
if errorlevel 1 goto git_failed
goto success

:update
"%GIT_EXE%" -C "%TARGET%" config --get-regexp "^remote\.origin\.url$" "^(https://github\.com/|git@github\.com:)cartesi0/direttatv(\.git)?$" >nul
if errorlevel 1 (
  echo La cartella contiene un repository diverso. Usa un'altra cartella.
  goto failed
)
powershell.exe -NoLogo -NoProfile -Command "$branch = & $env:GIT_EXE -C $env:TARGET symbolic-ref --quiet --short HEAD; if($branch -cne 'main'){exit 1}"
if errorlevel 1 (
  echo La copia locale non si trova sul ramo main. Apri il ramo main o usa un'altra cartella.
  goto failed
)
echo Aggiorno DirettaTV da GitHub.
"%GIT_EXE%" -C "%TARGET%" pull --ff-only origin main
if errorlevel 1 goto git_failed
goto success

:find_git
for /f "delims=" %%G in ('where.exe $PATH:git.exe 2^>nul') do if not defined GIT_EXE set "GIT_EXE=%%G"
if defined GIT_EXE exit /b
if exist "%ProgramW6432%\Git\cmd\git.exe" set "GIT_EXE=%ProgramW6432%\Git\cmd\git.exe"
if not defined GIT_EXE if exist "%ProgramFiles%\Git\cmd\git.exe" set "GIT_EXE=%ProgramFiles%\Git\cmd\git.exe"
if not defined GIT_EXE if exist "%LocalAppData%\Programs\Git\cmd\git.exe" set "GIT_EXE=%LocalAppData%\Programs\Git\cmd\git.exe"
if not defined GIT_EXE if exist "%ProgramFiles(x86)%\Git\cmd\git.exe" set "GIT_EXE=%ProgramFiles(x86)%\Git\cmd\git.exe"
exit /b 0

:install_failed
echo Installazione di Git non completata. Controlla il messaggio sopra e riprova.
goto failed

:git_not_found
echo Git non e' ancora disponibile. Riapri la finestra e lancia di nuovo questo file.
goto failed

:git_failed
echo Operazione Git non riuscita. Controlla il messaggio sopra e l'accesso al repository.
goto failed

:success
echo.
echo DirettaTV e' pronto in "%TARGET%".
echo Per avviarlo, apri Avvia-tabellone.cmd nella cartella direttatv.
if /i not "%~1"=="--no-pause" pause
exit /b 0

:failed
if /i not "%~1"=="--no-pause" pause
exit /b 1

