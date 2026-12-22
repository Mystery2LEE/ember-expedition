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
	"runtime"
	"strings"
	"time"
)

//go:embed app
var files embed.FS

const id = "ember-expedition"

// 빌드할 때 -X main.version=... 으로 넣는다
var version = "dev"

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

// 이 주소에서 돌고 있는 우리 실행기의 버전. 다른 프로그램이면 ok 가 거짓이고, 0.5.0 이하는 버전이 비어 있다
func running(url string) (v string, ok bool) {
	c := http.Client{Timeout: time.Second}
	r, err := c.Get(url + "/healthz")
	if err != nil {
		return "", false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64))
	name, v, _ := strings.Cut(string(b), " ")
	return v, name == id
}

// 뒤에 남아 있는 다른 버전의 실행기를 끝낸다. 그대로 두면 새 파일을 켜도 옛 게임이 열린다
func stopOld(url string) {
	c := http.Client{Timeout: time.Second}
	if r, err := c.Post(url+"/quit", "text/plain", nil); err == nil {
		r.Body.Close()
	}
	if runtime.GOOS == "windows" { // 0.5.0 이하는 /quit 을 모른다
		cmd := exec.Command("taskkill", "/F", "/FI", "IMAGENAME eq EmberExpedition-Lite*", "/FI", fmt.Sprintf("PID ne %d", os.Getpid()))
		hide(cmd)
		cmd.Run()
	}
}

func main() {
	for ext, t := range map[string]string{".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".glb": "model/gltf-binary", ".woff2": "font/woff2"} {
		mime.AddExtensionType(ext, t) // Windows 레지스트리의 잘못된 형식 설정을 무시한다
	}
	root, _ := fs.Sub(files, "app")
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) { fmt.Fprint(w, id+" "+version) })
	mux.HandleFunc("/quit", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.Header.Get("Origin") != "" { // 웹 페이지가 부르는 것은 받지 않는다
			http.Error(w, "", http.StatusForbidden)
			return
		}
		go func() { time.Sleep(100 * time.Millisecond); os.Exit(0) }()
	})
	h := http.FileServer(http.FS(root))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		h.ServeHTTP(w, r)
	})
	url, serving := "", false
	for port := 47821; port < 47831 && url == ""; port++ { // 저장 기록이 주소에 묶이므로 늘 같은 포트를 먼저 쓴다
		u := fmt.Sprintf("http://127.0.0.1:%d", port)
		listen := func() bool {
			l, err := net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", port))
			if err != nil {
				return false
			}
			go http.Serve(l, mux)
			url, serving = u, true
			return true
		}
		if listen() {
			break
		}
		if v, ok := running(u); ok && v == version {
			url = u
		} else if ok {
			stopOld(u)
			for i := 0; i < 15 && !listen(); i++ {
				time.Sleep(200 * time.Millisecond)
			}
		}
	}
	page := url + "/?net=p2p&v=" + version // 주소가 달라야 이미 열린 창이 옛 화면을 다시 쓰지 않는다
	if b := browser(); b != "" {
		dir, _ := os.UserCacheDir()
		cmd := exec.Command(b, append([]string{"--app=" + page, "--user-data-dir=" + filepath.Join(dir, "EmberExpedition"), "--no-first-run", "--no-default-browser-check", "--start-maximized", "--autoplay-policy=no-user-gesture-required",
			"--disable-features=WebRtcHideLocalIpsWithMdns", // 같은 공유기 안에서 바로 연결되게
			"--disable-background-mode",                     // 창을 닫으면 브라우저도 함께 끝나게
			"--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"}, os.Args[1:]...)...)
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
