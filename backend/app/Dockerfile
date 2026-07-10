FROM python:3.11-slim

WORKDIR /app

RUN apt-get update \
	&& apt-get install -y --no-install-recommends \
		libxrender1 \
		libxext6 \
		libsm6 \
	&& rm -rf /var/lib/apt/lists/*

COPY backend/app/requirements.txt .
RUN pip install -r requirements.txt

# Copy source code and bundled data
COPY backend/app/ .
COPY data/ /data/

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]