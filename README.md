# MON34 I 組｜幸運闖關棋（Flask + Three.js）

本版依《運算思維－紙本遊戲設計.pdf》校正紙本規則，並參照 `未命名文件.pdf`（Python 程式列印稿）補足題庫、答案及特殊格連鎖行為。Flask 是遊戲狀態、骰子、移動、問答與勝負的唯一權威；Three.js 負責 3D 棋盤、棋偶、場景與移動演出。

規則版本：`paper-design-aligned-1.1`

## 紙本規則與 Python 程式差異

| 項目 | 紙本設計 PDF | Python 程式列印稿 | 本專案採用 |
|---|---|---|---|
| 玩家順序 | 第 3 頁：自行決定順序（例如猜拳） | 使用 `random.shuffle` 洗牌 | 依開局輸入名稱順序；請玩家先自行決定順序再輸入 |
| 超過第 40 格 | 第 3 頁：若骰點會超過第 40 格，依照點數退後 | 第 3 頁程式：`new_pos = 40 - overflow`，按超出點數反彈 | 依紙本文字，從原位置往後退本次骰子點數 |
| 特殊移動 | 第 4 頁：6→10、15→20、17→22、25→20、30→35、33→28、37→32 | Python 程式有相同設定 | 七組全部照錄 |
| 問答格 | 第 5 頁：7、13、20、26、34；答錯退回原來位置 | 題庫及答案列於 Python 程式 | 保留五個問答格；答錯回到本次擲骰前位置 |
| 特殊格連鎖 | 紙本未明確說明連鎖 | `handle_tile_event` 在特殊移動後繼續檢查新位置 | 參照 Python 程式保留連鎖，例如 15→20 後進入 20 格問答 |
| 勝利條件 | 第 3 頁：最先抵達第 40 格獲勝 | 程式在到達 40 時判勝 | 抵達第 40 格即獲勝 |

### 超過終點的解讀說明

紙本第 3 頁寫的是「若骰的點數會使旗子超過第40格，則依照點數退後」；本版按字面解讀為**從擲骰前的位置往後退完整的骰子點數**。例如原位置 38 擲出 5，先退至 33；由於 33 格另有 33→28 特殊移動，最後停在 28。這與 Python 程式列印稿的「超出幾格就反彈幾格」不同，因此本版以紙本規則為準。

### 保留的程式細節

- 15→20、25→20：特殊移動後繼續檢查，因此會進入 20 格問答。
- 40 格剛好抵達：立即獲勝，不再處理其他格子事件。
- 答錯問答：退回該次擲骰前的位置，不是問答格的前一格。
- 骰子仍為 1～6 點；玩家人數為 2～4 人。

## 專案結構

```text
3d-web/
├─ app.py                 # Flask API 與網頁入口
├─ rules.py               # 純 Python 規則核心
├─ requirements.txt
├─ 啟動遊戲.bat
├─ 測試規則.bat
├─ README.md
├─ templates/
│  └─ index.html
├─ static/
│  ├─ style.css
│  └─ js/game.js          # Three.js 場景、棋偶、鏡頭、動畫、HUD
└─ tests/
   └─ test_rules.py
```

## Windows 啟動

需要 Python 3.10 以上，以及可連線至 CDN 載入 Three.js 的網路。也可直接雙擊 `啟動遊戲.bat` 自動建立虛擬環境、安裝套件並啟動。

```powershell
cd 3d-web
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app.py
```

在 Chrome 開啟：<http://127.0.0.1:5000>

若 PowerShell 不允許啟用虛擬環境，可改用：

```powershell
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py
```

## 操作方式

1. 選擇 2～4 位玩家並輸入名稱（可留空）。
2. 先自行決定玩家順序（例如猜拳），依照順序填寫名稱；第一位輸入者先行。
3. 當前玩家按「擲骰子」。
4. 若停在問答格，輸入答案後送出；答錯回到擲骰前的位置。
5. 第一位抵達 40 格者獲勝，按「重新開局」可再玩一局。
6. 可切換俯視鏡頭及開啟跳過動畫。

## API

- `POST /api/start`：`{"players":["玩家A","玩家B"]}`
- `GET /api/state`：取得目前公開狀態
- `POST /api/roll`：`{"version":狀態版本}`
- `POST /api/answer`：`{"version":狀態版本,"answer":"答案"}`
- `POST /api/restart`：清除本瀏覽器遊戲
- `GET /api/rules`：規則摘要

每次有效動作會增加 `version`；過時版本會被拒絕並回傳目前權威狀態。問答正解不包含在公開狀態中。

## 測試

```powershell
python -m unittest discover -s tests -v
```

測試涵蓋人數限制、依紙本規則超過終點後退完整骰點、玩家輸入順序、特殊格連鎖至 20 格問答、答錯回退、答對換手、抵達終點獲勝及過時版本拒絕。

## 技術與素材

- Flask：狀態、隨機骰點、回合、事件與勝負。
- Three.js：程序化幾何棋盤、旗串、市集棚、巡遊棋偶、燈光與攝影機。
- Three.js 由 jsDelivr CDN 載入；字型由 Google Fonts 載入。沒有付費 API 或付費素材。
- 棋盤、棋偶與場景裝飾均由程式程序化建立，沒有使用外部模型素材。

## 驗收狀態與限制

- [x] Flask 規則模組與 JSON API
- [x] 40 格棋盤、特殊格與問答格
- [x] 2～4 人、自行決定順序（依輸入順序）、骰子、超過終點後退、勝負與重開
- [x] 事件回傳與前端移動演出、跳過動畫、俯視切換
- [x] 伺服器版本號防止過時重送
- [x] 已依紙本遊戲設計 PDF 核對規則，並在本文件列出與 Python 程式的差異
- [ ] 尚未在目標 Windows Chrome 環境實際驗收 1280×720 與 390×844
- [ ] 尚未產生真實 Chrome 遊玩截圖；本交付不把未執行的瀏覽器測試宣稱為通過
- [ ] Three.js 與字型使用 CDN，首次載入需網路連線

本次執行結果：`python -m unittest discover -s tests -v` 共 9 項測試全部通過；`python -m py_compile app.py rules.py tests/test_rules.py` 通過；Three.js 前端 `node --check --input-type=module < static/js/game.js` 語法檢查通過。Flask API 冒煙測試未能執行：目前建置容器未安裝 Flask，且容器無法連外安裝套件；請依 Windows 啟動步驟安裝 `requirements.txt` 後實際啟動。容器可辨識 Chromium 144.0.7559.96，但因 Flask 無法載入且 CDN 無法連線，未進行 Chrome 遊戲畫面驗收或截圖。
