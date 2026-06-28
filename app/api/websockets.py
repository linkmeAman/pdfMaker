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
    
    # Check if task finished before we connected (race condition fix)
    status = redis_client.get(f"status_{task_id}")
    if status:
        # If it finished, send the status immediately
        await websocket.send_text(json.dumps({"status": status.decode("utf-8")}))
        
    async def log_reader():
        try:
            while True:
                # Non-blocking read
                message = pubsub.get_message(ignore_subscribe_messages=True, timeout=0.0)
                if message:
                    data = message["data"]
                    if isinstance(data, bytes):
                        data = data.decode("utf-8")
                    await websocket.send_text(data)
                else:
                    await asyncio.sleep(0.05)
        except Exception:
            pass

    async def client_listener():
        try:
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            pass

    reader_task = asyncio.create_task(log_reader())
    listener_task = asyncio.create_task(client_listener())

    # Wait until the client disconnects
    await listener_task
    
    # Clean up
    reader_task.cancel()
    pubsub.unsubscribe(channel_name)
    pubsub.close()
