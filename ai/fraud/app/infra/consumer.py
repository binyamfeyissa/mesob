import json
import logging
import threading
from kafka import KafkaConsumer
from app.infra import config
from app.infra.redis_store import increment_velocity

logger = logging.getLogger(__name__)
cfg = config.Config()

import time

class VelocityConsumer(threading.Thread):
    def __init__(self):
        super().__init__(daemon=True)
        self.stop_event = threading.Event()
        self.consumer = None

    def run(self):
        while not self.stop_event.is_set():
            try:
                self.consumer = KafkaConsumer(
                    'transactions',
                    bootstrap_servers=cfg.KAFKA_BROKERS,
                    group_id='mesob-fraud-velocity-group',
                    value_deserializer=lambda m: json.loads(m.decode('utf-8')),
                    auto_offset_reset='latest',
                    request_timeout_ms=5000,
                )
                logger.info(f"Kafka VelocityConsumer connected to {cfg.KAFKA_BROKERS}")

                while not self.stop_event.is_set():
                    batch = self.consumer.poll(timeout_ms=1000)
                    if not batch:
                        continue
                    for topic_partition, messages in batch.items():
                        for message in messages:
                            try:
                                data = message.value or {}
                                if isinstance(data, dict):
                                    user_id = data.get("user_id")
                                    amount_minor = data.get("amount_minor", 0)
                                    counterparty_id = data.get("counterparty_id")
                                    if user_id:
                                        increment_velocity(user_id, amount_minor, counterparty_id)
                            except Exception:
                                logger.exception("Error processing Kafka velocity message")
            except Exception:
                logger.warning(f"Kafka VelocityConsumer unable to connect to {cfg.KAFKA_BROKERS}, retrying in 5s...")
                time.sleep(5.0)
            finally:
                if self.consumer:
                    try:
                        self.consumer.close()
                    except Exception:
                        pass

    def stop(self):
        self.stop_event.set()
