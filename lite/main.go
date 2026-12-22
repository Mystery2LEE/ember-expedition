// 잿불 원정대 가벼운 실행기: 게임 파일을 이 컴퓨터 안에서만 열고, 설치된 Edge 나 Chrome 을 앱 창으로 띄운다
package main

import (
	"embed"
	"fmt"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

//go:embed app
var files embed.FS

const id = "ember-expedition"

func browser() string {
	if b := os.Getenv("EMBER_BROWSER"); b != "" {
		return b
	}
	for _, sub := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
		for _, root := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
			p := filepath.Join(os.Getenv(root), sub)
			if _, err := os.Stat(p); err == nil {
				return p
			}
		}
	}
	return ""
}

func running(url string) bool {
	c := http.Client{Timeout: time.Second}
	r, err := c.Get(url + "/healthz")
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64))
	return string(b) == id
}

func main() {
	for ext, t := range map[string]string{".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".glb": "model/gltf-binary", ".woff2": "font/woff2"} {
		mime.AddExtensionType(ext, t) // Windows 레지스트리의 잘못된 형식 설정을 무시한다
	}
	root, _ := fs.Sub(files, "app")
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) { fmt.Fprint(w, id) })
	h := http.FileServer(http.FS(root))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		h.ServeHTTP(w, r)
	})
	url, serving := "", false
	for port := 47821; port < 47831 && url == ""; port++ { // 저장 기록이 주소에 묶이므로 늘 같은 포트를 먼저 쓴다
		u := fmt.Sprintf("http://127.0.0.1:%d", port)
		if l, err := net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", port)); err == nil {
			go http.Serve(l, mux)
			url, serving = u, true
		} else if running(u) {
			url = u
		}
	}
	page := url + "/?net=p2p"
	if b := browser(); b != "" {
		dir, _ := os.UserCacheDir()
		cmd := exec.Command(b, append([]string{"--app=" + page, "--user-data-dir=" + filepath.Join(dir, "EmberExpedition"), "--no-first-run", "--no-default-browser-check", "--start-maximized", "--autoplay-policy=no-user-gesture-required"}, os.Args[1:]...)...)
		t := time.Now()
		if cmd.Run() == nil && time.Since(t) > 5*time.Second {
			return // 게임 창을 닫으면 함께 끝난다
		}
		if time.Since(t) > 5*time.Second || !serving {
			return
		}
	} else {
		exec.Command("rundll32", "url.dll,FileProtocolHandler", page).Start()
	}
	if serving {
		time.Sleep(6 * time.Hour) // 이미 열려 있던 브라우저가 창을 넘겨받은 경우
	}
}
