FROM docker.io/library/nginx:alpine

# Copy the frontend and the logo images used by the in-page header.
COPY frontend/ /usr/share/nginx/html/
COPY ["data/Logo UFV.png", "/usr/share/nginx/html/assets/Logo UFV.png"]
COPY ["data/Logo nova colorida.png", "/usr/share/nginx/html/assets/Logo nova colorida.png"]
