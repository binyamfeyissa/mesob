from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI

from app.api.routes import router
from app.infra.config import Config


import os
from app.domain.anomaly import detector
from app.infra.consumer import VelocityConsumer

@asynccontextmanager
async def lifespan(app: FastAPI):
    # startup: load anomaly model, connect redis, init db schema
    model_path = os.getenv("MESOB_FRAUD_MODEL_PATH", "app/domain/model.pkl")
    detector.load(model_path)
    
    try:
        from app.infra.db import init_db
        init_db()
    except Exception:
        pass

    # start kafka velocity consumer thread
    velocity_consumer = VelocityConsumer()
    velocity_consumer.start()
    
    yield
    
    # shutdown
    velocity_consumer.stop()
    velocity_consumer.join(timeout=5.0)


def create_app() -> FastAPI:
    app = FastAPI(
        title="Mesob Fraud/AML Screening",
        version="0.1.0",
        lifespan=lifespan,
    )
    app.include_router(router)

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.get("/ready")
    def ready():
        return {"status": "ready"}

    return app


app = create_app()

if __name__ == "__main__":
    cfg = Config()
    uvicorn.run("app.main:app", host="0.0.0.0", port=int(cfg.HTTP_PORT), reload=False)
