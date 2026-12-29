# Step 1: fetch BioCLIP 2 and boil it down to a spider identifier. Everything large stays behind in this step.
FROM python:3.13-slim AS build
WORKDIR /build
COPY requirements.txt .
RUN pip install --no-cache-dir torch==2.9.1 torchvision==0.24.1 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir -r requirements.txt open_clip_torch==4.3.0 onnx==1.24.0 huggingface_hub==2.8.0
COPY vision.py build_model.py ./
RUN OUT=/model python build_model.py

# Step 2: the server itself.
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --system spider
COPY --from=build /model ./model
COPY vision.py app.py ./
USER spider
CMD ["sh", "-c", "exec uvicorn app:app --host 0.0.0.0 --port ${PORT:-8080} --no-access-log"]
