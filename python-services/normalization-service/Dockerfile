FROM python:3.12-slim
WORKDIR /app
COPY python-services/normalization-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY python-services/normalization-service/app ./app
ENV PORT=8093
EXPOSE 8093
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port $PORT"]
