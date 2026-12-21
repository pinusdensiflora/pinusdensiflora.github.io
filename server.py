"""방문자 수를 세는 아주 작은 서버.

정적 호스팅(GitHub Pages)에서는 왜 이게 안 되는지 확인하려고 만든 실험용 코드.
실행: python server.py  →  http://localhost:8000/api/visits
"""
import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer

visits = 0  # 서버가 켜져 있는 동안 메모리에 기억하는 숫자


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        global visits

        if self.path == "/api/visits":
            visits += 1  # 요청이 올 때마다 "서버가" 계산한다
            body = {
                "message": "서버가 이 응답을 지금 막 만들었어요 🌲",
                "visits": visits,
                "server_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            }
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(data)
        else:
            self.send_response(404)
            self.end_headers()


if __name__ == "__main__":
    print("서버 시작: http://localhost:8000/api/visits  (끄려면 Ctrl+C)")
    HTTPServer(("localhost", 8000), Handler).serve_forever()
