# Koto Agent Streaming Protocol (SSE / WebSocket Frame Contract & Go Reference)

`koto-ui/chat` follows a backend-agnostic JSON streaming frame protocol. Whether your server runs **Go (`net/http` / Gin / Fiber + `go-redis`)**, **Python (Django / FastAPI)**, or **Node.js**, emitting SSE frames matching this contract unlocks zero-config support in `useAgentStream` and `KotoChatAgentBlocks`:

- Live reasoning expansion during generation & automatic collapse on completion
- Multi-round tool call cards (start / intermediate progress lines / completion duration & args/output)
- Incremental Markdown body rendering (Shiki + KaTeX zero-flicker streaming)
- **`turn_id` + `after_id` seamless resume** across page reloads, room switches, and network drops
- Safe cross-process cancellation (`abort`)

---

## 1. SSE Transport Headers & Wire Format

- `Content-Type: text/event-stream; charset=utf-8`
- `Cache-Control: no-cache, no-transform`
- `X-Accel-Buffering: no` (disables Nginx proxy buffering)
- Event frame: `data: <JSON>\n\n`; idle heartbeat comment: `: keepalive\n\n`

## 2. Standard Frame Schema (`AgentStreamFrame`)

Every frame includes a `phase` discriminator and is recommended to carry `room_id`, `turn_id`, and `stream_id` (e.g. Redis Stream entry ID `1734912000000-0`):

| `phase` | Meaning | Key Fields |
| :--- | :--- | :--- |
| `start` | Turn started | `room_id`, `turn_id`, `stream_id` |
| `reasoning` | Reasoning stream (**cumulative text within same `round`**) | `round`, `text` |
| `tool` (`step: "start"`) | Tool invocation started | `round`, `call_id`, `name`, `label`, `args` |
| `tool_progress` | Intermediate progress update | `call_id`, `name`, `progress: { summary }` |
| `tool` (`step: "end"`) | Tool invocation completed | `round`, `call_id`, `name`, `ok`, `output`, `duration_ms`, `workspace_updated?` |
| `delta` | Response text (**cumulative text within same `round`**) | `round`, `text` |
| `done` | Normal terminal frame | `id`, `content`, `reasoning?`, `steps?`, `events?`, `usage?`, `latency_ms?`, `message?` |
| `aborted` | User-cancelled terminal frame | `room_id`, `turn_id` |
| `error` | Error terminal frame | `detail` |

> **Why send cumulative `text` within a `round` for `reasoning` and `delta`?**
> Combined with server-side throttling (e.g. every 60ms or 24 chars), receiving the latest frame after network jitter or reconnect guarantees an intact, consistent snapshot with zero split UTF-8 characters or missing chunks.

---

## 3. Minimal Go Server Reference (`net/http` + `go-redis` Redis Stream)

```go
package agentstream

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/redis/go-redis/v9"
)

func streamKey(turnID string) string { return "koto:turn:" + turnID + ":stream" }

// AppendFrame writes a single stream frame from the agent worker into Redis Stream.
func AppendFrame(ctx context.Context, rdb *redis.Client, turnID string, frame map[string]any) (string, error) {
	frame["turn_id"] = turnID
	raw, err := json.Marshal(frame)
	if err != nil {
		return "", err
	}
	id, err := rdb.XAdd(ctx, &redis.XAddArgs{
		Stream: streamKey(turnID),
		MaxLen: 2000,
		Approx: true,
		Values: map[string]any{"data": string(raw)},
	}).Result()
	if err == nil {
		_ = rdb.Expire(ctx, streamKey(turnID), time.Hour).Err()
	}
	return id, err
}

// HandleResumeSSE serves resumable SSE: GET /api/v1/chat/stream?turn_id=xxx&after_id=0-0
func HandleResumeSSE(rdb *redis.Client) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		turnID := r.URL.Query().Get("turn_id")
		afterID := r.URL.Query().Get("after_id")
		if afterID == "" {
			afterID = "0-0"
		}

		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "streaming unsupported", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
		w.Header().Set("Cache-Control", "no-cache, no-transform")
		w.Header().Set("X-Accel-Buffering", "no")

		lastID := afterID
		for {
			select {
			case <-r.Context().Done():
				return
			default:
			}

			res, err := rdb.XRead(r.Context(), &redis.XReadArgs{
				Streams: []string{streamKey(turnID), lastID},
				Count:   50,
				Block:   2 * time.Second,
			}).Result()
			if err == redis.Nil {
				_, _ = fmt.Fprint(w, ": keepalive\n\n")
				flusher.Flush()
				continue
			}
			if err != nil {
				return
			}

			for _, st := range res {
				for _, msg := range st.Messages {
					lastID = msg.ID
					raw, _ := msg.Values["data"].(string)
					var frame map[string]any
					if json.Unmarshal([]byte(raw), &frame) != nil {
						continue
					}
					frame["stream_id"] = msg.ID
					encoded, _ := json.Marshal(frame)
					_, _ = fmt.Fprintf(w, "data: %s\n\n", encoded)
					flusher.Flush()

					phase, _ := frame["phase"].(string)
					if phase == "done" || phase == "error" || phase == "aborted" {
						return
					}
				}
			}
		}
	}
}
```
