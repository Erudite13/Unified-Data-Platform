FROM python:3.12-slim
WORKDIR /app
COPY python-services/profiling-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY python-services/profiling-service/app ./app
ENV PORT=8094
EXPOSE 8094
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port $PORT"]
