FROM python:3.11-slim

WORKDIR /app

COPY backend/app/requirements.txt .
RUN pip install -r requirements.txt

# Copy source code and bundled data
COPY backend/app/ .
COPY data/ /data/

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]