# Recomendacoes para executar a aplicacao via Docker

## Objetivo
- Simular o uso da aplicacao web em ambiente com servidor.
- Subir frontend e backend por containers.

## Quando usar Docker Desktop
- Abra o Docker Desktop antes de iniciar a aplicacao.
- Aguarde o status `Running`.
- Se o Docker Desktop nao estiver ativo, os comandos `docker compose` nao vao funcionar.

## Fluxo recomendado
1. Abrir o Docker Desktop.
2. Aguardar o status `Running`.
3. Abrir o terminal na raiz do projeto.
4. Executar `atualizar_docker.bat`.
5. Escolher a opcao `1` : atualizar tudo (`frontend + backend`).
6. Aguardar a criacao e inicializacao dos containers.

## Alternativa sem o .bat
Tambem e possivel rodar diretamente:

```powershell
docker compose up --build -d
```

## Como verificar se subiu corretamente
Executar:

```powershell
docker compose ps
```

Verifique se os servicos `web` e `api` estao ativos.

## Enderecos esperados
- Frontend: <http://localhost:5173>
- Backend/API: <http://localhost:8080>

## Observacoes
- O arquivo `atualizar_docker.bat` e apenas um atalho para comandos Docker Compose.
- Para apenas editar o codigo, nao e necessario abrir o Docker Desktop.
- Para testar a aplicacao como se estivesse servida por um servidor, o Docker e a opcao correta.

## Se houver problema no Docker
- Conferir [docker_wsl_recomendacoes.txt](docker_wsl_recomendacoes.txt).
- Validar se o Docker Desktop esta em `Running` e se o WSL2 esta funcionando.
