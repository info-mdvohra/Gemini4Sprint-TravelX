import asyncio
import json
from collections import deque
from datetime import datetime, timezone
from typing import Any


class EventBroadcaster:
    def __init__(self) -> None:
        self._subscribers: list[asyncio.Queue[dict[str, Any]]] = []
        self.xray_logs: deque[dict[str, Any]] = deque(maxlen=60)

    def subscribe(self) -> asyncio.Queue[dict[str, Any]]:
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=100)
        self._subscribers.append(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue[dict[str, Any]]) -> None:
        if queue in self._subscribers:
            self._subscribers.remove(queue)

    def publish(self, event_type: str, payload: dict[str, Any]) -> None:
        event = {
            "type": event_type,
            "timestamp": datetime.now(timezone.utc).replace(tzinfo=None).isoformat() + "Z",
            "payload": payload,
        }
        if event_type == "xray":
            self.xray_logs.appendleft(payload)
        dead: list[asyncio.Queue[dict[str, Any]]] = []
        for q in self._subscribers:
            try:
                q.put_nowait(event)
            except asyncio.QueueFull:
                continue
            except Exception:
                dead.append(q)
        for q in dead:
            self.unsubscribe(q)

    def emit_xray(
        self,
        tool_name: str,
        provider: str,
        latency_ms: int,
        status: str,
        summary: str,
        output_json: dict[str, Any],
    ) -> dict[str, Any]:
        entry = {
            "id": f"xr-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            "tool": tool_name,
            "provider": provider,
            "latency_ms": latency_ms,
            "status": status,
            "summary": summary,
            "output_json": output_json,
            "timestamp": datetime.now(timezone.utc).replace(tzinfo=None).isoformat() + "Z",
        }
        self.publish("xray", entry)
        return entry

    def emit_agent_event(
        self,
        event_type: str,
        run_id: int,
        trip_id: int,
        payload: dict[str, Any],
    ) -> None:
        self.publish(
            event_type,
            {
                "run_id": run_id,
                "trip_id": trip_id,
                **payload,
            },
        )


broadcaster = EventBroadcaster()


def format_sse(data: dict[str, Any]) -> str:
    return f"data: {json.dumps(data)}\n\n"
