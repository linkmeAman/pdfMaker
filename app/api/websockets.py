import json
import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.converter import redis_client

router = APIRouter()

@router.websocket("/ws/logs/{task_id}")
async def websocket_logs(websocket: WebSocket, task_id: str):
    await websocket.accept()
    pubsub = redis_client.pubsub()
    channel_name = f"logs_{task_id}"
    pubsub.subscribe(channel_name)
    
    try:
        while True:
            message = pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            if message:
                data = message["data"]
                if isinstance(data, bytes):
                    data = data.decode("utf-8")
                await websocket.send_text(data)
            await asyncio.sleep(0.1) # Yield control
    except WebSocketDisconnect:
        pubsub.unsubscribe(channel_name)
    except Exception as e:
        print(f"Websocket error: {e}")
        pubsub.unsubscribe(channel_name)
