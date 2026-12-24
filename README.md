# 잿불 원정대

최대 4인 협동 3D 핵 앤 슬래시 로그라이크. 설치 없이 브라우저에서 실행됩니다.

## 내려받기

**[Windows용 zip 받기 (0.11.1, 37MB)](https://github.com/Mystery2LEE/ember-expedition/raw/download/EmberExpedition-Lite.zip)**

압축을 모두 풀고 폴더 안의 exe를 두 번 클릭합니다. 파란 경고창이 뜨면 "추가 정보 → 실행"을 누릅니다. 파일은 `download` 브랜치에 있습니다.

## Windows 앱

`EmberExpedition.exe` 를 두 번 클릭합니다. 설치는 필요 없습니다. 방을 만들고 코드를 친구에게 알려 주면 네 명까지 인터넷으로 함께 합니다. 모두 같은 버전이어야 합니다. F11 전체 화면, F3 프레임 표시.

다시 빌드하려면 `desktop` 폴더에서 `npm install`, `npm run prepare-app`, `npm run dist` 를 실행합니다.

## 브라우저로 실행 (Node.js 필요)

1. [Node.js](https://nodejs.org) 18 이상을 설치합니다.
2. `start.bat` 을 두 번 클릭합니다.
3. 브라우저에서 `http://localhost:8080` 이 열립니다. 같은 와이파이의 친구는 검은 창에 표시된 주소로 들어오면 됩니다.

다른 네트워크의 친구와 하려면 이 폴더를 Node 를 지원하는 호스팅에 올리세요. 시작 명령은 `npm start`, 포트는 `PORT` 환경 변수를 따릅니다.

## 구조

- `src/data.js` 영웅, 적, 축복, 난이도 수치. 밸런스는 여기서 고칩니다.
- `src/skills.js` 기술 64개. 한 줄에 하나씩이고, 여기에 더하면 고르는 창과 야영지 목록에도 나옵니다.
- `src/sim.js` 전투 규칙. 방장 브라우저에서만 돌아갑니다.
- `src/motion.js` 영웅의 공격 동작. 휘두르는 순간과 효과의 순간을 맞춥니다
- `src/story.js` 이야기. 대사, 기록, 결말의 글이 모두 여기 있습니다
- `src/gates.js` 문에서 나오는 빛과 보스마다 다른 문. 조각을 코드로 빚습니다
- `src/bosses2.js` 구역마다 하나씩 더 있는 보스 다섯, `src/critters.js` 구역마다 사는 일반 적 열 종의 몸.
- `src/bosses.js` 먼저 만든 보스 다섯의 몸과 움직임. 조각을 코드로 빚습니다
- `src/level.js` 방 생성, 충돌, 길찾기
- `src/view.js` `stage.js` `fx.js` `assets.js` 화면
- `src/net.js` `codec.js` 연결과 전송 형식, `server/server.js` 중계 서버
- `tools/` 모델 추출과 자동 시험 스크립트

## 시험용 주소 옵션

`?room=4` 는 첫 보스 방부터 시작합니다. `?net=tab` 은 서버 없이 탭 두 개를 연결합니다. `?q=0` 은 낮은 그래픽입니다.

## 쓴 자료

- 3D 모델과 동작: KayKit Adventurers, Skeletons, Dungeon Remastered, Halloween Bits (Kay Lousberg, CC0)
- 3D 엔진: three.js 0.180 (MIT)
- 연결: PeerJS (MIT), 앱: Electron (MIT), 글꼴: Do Hyeon, Black Han Sans, IBM Plex Sans KR (OFL)
- 효과음(모두 CC0): lentikula Spell Impacts, LEGIT Audio Fire Staff, OpenGameArt ice spells, artisticdude RPG Sound Pack, Independent.nu 37 hits/punches, StarNinjas 칼과 방패 소리, Kenney Impact·RPG·Sci-fi Sounds, OpenGameArt 의 뼈·주문 묶음
- 음악(모두 CC0): RandomMind Medieval(The Old Tower Inn, Battle, Victory Theme), Juhani Junkala JRPG Music Pack(Army Approaching, Apocalypse)
- 원본을 자르고 크기를 맞추기만 했다. 만드는 방법은 `tools/mksounds.py`
