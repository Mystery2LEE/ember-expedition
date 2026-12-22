package main

import (
	"os/exec"
	"syscall"
)

// 검은 명령 창이 잠깐 뜨지 않게 한다
func hide(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }
