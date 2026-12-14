# Zuiko Live2D Studio

**[直接在瀏覽器體驗 Zuiko](https://colorzuiko.github.io/Live2D/)**　使用支援 WebGL2 的瀏覽器。移動游標或在畫面上拖曳即可互動，點選「展示」可觀看自動演出。只有使用面捕或音捕時才需要攝影機或麥克風權限。

Zuiko 是以 47 個透明圖層組成的互動角色。工作台在瀏覽器以 WebGL2 變形、合成圖層，支援游標跟隨、鏡頭面捕、語音嘴型及手動調整。左上角可切換 Zuiko 和原版 LangCore 角色。

![Zuiko 工作台桌面預覽](docs/zuiko-desktop.png)

## 在本機啟動

使用 Node.js 22 與 npm。在專案根目錄執行以下指令，再開啟終端機顯示的網址。

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

執行 `npm run build` 可產生 `dist/`，再用 `npm run preview -- --host 127.0.0.1` 預覽。macOS 使用者完成建置後，也可在已安裝 Python 3 的環境下雙擊 `Zuiko Studio.command` 開啟本機工作台。

## GitHub Pages 部署

網站從 `gh-pages` 分支的根目錄發布。更新網站時，在 `main` 的乾淨工作目錄執行 `npm ci` 和 `npm run build`，將 `dist/` 的內容放在部署分支根目錄，保留空白的 `.nojekyll` 檔案。Vite 使用相對路徑，讓模型、貼圖和面捕檔案從 `/Live2D/` 載入。

## 操作

- **游標跟隨**　移動滑鼠或在手機畫面上拖曳，觀察視線、頭部與身體轉向。使用滾輪或雙指縮放。
- **展示與手動**　展示模式會自動轉頭、眨眼和做出嘴型。手動模式可調整眼睛開合、眉形、頭部角度與 A、I、U、E、O 嘴型。
- **說話與音捕**　輸入文字以瀏覽器語音朗讀，或開啟麥克風，依音量控制嘴巴開合。使用內建模型與瀏覽器朗讀無須 Gemini 金鑰。
- **面捕**　使用 localhost 或 HTTPS 開啟工作台，允許攝影機權限後即可校準。MediaPipe 模型及 WASM 隨專案提供。
- **物理與圖層**　調整髮絲阻尼、衣物及望遠鏡擺動。可逐層檢視透明素材，或開啟線框查看變形網格。

<img src="docs/zuiko-mobile.png" width="300" alt="手機表情控制面板">

## 模型與原始碼

[Zuiko 模型設定](public/zuiko/rig.json) 記錄圖層順序、支點、剪裁遮罩和網格密度。[動作綁定](src/engine/zuiko.ts) 將頭頸、五官、四肢、服裝、掛帶與望遠鏡連動。[物理引擎](src/engine/physics.ts) 計算髮絲與衣物的慣性。此專案使用自訂 WebGL2 模型格式，沒有 Cubism 的 `.moc3` 檔。

## 來源與授權

本專案以 [Misakago/langcore-live2d-studio 的 48d1f52 版本](https://github.com/Misakago/langcore-live2d-studio/tree/48d1f52443e6e34fe2fb3dc77a8881f757ec4b5d) 為基礎，加入 Zuiko 的模型、動作綁定及角色切換。原版說明收錄於 [README.upstream.md](README.upstream.md)。

- 工作台程式碼沿用 [AGPL-3.0](LICENSE)。[LICENSE-MIT](LICENSE-MIT) 保留本儲存庫建立時的 MIT 文件，不取代上游授權。
- 原版角色、展示素材及第三方資源的條款見 [ASSETS_LICENSE.md](ASSETS_LICENSE.md)。Zuiko 角色圖層與展示圖另列於 `public/zuiko/` 和 `docs/zuiko-*.png`，不屬於原版 LangCore 素材。
