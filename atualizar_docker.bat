@echo off
setlocal
cd /d "%~dp0"

:menu
cls
echo ===============================================
echo   AlphaDist - Atualizacao Docker e Pagina
echo ===============================================
echo [1] Atualizar tudo (frontend + backend)
echo [2] Atualizar so frontend
echo [3] Atualizar so backend
echo [4] Ver status dos containers
echo [5] Ver logs do frontend (web)
echo [6] Ver logs do backend (api)
echo [7] Sair
echo.
set /p choice=Escolha uma opcao: 

if "%choice%"=="1" goto all
if "%choice%"=="2" goto web
if "%choice%"=="3" goto api
if "%choice%"=="4" goto ps
if "%choice%"=="5" goto logs_web
if "%choice%"=="6" goto logs_api
if "%choice%"=="7" goto end

echo Opcao invalida.
pause
goto menu

:all
echo.
echo Atualizando tudo...
docker compose build --no-cache web api
docker compose up -d --force-recreate web api
goto done

:web
echo.
echo Atualizando frontend...
docker compose build web
docker compose up -d web
goto done

:api
echo.
echo Atualizando backend...
docker compose build api
docker compose up -d api
goto done

:ps
echo.
docker compose ps
goto done

:logs_web
echo.
docker compose logs -f web
goto done

:logs_api
echo.
docker compose logs -f api
goto done

:done
echo.
echo Se nao refletir no navegador, faca Ctrl+F5.
pause
goto menu

:end
endlocal
exit /b 0
