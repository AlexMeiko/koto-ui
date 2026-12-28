# Koto Agent Streaming Protocol（SSE / WebSocket 帧契约与 Go 服务端参考）

`koto-ui/chat` 遵循一套后端无关的 JSON 流式帧协议，无论服务端是 **Go（`net/http` / Gin / Fiber + `go-redis`）**、**Python（Django / FastAPI）** 还是 **Node.js**，只要按本规范吐出 SSE 帧，前端 `useAgentStream` 与 `KotoChatAgentBlocks` 即可零改动支持：

- 思考过程实时流式展开 & 结束后自动折叠
- 多轮工具调用卡片（开始 / 实时进度行 / 结束耗时与入出参）
- 正文增量 Markdown（Shiki + KaTeX 零闪烁渲染）
- 刷新页面 / 切换房间 / 断网后的 **`turn_id` + `after_id` 断点续传**
- 跨进程安全停止（`abort`）

---

## 1. SSE 传输格式

- `Content-Type: text/event-stream; charset=utf-8`
- `Cache-Control: no-cache, no-transform`
- `X-Accel-Buffering: no`（禁止 Nginx 缓冲）
- 每帧格式：`data: <JSON>\n\n`；空闲保活注释：`: keepalive\n\n`

## 2. 标准帧结构（`AgentStreamFrame`）

所有帧均包含 `phase` 字段，并建议携带 `room_id`、`turn_id`、`stream_id`（例如 Redis Stream Entry ID `1734912000000-0`）：

| `phase` | 含义 | 关键字段 |
| :--- | :--- | :--- |
| `start` | 轮次开始 | `room_id`, `turn_id`, `stream_id` |
| `reasoning` | 思考过程（**同 `round` 传累计文本**） | `round`, `text` |
| `tool` (`step: "start"`) | 工具开始执行 | `round`, `call_id`, `name`, `label`, `args` |
| `tool_progress` | 耗时工具中间进度行 | `call_id`, `name`, `progress: { summary }` |
| `tool` (`step: "end"`) | 工具执行结束 | `round`, `call_id`, `name`, `ok`, `output`, `duration_ms`, `workspace_updated?` |
| `delta` | 正文输出（**同 `round` 传累计文本**） | `round`, `text` |
| `done` | 正常终态 | `id`, `content`, `reasoning?`, `steps?`, `events?`, `usage?`, `latency_ms?`, `message?` |
| `aborted` | 人工停止终态 | `room_id`, `turn_id` |
| `error` | 异常终态 | `detail` |

> **为什么 `reasoning` / `delta` 在同 `round` 内推荐传累计文本？**
> 结合节流（如每 60ms 或每累计 24 字推一帧），即使网络抖动或中途重连，客户端收到最新一帧即可保证内容完整一致，不会出现半个 UTF-8 字符或丢字错位。

---

## 3. Go 服务端最小实现参考（`net/http` + `go-redis` Redis Stream）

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

// Worker 侧写入单帧到 Redis Stream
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

// HTTP GET SSE 断点续传端点：GET /api/v1/chat/stream?turn_id=xxx&after_id=0-0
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
