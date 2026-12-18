# Zuiko Live2D Studio

**[直接在瀏覽器體驗 Zuiko](https://colorzuiko.github.io/Live2D/)**　使用支援 WebGL2 的瀏覽器。移動游標或在畫面上拖曳即可互動，點選「展示」可觀看自動演出。只有使用面捕或音捕時才需要攝影機或麥克風權限。

Zuiko 是以 47 個透明圖層組成的互動角色。工作台在瀏覽器以 WebGL2 變形、合成圖層，支援游標跟隨、鏡頭面捕、語音嘴型及手動調整。左上角可切換 Zuiko、Phebe、Rollei、Reiun 和語核醬（LangCore）。

![Zuiko 工作台桌面預覽](docs/zuiko-desktop.png)

## 在本機啟動

使用 Node.js 22 與 npm。在專案根目錄執行以下指令，再開啟終端機顯示的網址。

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

執行 `npm run build` 可產生 `dist/`，再用 `npm run preview -- --host 127.0.0.1` 預覽。macOS 使用者完成建置後，也可在已安裝 Python 3 的環境下雙擊 `Zuiko Studio.command` 開啟本機工作台。

## Rollei 雙角度立繪

[開啟正面](https://colorzuiko.github.io/Live2D/?character=rollei) · [開啟左 45°](https://colorzuiko.github.io/Live2D/?character=rollei45) · [查看前後披肩圖層](docs/rollei-layers.png)

在左上角選 **Rollei**，開啟「表情」後選「正面」或「左 45°」。也可以在本機工作台網址加上 `?character=rollei` 或 `?character=rollei45`。在手機上，「表情」位於底部工具列。

![Rollei 左前 45° 的披肩與雙袖圖層](docs/rollei-layers.png)

- **表情**　兩個角度共用 01–60，可搜尋編號或中英文名稱。切換角度時保留表情、搜尋、連播、縮放和手動參數。53 和 60 播放時閉合角色左眼。09、21、31 只呈現臉部表情。使用 `window.rollei.list()`、`window.rollei.play(35)`、`window.rollei.active` 和 `window.rollei.reset()` 也能操作。
- **圖層**　[正面](public/rollei/front.json) 有 78 層，[左 45°](public/rollei/left.json) 有 80 層。每個角度各有 10 個 PSD 備用眼球零件留在原始素材包。左 45° 的「圖層 → 身體」可分開調整肩前披肩和肩後披肩。切換角度時分別記錄顯示與透明度，「匯出」將目前角度的設定寫進 JSON。
- **物理**　每個角度有 12 個活動髮層，可分別調整「瀏海擺幅」和「長髮飄動」。Rollei 與 Phebe 共用[待機與物理控制](src/engine/phebeMotion.ts)。[Rollei 動作綁定](src/engine/rollei.ts) 使用各角度的五官、衣服與髮根座標。

一般建置直接使用 `public/rollei/`。修改原始拆件後，從專案根目錄執行 `node scripts/pack-rollei.mjs ../Rollei/Live2D` 重新匯入，再執行 `npm run build`。使用 Node.js 22.17 以上執行 `node --experimental-strip-types scripts/check-rollei.mjs` 可驗證兩套圖層、表情、嘴型、髮束和網格。

## Phebe 2.3 雙角度立繪

[開啟正面](https://colorzuiko.github.io/Live2D/?character=phebe) · [開啟左向 45°](https://colorzuiko.github.io/Live2D/?character=phebe45) · [查看兩套髮層](docs/phebe-hair.png)

![Phebe 淡笑表情的正面和左向 45° 預覽](docs/phebe-views.png)

在左上角選 **Phebe**。桌面在左側「表情」標題旁切換「正面」與「左 45°」，手機先打開底部的「表情」。兩個角度共用 01–60 表情清單。可搜尋編號、中文或英文名稱，按 Enter 套用。切換角度會保留表情、連播、搜尋、縮放及手動參數。兩個角度的貼圖彼此獨立，圖層可見度和透明度依角度分開記錄。選擇其他角色後，工作台會重設表情。

本機工作台網址可以加上 `?character=phebe` 或 `?character=phebe45`。角度切換會更新網址。重新整理後保留朝向，從預設表情開始。載入後可呼叫 `window.phebe.play(35)`、`window.phebe.active`、`window.phebe.list()` 和 `window.phebe.reset()`。

[正面](public/phebe/front.json) 和 [左向](public/phebe/left.json) 使用獨立立繪和共用的[五官動畫控制](src/engine/phebe.ts)。支援視線、眨眼、嘴型和說話，並透過[待機控制](src/engine/phebeMotion.ts)帶動肩頸起伏、頭髮、身體擺動及胸部回彈。「圖層 → 頭髮」可分別預覽及調整每個角度的 11 個髮層。「物理」面板可獨立調節「瀏海擺幅」和「長髮飄動」或關閉待機動態。表情不附帶手勢。53、60 在播放時只閉合角色左眼。圖層面板的左右依角色自身判定。

## Reiun 的 60 個表情

[直接開啟 Reiun 工作台](https://colorzuiko.github.io/Live2D/?character=reiun)，或在本機網址加上 `?character=reiun`。桌面左方或手機底部的「表情」可搜尋編號、中文或英文名稱。點選表情會播放動作，再按一次會重播。播放鍵會從目前項目開始，每 1.9 秒換到下一個表情，直到 60。按回轉箭頭恢復預設。切換「基本表情」可使用通用參數表情。

[Reiun 模型](public/reiun/rig.json) 包含 48 層。其中 3 張圖集按列儲存 60 組眼眉、嘴型與局部效果，單格尺寸記在 `bounds`，每邊格數記在 `atlasGrid`。[表情時間軸](src/engine/expressions.ts) 驅動入場、眉眼、嘴型和局部動作。53 和 60 在休止時睜眼，播放時只閉合角色左眼。語音暫時接手嘴型，手動修改五官或選母音會退出編號表情。

在 Reiun 載入完成後，可以在同一頁呼叫下列介面。切換角色時會卸載介面。

```js
window.reiun.list()      // 取得 01–60 的編號與中英文名稱
window.reiun.play('07')  // 興奮
window.reiun.play(60)    // 吐舌眨眼
window.reiun.active      // 目前編號，預設狀態為 null
window.reiun.reset()     // 恢復預設
```

`play` 接受 1 至 60 的整數或字串，成功回傳 `true`，無效編號回傳 `false` 並保留原表情。播放完全在瀏覽器執行，無須 Gemini 金鑰。人偶使用專案的 WebGL2 模型格式。

## GitHub Pages 部署

網站從 `gh-pages` 分支的根目錄發布。更新網站時，在 `main` 的乾淨工作目錄執行 `npm ci` 和 `npm run build`，將 `dist/` 的內容放在部署分支根目錄，保留空白的 `.nojekyll` 檔案。Vite 使用相對路徑，讓模型、貼圖和面捕檔案從 `/Live2D/` 載入。

## 操作

- **游標跟隨**　移動滑鼠或在手機畫面上拖曳，觀察視線、頭部與身體轉向。使用滾輪或雙指縮放。
- **展示與手動**　展示模式會自動轉頭、眨眼和做出嘴型。手動模式可調整眼睛開合、眉形、頭部角度與 A、I、U、E、O 嘴型。
- **說話與音捕**　輸入文字以瀏覽器語音朗讀，或開啟麥克風，依音量控制嘴巴開合。使用內建模型與瀏覽器朗讀無須 Gemini 金鑰。
- **面捕**　使用 localhost 或 HTTPS 開啟工作台，允許攝影機權限後即可校準。MediaPipe 模型及 WASM 隨專案提供。
- **物理與圖層**　調整髮絲阻尼、衣物及望遠鏡擺動。可逐層檢視透明素材，或開啟線框查看變形網格。

<img src="docs/zuiko-mobile.png" width="300" alt="手機表情控制面板">

## 胸部晃動

在桌面右側或手機底部選「物理」，開啟「物理引擎」及「胸部晃動」。切到「展示」或上下移動游標，觀察動作停下後的回彈。五個角色共用控制項，角色切換時清除前一個角色的慣性。桌面雙擊滑桿可恢復預設值。

| 控制項 | 預設 | 效果 |
| --- | --- | --- |
| 晃動幅度 | 1.00× | 控制位移大小，設為 0 即停止 |
| 回彈阻尼 | 0.55 | 數值越高，來回擺動越少 |
| 回彈頻率 | 1.65 Hz | 數值越高，回彈越快 |

[物理模組](src/engine/bustPhysics.ts) 根據轉身、抬頭、傾斜與自然呼吸更新左右兩組二維阻尼彈簧。載入時依各角色的原圖座標為上衣和配件計算網格權重。更換原圖尺寸或衣服位置後，請重新校準 `garments`。關閉功能或暫停超過 120 毫秒會清除慣性。匯出的 `rig.json` 中，`physicsConfig` 記錄設定，`currentParams` 的 `ParamBustRX`、`ParamBustRY`、`ParamBustLX` 和 `ParamBustLY` 記錄當前位移。

使用 Node.js 22.17 以上執行 `node --experimental-strip-types scripts/check-bust.mjs` 可驗證影格率、關閉、復位、回彈衰減，以及語核醬、Zuiko、Reiun 和 Rollei 雙角度的衣物網格。

## 模型與原始碼

[Zuiko 模型設定](public/zuiko/rig.json) 記錄圖層順序、支點、剪裁遮罩和網格密度。[動作綁定](src/engine/zuiko.ts) 將頭頸、五官、四肢、服裝、掛帶與望遠鏡連動。[物理引擎](src/engine/physics.ts) 計算髮絲與衣物的慣性。此專案使用自訂 WebGL2 模型格式，沒有 Cubism 的 `.moc3` 檔。

## 來源與授權

本專案以 [Misakago/langcore-live2d-studio 的 48d1f52 版本](https://github.com/Misakago/langcore-live2d-studio/tree/48d1f52443e6e34fe2fb3dc77a8881f757ec4b5d) 為基礎，加入 Zuiko 的模型、動作綁定及角色切換。原版說明收錄於 [README.upstream.md](README.upstream.md)。

- 工作台程式碼沿用 [AGPL-3.0](LICENSE)。[LICENSE-MIT](LICENSE-MIT) 保留本儲存庫建立時的 MIT 文件，不取代上游授權。
- 原版角色、展示素材及第三方資源的條款見 [ASSETS_LICENSE.md](ASSETS_LICENSE.md)。Zuiko、Reiun、Phebe 和 Rollei 的模型分別位於 `public/zuiko/`、`public/reiun/`、`public/phebe/` 和 `public/rollei/`，相關展示圖位於 `docs/`，不屬於原版 LangCore 素材。
- 胸部物理改寫自 Peng Xiao 的 [Live2D Forge](https://github.com/pengx17/live2d-forge/blob/dbe5c02ea8b174c647b38ab6a19c6749e6760529/stage/k2d/engine.js#L657-L757)，沿用左右阻尼彈簧及局部衣物變形的做法。[原作者的 MIT 授權](public/live2d-forge-LICENSE.txt) 隨建置檔提供。
