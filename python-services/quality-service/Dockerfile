FROM python:3.12-slim
WORKDIR /app
COPY python-services/quality-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY python-services/quality-service/app ./app
ENV PORT=8092
EXPOSE 8092
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port $PORT"]
