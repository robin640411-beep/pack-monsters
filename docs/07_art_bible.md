# 07｜美術聖經、方案 3 盲盒貼紙卡框與三區霓虹工位視覺規格書（Art Bible v5.0）

> **所屬專案**：《卡包怪物》（Pack Monsters）  
> **核心風格**：**3D 設計師軟膠盲盒潮玩風（Designer Vinyl Toy / Sofubi Blind-Box）× 復古霓虹卡店實體閃卡**  
> **完整圖庫資產**：`assets/cards/*.jpg`（**170/170 張無框怪獸立繪**）｜`assets/packs/*.jpg`（**17/17 款 3D 鋁箔卡包**）｜[art_gallery.html](file:///Users/robin/%E5%8D%A1%E5%8C%85%E6%80%AA%E7%89%A9/assets/art_gallery.html)｜[pack_gallery.html](file:///Users/robin/%E5%8D%A1%E5%8C%85%E6%80%AA%E7%89%A9/assets/pack_gallery.html)｜[card_showcase.html](file:///Users/robin/%E5%8D%A1%E5%8C%85%E6%80%AA%E7%89%A9/assets/card_showcase.html)

---

## 1. 統一視覺語言與 100% 資產無損沿用鐵律（Core Visual Pillars）

`v5.0` 肉鴿增量版 **100% 完整沿用**已產製完畢的 170 張怪獸立繪與 17 款鋁箔卡包圖檔；由於場上編制由舊版單排 5 格（`68px`）升級為 **`3×3` 三區九宮格（每排僅 3 張，單卡寬度放大至 `96px ～ 108px`）**，軟膠公仔材質與貼紙細節在手機螢幕上的視覺表現力反而大幅提升！

1. **造型比例（Vinyl Toy Silhouette）**：維持 **2～2.5 頭身**圓潤厚實的設計師公仔比例（Pop Mart / Sofubi 軟膠怪獸），主體剪影佔畫面 55%～70%，在 `100px` 九宮工位上一眼秒認種族與角色。
2. **觸感材質庫（Tactile Materials）**：
   - **軟泥／糖怪／骰靈**：半透明果凍樹脂、高折射多面壓克力、內部懸浮氣泡與糖霜顆粒。
   - **發條／恐龍／中立**：霧面微珠光軟膠（Sofubi）、拉絲黃銅齒輪鐵皮、溫潤烤漆光澤。
   - **怪談／街機／龍裔**：復古泛黃卡紙＋霓虹自發光鬼火、3D 亮面體素方塊、奢華金屬電鍍與彩虹全息箔翼。
3. **立繪與 UI 徹底分離（Clean Full-Bleed Art）**：
   - `assets/cards/*.jpg` 與 `assets/packs/*.jpg` 全數為 **3:4 直式純淨無字立繪**，所有數值貼標、星級邊框、環形冷卻條、全息雷射 Shader 與斜貼刀模貼紙皆由前端 UI 層動態疊加。
4. **三層零重疊構築視覺編碼**：
   - **星級外框（1★～5★）**：`1★ 雲霧白 (#E2E8F0)` → `2★ 薄荷綠 (#34D399)` → `3★ 電光藍 (#3B82F6)` → `4★ 霓虹紫 (#C026D3)` → `5★ 流光金 (#F59E0B)`。
   - **✨ 三連跨族閃卡**：全卡覆蓋動態傾斜全息彩虹雷射膜（Holo Foil Sheen），技能欄頂部烙印「**跨族閃卡特技塗鴉橫幅**」並展開第 3 格貼紙槽。
   - **🏷️ 獨家電路貼紙**：採「實體白邊刀模貼紙（Die-Cut White-Border Sticker）」樣式，以 `-8° ~ +10°` 微斜貼於卡框右上角並略微探出邊界，帶立體投影。
   - **⚡ 異變錯印卡**：卡面疊加青紅 RGB 色差微錯位（Chromatic Aberration）與復古 CRT 掃描紋。

---

## 2. 八大種族＋中立色票與標準化立繪索引（Style Anchors）

**共用基底風格前綴（Master Style Prefix，記錄於 `data/art_prompts.json`）**：
> `3D designer vinyl toy figurine, Pop Mart and sofubi blind-box collectible aesthetic, chunky cute rounded proportions, tactile satin-gloss vinyl and translucent resin materials, warm studio rim lighting inside a cozy midnight retro card shop, centered hero silhouette, 3:4 portrait illustration, soft bokeh background, clean full-bleed art, strictly NO text, NO letters, NO numbers, NO UI, NO border or card frame.`

| # | 種族 | 主色票 (Hex) | 原型代表卡 | 正式圖庫路徑 (`assets/cards/`) | 核心材質與增量視覺回饋特效 |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 1 | 🟢 扭蛋軟泥 (`goo`) | `#22C55E` | `goo_01` **果凍小球** | `goo_01.jpg` ~ `goo_18.jpg` | 萊姆綠果凍氣泡；觸發分身連跳時彈出半透明果凍殘影連跳 |
| 2 | ⚙️ 發條玩具 (`clockwork`) | `#F97316` | `clk_05` **防禦齒輪** | `clk_01.jpg` ~ `clk_18.jpg` | 琥珀橘烤漆與黃銅發條；推進同列時射出青金色齒輪電弧 |
| 3 | 🎲 桌遊骰靈 (`dicefolk`) | `#EC4899` | `dic_05` **骰子射手** | `dic_01.jpg` ~ `dic_18.jpg` | 桃紅壓克力多面骰；跳動爆擊時卡頂彈出霓虹 3D 骰子與 `777` 金光 |
| 4 | 👻 舊卡怪談 (`spirit`) | `#8B5CF6` | `spi_09` **聚魂燈籠** | `spi_01.jpg` ~ `spi_18.jpg` | 泛黃卡套與紫鬼火；燃盡謝幕時化為紫焰符文爆開並由幽靈霧氣重塑 |
| 5 | 🍬 零食糖怪 (`sweet`) | `#F472B6` | `swt_09` **彩虹糖販賣機** | `swt_01.jpg` ~ `swt_18.jpg` | 草莓粉糖果扭蛋；自動投餵時拋出拋物線彩色軟糖彈入櫥窗怪口中 |
| 6 | 🦖 盒玩恐龍 (`dino`) | `#10B981` | `din_13` **棘背巨獸** | `din_01.jpg` ~ `din_18.jpg` | 翡翠綠 Sofubi 軟膠；釋放地震波時產生橘綠同心圓衝擊波紋 |
| 7 | 👾 像素街機 (`arcade`) | `#06B6D4` | `arc_14` **搖桿必殺技** | `arc_01.jpg` ~ `arc_18.jpg` | 電競青 3D 體素；突破里程碑時噴出 8-bit `LEVEL UP!` 字樣與像素金幣 |
| 8 | 🔥 幻彩龍裔 (`dragon`) | `#EF4444` | `drg_17` **初版全息神龍** | `drg_01.jpg` ~ `drg_18.jpg` | 熾紅流金全息龍翼；與手牌未拆鋁箔包之間連接金色全息乘區光鏈 |
| 9 | ⭐ 中立萬用 (`neutral`) | `#F59E0B` | `neu_03` **卡店招財貓** | `neu_01.jpg` ~ `neu_26.jpg` | 溫潤奶白烤漆與金幣；招財與雙倍結算時綻放暖金聚光燈 |

---

## 3. v5.0 卡框與 `3×3` 三區霓虹舞台視覺規範（Neo-Brutalist Pop Toy）

延續定案 **方案 3「街機潮流盲盒貼紙風」**，針對 `v5.0` 三區自動增量系統升級雙角數值貼標與桌面三區燈光語彙：

### 3.1 卡面雙角撞色貼標與外圈冷卻光環
- **外框與硬派偏移陰影**：`3.5px` 深黑描邊（`#09090D`）＋ 星級主色硬偏移陰影；營業通電後，黑框外圍緊貼一圈 **`4px` 高亮霓虹冷卻進度環（Cooldown Progress Ring）**。
- **左下亮黃黑字斜角貼標（`#FACC15` / `#09090D`，`-3°` 微斜）**：
  - 統一顯示 **`⚡ 產能 P`**（如 `⚡46`；吃糖或成長後數字轉為翠綠/流金放大跳動）。
- **右下情境智慧斜角貼標（`+3°` 微斜，帶 `3px` 黑描邊）**：
  - 在手牌／拆包預覽時：顯示 **`⏱️ 冷卻秒數`**（如 `⏱️2.4s`，白底深藍字）；
  - 拖入 **🌟 櫥窗區** 時：顯示實際加速後冷卻 `⏱️1.8s`；
  - 拖入 **📢 舞台區** 時：切換為洋紅白字 **`📢 +2.8`**（或獨立乘區 `✖️1.35`），直覺呈現舞台倍率火力；
  - 拖入 **⚙️ 後台區** 時：切換為電競青黑字 **`⚙️ 34%`**，直覺呈現對同直列上方的推進幅度！

### 3.2 三大特定區域的絨布桌面霓虹識別（Zone Color Coding）
在深森林綠／午夜藍低飽和絨布桌墊（`#0F172A`）上，三排工位框各自鑲嵌高辨識度霓虹導光條與底板微紋，讓玩家在盲排與 `4x` 高速營業時永遠不會看錯區域：
1. **🌟 上排・櫥窗展示區（Showcase）**：**流光琥珀金導光框（`#F59E0B`）**，背景微印玻璃聚光燈束圖騰，跳動時向上噴出金色籌碼分數流。
2. **📢 中排・霓虹舞台區（Neon Stage）**：**霓虹洋紅紫導光框（`#EC4899` → `#C026D3`）**，工位與工位之間印有發光的 **`▶` 左至右傳導箭頭**，每次結算依序由左向右亮起乘算波紋。
3. **⚙️ 下排・後台動力區（Backstage）**：**電競超頻青導光框（`#06B6D4`）**，工位頂端印有垂直向上的 **`▲` 同直列供電接點**，跳動時沿直列向上射出青色超頻電流。
