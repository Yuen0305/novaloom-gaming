var te=Object.defineProperty;var ie=(i,e,a)=>e in i?te(i,e,{enumerable:!0,configurable:!0,writable:!0,value:a}):i[e]=a;var d=(i,e,a)=>ie(i,typeof e!="symbol"?e+"":e,a);(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const r of document.querySelectorAll('link[rel="modulepreload"]'))c(r);new MutationObserver(r=>{for(const p of r)if(p.type==="childList")for(const w of p.addedNodes)w.tagName==="LINK"&&w.rel==="modulepreload"&&c(w)}).observe(document,{childList:!0,subtree:!0});function a(r){const p={};return r.integrity&&(p.integrity=r.integrity),r.referrerPolicy&&(p.referrerPolicy=r.referrerPolicy),r.crossOrigin==="use-credentials"?p.credentials="include":r.crossOrigin==="anonymous"?p.credentials="omit":p.credentials="same-origin",p}function c(r){if(r.ep)return;r.ep=!0;const p=a(r);fetch(r.href,p)}})();const E=[{id:"multiplayer",zh:"多人對戰",en:"Multiplayer",descZh:"即時連線、開房互鬥與好友合作",descEn:"Real-time online rooms & co-op"},{id:"action",zh:"動作格鬥",en:"Action",descZh:"快節奏操作、忍豆對決與競技場",descEn:"Fast-paced combat & arena brawls"},{id:"rpg",zh:"角色扮演",en:"RPG",descZh:"角色成長、裝備道具與劇情任務",descEn:"Progression, gear & quests"},{id:"shooter",zh:"射擊槍戰",en:"Shooter",descZh:"瞄準射擊、彈幕與生存對決",descEn:"Aiming, arenas & bullet action"},{id:"puzzle",zh:"益智解謎",en:"Puzzle",descZh:"邏輯思考、機關破解與腦力挑戰",descEn:"Logic, brain teasers & deduction"},{id:"strategy",zh:"策略塔防",en:"Strategy",descZh:"運籌帷幄、陣地防守與資源調度",descEn:"Tactics, tower defense & planning"},{id:"racing",zh:"競速賽車",en:"Racing",descZh:"極速飄移、時間挑戰與賽道競逐",descEn:"Speed, drifting & time trials"},{id:"party",zh:"派對聚會",en:"Party",descZh:"歡樂混戰、輕鬆上手的聚會遊戲",descEn:"Chaotic & fun social games"},{id:"adventure",zh:"生存冒險",en:"Adventure",descZh:"探索未知世界、解鎖地圖與生存",descEn:"Exploration & survival worlds"},{id:"simulation",zh:"模擬經營",en:"Simulation",descZh:"打造基地、經營店鋪與養成模擬",descEn:"Building, tycoon & life sims"},{id:"rhythm",zh:"音樂節奏",en:"Rhythm",descZh:"跟著節拍點擊、考驗反應與律動",descEn:"Beat-synced timing challenges"},{id:"arcade",zh:"街機休閒",en:"Arcade",descZh:"隨時來一局的高分挑戰小遊戲",descEn:"Quick high-score arcade runs"},{id:"card",zh:"卡牌桌遊",en:"Card & Board",descZh:"牌組構築、回合對弈與經典桌遊",descEn:"Deckbuilders & tabletop classics"},{id:"horror",zh:"恐怖逃脫",en:"Horror",descZh:"懸疑氛圍、潛行追逐與密室逃脫",descEn:"Suspense, stealth & escape"}],D="pv_auth_token";function ae(){try{return localStorage.getItem(D)}catch{return null}}function j(i){try{i?localStorage.setItem(D,i):localStorage.removeItem(D)}catch{}}async function m(i,e){const a=new Headers((e==null?void 0:e.headers)||{}),c=ae();c&&a.set("Authorization",`Bearer ${c}`),e!=null&&e.body&&!(e.body instanceof FormData)&&!a.has("Content-Type")&&a.set("Content-Type","application/json");const r=await fetch(i,{...e,headers:a,credentials:"include"}),p=await r.json().catch(()=>({}));if(!r.ok)throw new Error(p.error||`HTTP_${r.status}`);return p}const u={me:()=>m("/api/auth/me"),login:(i,e)=>m("/api/auth/login",{method:"POST",body:JSON.stringify({username:i,password:e})}),register:(i,e,a)=>m("/api/auth/register",{method:"POST",body:JSON.stringify({username:i,displayName:e,password:a})}),logout:()=>m("/api/auth/logout",{method:"POST"}),listGames:i=>{var a;const e=new URLSearchParams;return i.category&&i.category!=="all"&&e.set("category",i.category),i.device&&i.device!=="all"&&e.set("device",i.device),i.accountSave&&e.set("accountSave","1"),(a=i.search)!=null&&a.trim()&&e.set("search",i.search.trim()),i.sort&&e.set("sort",i.sort),m(`/api/games?${e.toString()}`)},getGame:i=>m(`/api/games/${encodeURIComponent(i)}`),recordPlay:i=>m(`/api/games/${encodeURIComponent(i)}/play`,{method:"POST"}),heartbeat:(i,e)=>m(`/api/games/${encodeURIComponent(i)}/heartbeat`,{method:"POST",body:JSON.stringify({clientId:e})}),rateGame:(i,e)=>m(`/api/games/${encodeURIComponent(i)}/rate`,{method:"POST",body:JSON.stringify(e)}),postComment:(i,e)=>m(`/api/games/${encodeURIComponent(i)}/comments`,{method:"POST",body:JSON.stringify({body:e})}),toggleFavorite:i=>m(`/api/games/${encodeURIComponent(i)}/favorite`,{method:"POST"}),publishGame:i=>m("/api/games/publish",{method:"POST",body:i}),getProfile:()=>m("/api/account/profile"),adminOverview:()=>m("/api/admin/overview"),adminUpdateSettings:i=>m("/api/admin/settings",{method:"PATCH",body:JSON.stringify({requireApproval:i})}),adminPatchGame:(i,e)=>m(`/api/admin/games/${i}`,{method:"PATCH",body:JSON.stringify(e)}),adminDeleteGame:i=>m(`/api/admin/games/${i}`,{method:"DELETE"})},se={brandSub:"GAMING",navExplore:"探索遊戲",navCharts:"排行榜",navPublish:"發佈遊戲",navSdk:"帳號與存檔 SDK",navAccount:"我的帳號",navAdmin:"站長管理",searchPlaceholder:"搜尋遊戲名稱、標籤或創作者...",loginBtn:"登入",signupBtn:"註冊帳號",logoutBtn:"登出",sidebarToggle:"分類側欄",allCategories:"全部分類",filterDevice:"裝置相容",deviceAll:"不限裝置",deviceBoth:"手機＋電腦",deviceMobile:"手機觸控可玩",deviceDesktop:"僅限電腦鍵盤",filterCloudSave:"支援帳號存檔與道具",heroEyebrow:"精選主打作品",playNow:"立即遊玩",viewDetails:"評分與介紹",playingNow:"人在線",playsSuffix:"次遊玩",ratingsSuffix:"則評分",noRatingsYet:"尚無評分",sort_popular:"熱門人氣",sort_top_rated:"綜合最高分",sort_best_visuals:"畫面美術最佳",sort_best_controls:"操作手感最佳",sort_most_replayable:"最耐玩排行",sort_newest:"最新上架",sort_featured:"站長精選",axisOverall:"綜合總分",axisGameplay:"好玩度",axisVisuals:"畫面美術",axisControls:"操作手感",axisReplayability:"耐玩度",chartsHeading:"遊戲目錄與多維度排行",chartsSub:"支援依熱門、綜合星等、畫面、手感與耐玩度即時排序",browseCategories:"探索全部 14 大分類",browseCategoriesSub:"無論你想找雙人連線、動作格鬥、忍豆類道具收集或益智解謎，這裡皆可即點即玩。",emptyCategoryTitle:"這個篩選條件下還沒有上架遊戲",emptyCategoryDesc:"成為第一位在這個分類發佈作品的創作者！支援直接上傳 HTML5 ZIP 壓縮包或貼上外部遊戲網址。",publishFirstCta:"立即發佈第一款遊戲",sdkBannerTitle:"為未來《忍豆風雲 2》類型的帳號與道具遊戲做好準備",sdkBannerDesc:"所有上架至 NovaLoom Gaming 的遊戲皆可免費引入統一 SDK，一行程式碼取得玩家統一登入帳號、保存雲端道具背包與全站高分排行榜。",sdkBannerBtn:"查看創作者 SDK 文件",backToExplore:"返回遊戲庫",fullscreen:"全螢幕",openStandalone:"獨立視窗開玩",reloadGame:"重新載入",shareLink:"複製連結",copied:"已複製",favorite:"收藏",favorited:"已收藏",desktopOnlyWarning:"此遊戲標記為「僅限電腦鍵盤操作」，若目前使用手機瀏覽建議改用電腦獲得完整體驗。",aboutGame:"遊戲介紹",controlsGuide:"操作方式",rateThisGame:"為這款遊戲打分",rateLoginHint:"登入帳號後即可針對 4 個維度評分（每人每款限評 1 次，可隨時修改，確保榜單公正）。",submitRating:"送出四維度評分",ratingSaved:"已儲存你的評分！",leaderboardTitle:"高分排行榜",leaderboardEmpty:"尚無紀錄（串接 SDK 的遊戲分數會自動同步至此）。",commentsTitle:"玩家回饋與留言",commentPlaceholder:"寫下你的試玩心得、建議或發現的彩蛋...",postComment:"送出留言",noCommentsYet:"目前還沒有留言，搶先分享你的第一則試玩心得！",publishTitle:"發佈你的網頁遊戲",publishSub:"開放所有創作者上架！你可以直接上傳打包好的 HTML5 ZIP 檔案，或是連結已經架設好的遊戲網址。",publishLoginRequired:"請先登入或免費註冊帳號，即可發佈與管理你的遊戲作品。",hostingZip:"上傳 HTML5 壓縮包 (.zip)",hostingExternal:"嵌入外部遊戲網址",fieldTitleZh:"遊戲中文名稱 *",fieldTitleEn:"遊戲英文名稱（選填）",fieldTaglineZh:"一句話亮點介紹 *",fieldDescZh:"詳細玩法介紹",fieldControlsZh:"操作說明（手機／鍵盤按鍵）",fieldCategory:"遊戲分類（14 大類）",fieldDevice:"裝置相容性",fieldAccountSave:"此遊戲串接 NovaLoom Gaming 帳號與雲端道具存檔 SDK（如忍豆風雲類道具收集）",fieldTags:"標籤（以逗號分隔，最多 6 個）",fieldZip:"選擇 HTML5 遊戲 .zip 檔（內須包含 index.html，上限 50MB）*",fieldExternalUrl:"遊戲遊玩網址（https://...）*",fieldCover:"封面縮圖（16:9 佳，JPG / PNG / WebP）",fieldVideo:"預告短片（選填，MP4 / WebM，可顯示於首頁動態背景）",publishSubmit:"確認發佈遊戲",publishing:"上傳處理中...",publishSuccess:"遊戲發佈成功！正在前往遊戲頁...",publishPending:"已提交成功！目前站長開啟了審核模式，審核通過後將自動公開顯示。",authLoginTitle:"登入 NovaLoom Gaming 帳號",authRegisterTitle:"建立免費 NovaLoom Gaming 帳號",authUsername:"帳號 ID（3–20 碼英文、數字或底線）",authDisplayName:"顯示暱稱",authPassword:"密碼（至少 4 碼）",authSwitchToRegister:"還沒有帳號？免費註冊",authSwitchToLogin:"已有帳號？直接登入",authDemoTip:"站長預設帳號：yuen / 密碼：yuen1234",accountTitle:"我的玩家檔案與存檔中心",myFavorites:"我的收藏",myPublished:"我發佈的遊戲",myCloudSaves:"跨遊戲雲端存檔與道具背包",noCloudSaves:"尚未有支援雲端存檔的遊戲紀錄。未來遊玩支援帳號存檔的遊戲時，道具與進度會顯示於此。",adminTitle:"站長管理後台",adminRequireApproval:"開啟「投稿先審核再公開」模式（關閉時任何人發佈即自動上架）",adminFeatured:"設為主打精選",adminApprove:"核准上架",adminHide:"下架隱藏",adminDelete:"刪除",top10WallTitle:"本週 Top 10 焦點排行",top10WallSub:"結合人氣遊玩次數與四維度綜合評分"},oe={brandSub:"GAMING",navExplore:"Explore",navCharts:"Charts",navPublish:"Publish",navSdk:"Creator SDK",navAccount:"Account",navAdmin:"Admin",searchPlaceholder:"Search games, tags, or creators...",loginBtn:"Log in",signupBtn:"Sign up",logoutBtn:"Log out",sidebarToggle:"Categories",allCategories:"All Categories",filterDevice:"Device Support",deviceAll:"All Devices",deviceBoth:"Mobile + PC",deviceMobile:"Mobile Ready",deviceDesktop:"Keyboard Only",filterCloudSave:"Account Cloud Save & Items",heroEyebrow:"Featured Spotlight",playNow:"Play now",viewDetails:"Details & Ratings",playingNow:"playing",playsSuffix:"plays",ratingsSuffix:"ratings",noRatingsYet:"No ratings yet",sort_popular:"Most Popular",sort_top_rated:"Top Rated",sort_best_visuals:"Best Visuals",sort_best_controls:"Best Controls",sort_most_replayable:"Most Replayable",sort_newest:"New Releases",sort_featured:"Staff Picks",axisOverall:"Overall",axisGameplay:"Gameplay",axisVisuals:"Visuals",axisControls:"Controls",axisReplayability:"Replayability",chartsHeading:"Game Catalog & Multi-Axis Rankings",chartsSub:"Sort live across popularity, overall rating, visuals, controls, and replayability",browseCategories:"Browse All 14 Categories",browseCategoriesSub:"From multiplayer arenas and item-collecting action RPGs to puzzles and party games — instant play in browser.",emptyCategoryTitle:"No games published in this filter yet",emptyCategoryDesc:"Be the first creator to publish a game here! Upload an HTML5 ZIP bundle or link an external game URL.",publishFirstCta:"Publish the First Game",sdkBannerTitle:"Built for Account-Based & Item-Collecting Games",sdkBannerDesc:"Any game on NovaLoom Gaming can drop in our unified SDK to access player logins, per-game cloud inventories/items, and leaderboards in 5 lines of code.",sdkBannerBtn:"Read Creator SDK Docs",backToExplore:"Back to Catalog",fullscreen:"Fullscreen",openStandalone:"Open Standalone",reloadGame:"Reload",shareLink:"Copy Link",copied:"Copied",favorite:"Save",favorited:"Saved",desktopOnlyWarning:"This game is marked Keyboard Only. For the best controls, play on a desktop or laptop browser.",aboutGame:"About this Game",controlsGuide:"Controls",rateThisGame:"Rate this Game",rateLoginHint:"Log in to rate across 4 dimensions (one editable rating per account to keep charts fair).",submitRating:"Save 4-Axis Rating",ratingSaved:"Rating saved!",leaderboardTitle:"Leaderboard",leaderboardEmpty:"No scores submitted yet.",commentsTitle:"Player Feedback & Comments",commentPlaceholder:"Share feedback, tips, or bug reports with the creator...",postComment:"Post Comment",noCommentsYet:"No comments yet. Be the first to leave feedback!",publishTitle:"Publish Your Web Game",publishSub:"Open to all creators. Upload a self-contained HTML5 ZIP package or link an external web game.",publishLoginRequired:"Please log in or create a free account to publish and manage your games.",hostingZip:"Upload HTML5 ZIP (.zip)",hostingExternal:"External Game URL",fieldTitleZh:"Primary / Chinese Title *",fieldTitleEn:"English Title (Optional)",fieldTaglineZh:"Short Tagline *",fieldDescZh:"Full Description",fieldControlsZh:"Controls Guide (Mobile / Keyboard)",fieldCategory:"Category (14 Genres)",fieldDevice:"Device Compatibility",fieldAccountSave:"Uses NovaLoom Gaming Account & Cloud Save / Items SDK",fieldTags:"Tags (comma-separated, up to 6)",fieldZip:"HTML5 .zip package (must contain index.html, max 50MB) *",fieldExternalUrl:"Playable URL (https://...) *",fieldCover:"Cover Image (16:9 JPG / PNG / WebP)",fieldVideo:"Preview Video (Optional MP4 / WebM)",publishSubmit:"Publish Game",publishing:"Uploading...",publishSuccess:"Game published! Redirecting...",publishPending:"Submitted for admin approval! It will go live once approved.",authLoginTitle:"Log in to NovaLoom Gaming",authRegisterTitle:"Create Free NovaLoom Gaming Account",authUsername:"Username (3–20 letters, numbers, underscores)",authDisplayName:"Display Name",authPassword:"Password (min 4 chars)",authSwitchToRegister:"New here? Create an account",authSwitchToLogin:"Already have an account? Log in",authDemoTip:"Default Admin Account: yuen / yuen1234",accountTitle:"Player Profile & Cloud Saves",myFavorites:"Saved Games",myPublished:"Published Games",myCloudSaves:"Cross-Game Cloud Saves & Inventory",noCloudSaves:"No cloud save data yet. Items and progression from SDK-enabled games will appear here.",adminTitle:"Admin Moderation Console",adminRequireApproval:"Require admin approval before newly published games go public",adminFeatured:"Feature in Hero",adminApprove:"Approve",adminHide:"Hide",adminDelete:"Delete",top10WallTitle:"Top 10 Spotlight Charts",top10WallSub:"Ranked by live popularity and 4-axis community ratings"};let $=localStorage.getItem("pv_lang")||"zh-TW";$!=="zh-TW"&&$!=="en"&&($="zh-TW");const P=new Set;function S(){return $}function ne(i){$=i;try{localStorage.setItem("pv_lang",i)}catch{}document.documentElement.lang=i==="zh-TW"?"zh-Hant":"en",P.forEach(e=>e())}function re(){ne($==="zh-TW"?"en":"zh-TW")}function le(i){return P.add(i),()=>P.delete(i)}function t(i){return $==="zh-TW"?se[i]:oe[i]}function y(i){const e=E.find(a=>a.id===i);return e?$==="zh-TW"?e.zh:e.en:i}function K(i){const e=E.find(a=>a.id===i);return e?$==="zh-TW"?e.descZh:e.descEn:""}function J(i){return t(`sort_${i}`)}function M(i){return t(i==="both"?"deviceBoth":i==="mobile"?"deviceMobile":"deviceDesktop")}const o={menu:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',search:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',sun:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>',moon:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',globe:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',upload:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 16V4m0 0-4 4m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',arrowUpRight:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 17 17 7M7 7h10v10"/></svg>',arrowLeft:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M19 12H5m0 0 6-6m-6 6 6 6"/></svg>',phone:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',keyboard:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 15h10"/></svg>',cloud:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',star:'<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5 14.9 8.4l6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9L12 2.5Z"/></svg>',starOutline:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2.5 14.9 8.4l6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9L12 2.5Z"/></svg>',heart:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19.5 12.57 12 20l-7.5-7.43a5 5 0 1 1 7.5-6.57 5 5 0 1 1 7.5 6.57Z"/></svg>',heartFill:'<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M19.5 12.57 12 20l-7.5-7.43a5 5 0 1 1 7.5-6.57 5 5 0 1 1 7.5 6.57Z"/></svg>',maximize:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',refresh:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8m0-5v5h-5"/></svg>',share:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',pause:'<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',play:'<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5 19.5 12 6 19.5V4.5Z"/></svg>',volumeOff:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5 6 9H2v6h4l5 4V5Zm11 4-6 6m0-6 6 6"/></svg>',volumeOn:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5 6 9H2v6h4l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/></svg>',code:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/></svg>',shield:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>',user:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>',trophy:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 9H4a2 2 0 0 1-2-2V5h4m12 4h2a2 2 0 0 0 2-2V5h-4M6 4h12v6a6 6 0 1 1-12 0V4Zm6 12v4m-4 0h8"/></svg>',grid:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',close:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'},Y=["popular","top_rated","best_visuals","best_controls","most_replayable","newest","featured"];function n(i){return i.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function f(i){return S()==="en"?i.titleEn||i.titleZh:i.titleZh&&i.titleEn&&i.titleZh!==i.titleEn?`${i.titleEn} · ${i.titleZh}`:i.titleZh}function Q(i){return S()==="en"?i.taglineEn||i.taglineZh:i.taglineZh||i.taglineEn}function de(i){return S()==="en"?i.descriptionEn||i.descriptionZh:i.descriptionZh||i.descriptionEn}function X(i){return S()==="en"?i.controlsEn||i.controlsZh:i.controlsZh||i.controlsEn}class ce{constructor(){d(this,"root",document.getElementById("app"));d(this,"user",null);d(this,"theme",document.documentElement.getAttribute("data-theme")||"dark");d(this,"sidebarOpen",window.innerWidth>=1120);d(this,"view","explore");d(this,"activeSlug","");d(this,"selectedCategory","all");d(this,"selectedDevice","all");d(this,"accountSaveOnly",!1);d(this,"selectedSort","popular");d(this,"searchQuery","");d(this,"games",[]);d(this,"categoryCounts",{});d(this,"activeGame",null);d(this,"activeComments",[]);d(this,"activeLeaderboard",[]);d(this,"profileData",null);d(this,"adminData",null);d(this,"authModalMode","closed");d(this,"authError","");d(this,"draftRating",{gameplay:5,visuals:5,controls:5,replayability:5});d(this,"ratingSavedNotice",!1);d(this,"publishNotice",null);d(this,"publishHostingType","zip");d(this,"heroVideoPaused",!1);d(this,"heroVideoMuted",!0);d(this,"heartbeatTimer",null);d(this,"clientId",`pv_${Math.random().toString(36).slice(2,10)}`);le(()=>this.render()),window.addEventListener("popstate",()=>{this.syncRouteFromUrl(),this.loadCurrentRouteData()}),this.init()}async init(){this.syncRouteFromUrl();try{const e=await u.me();this.user=e.user}catch{this.user=null}await this.loadCurrentRouteData()}syncRouteFromUrl(){const e=window.location.pathname;this.stopHeartbeat(),e.startsWith("/game/")?(this.view="game",this.activeSlug=decodeURIComponent(e.slice(6).replace(/\/+$/,""))):e==="/charts"?this.view="charts":e==="/publish"?this.view="publish":e==="/sdk"?this.view="sdk":e==="/account"?this.view="account":e==="/admin"?this.view="admin":this.view="explore"}navigate(e){window.location.pathname+window.location.search!==e&&window.history.pushState({},"",e),this.syncRouteFromUrl(),window.scrollTo({top:0}),this.loadCurrentRouteData()}toggleTheme(){this.theme=this.theme==="dark"?"light":"dark",document.documentElement.setAttribute("data-theme",this.theme);try{localStorage.setItem("pv_theme",this.theme)}catch{}this.render()}stopHeartbeat(){this.heartbeatTimer!==null&&(clearInterval(this.heartbeatTimer),this.heartbeatTimer=null)}async loadCurrentRouteData(){var e;this.view==="explore"||this.view==="charts"?await this.refreshCatalog():this.view==="game"?await this.loadGameDetail(this.activeSlug):this.view==="account"?(this.user&&(this.profileData=await u.getProfile().catch(()=>null)),this.render()):this.view==="admin"?(((e=this.user)==null?void 0:e.role)==="admin"&&(this.adminData=await u.adminOverview().catch(()=>null)),this.render()):this.render()}async refreshCatalog(){try{const e=await u.listGames({category:this.selectedCategory,device:this.selectedDevice,accountSave:this.accountSaveOnly,search:this.searchQuery,sort:this.selectedSort});this.games=e.games,this.categoryCounts=e.categoryCounts}catch{this.games=[]}this.render()}async loadGameDetail(e){try{const a=await u.getGame(e);this.activeGame=a.game,this.activeComments=a.comments,this.activeLeaderboard=a.leaderboard,this.ratingSavedNotice=!1,a.game.userRating?this.draftRating={...a.game.userRating}:this.draftRating={gameplay:5,visuals:5,controls:5,replayability:5},u.recordPlay(e).catch(()=>{}),u.heartbeat(e,this.clientId).catch(()=>{}),this.stopHeartbeat(),this.heartbeatTimer=window.setInterval(()=>{u.heartbeat(e,this.clientId).catch(()=>{})},12e3)}catch{this.activeGame=null}this.render()}renderDeviceBadge(e){return e==="both"?`<span class="pv-device-badge">${o.phone}${o.keyboard}<span>${M(e)}</span></span>`:e==="desktop"?`<span class="pv-device-badge">${o.keyboard}<span>${M(e)}</span></span>`:`<span class="pv-device-badge">${o.phone}<span>${M(e)}</span></span>`}renderGameCard(e,a){const c=e.coverUrl?`<img src="${n(e.coverUrl)}" alt="${n(f(e))}" loading="lazy" />`:`<div class="pv-card-fallback">
           <span style="font-size:11px;letter-spacing:0.14em;color:#8c8ca0;text-transform:uppercase">${n(y(e.category))}</span>
           <span style="font-size:15px;font-weight:800;color:#fff;margin-top:4px">${n(f(e))}</span>
         </div>`,r=e.ratings.count>0?`<span class="pv-star-inline">${o.star}${e.ratings.overall.toFixed(1)}</span>`:`<span>${t("noRatingsYet")}</span>`;return`
      <article class="pv-card" data-open-game="${n(e.slug)}">
        <div class="pv-card-thumb">
          ${c}
          <div class="pv-card-badges-tl">
            ${a?`<span class="pv-thumb-pill">#${a}</span>`:""}
            ${e.livePlayers>0?`<span class="pv-thumb-pill"><span class="pv-live-dot"></span>${e.livePlayers} ${t("playingNow")}</span>`:""}
          </div>
          <div class="pv-card-badges-br">
            ${e.usesAccountSave?`<span class="pv-thumb-pill">${o.cloud}<span>SDK</span></span>`:""}
          </div>
        </div>
        <div class="pv-card-meta">
          <div style="min-width:0;flex:1">
            <div class="pv-card-title">${n(f(e))}</div>
            <div class="pv-card-sub">
              <span>@${n(e.authorUsername)}</span>
              <span>·</span>
              <span>${n(y(e.category))}</span>
              <span>·</span>
              ${r}
            </div>
          </div>
          ${this.renderDeviceBadge(e.deviceSupport)}
        </div>
      </article>
    `}renderHeader(){var e;return`
      <header class="pv-header">
        <div class="pv-header-inner">
          <div class="pv-left-group">
            <button id="btn-toggle-sidebar" class="pv-icon-btn" title="${t("sidebarToggle")}">
              ${o.menu}
              <span class="hide-xs">${t("sidebarToggle")}</span>
            </button>
            <div id="btn-brand-home" class="pv-brand">
              <span class="pv-wordmark">NOVALOOM</span>
              <span class="pv-wordmark-sub">${t("brandSub")}</span>
            </div>
          </div>

          <nav class="pv-nav-capsule">
            <button class="pv-nav-tab ${this.view==="explore"?"active":""}" data-nav="/">
              ${o.grid} ${t("navExplore")}
            </button>
            <button class="pv-nav-tab ${this.view==="charts"?"active":""}" data-nav="/charts">
              ${o.trophy} ${t("navCharts")}
            </button>
            <button class="pv-nav-tab ${this.view==="publish"?"active":""}" data-nav="/publish">
              ${o.upload} ${t("navPublish")}
            </button>
            <button class="pv-nav-tab ${this.view==="sdk"?"active":""}" data-nav="/sdk">
              ${o.code} ${t("navSdk")}
            </button>
            ${((e=this.user)==null?void 0:e.role)==="admin"?`<button class="pv-nav-tab ${this.view==="admin"?"active":""}" data-nav="/admin">
                     ${o.shield} ${t("navAdmin")}
                   </button>`:""}
          </nav>

          <div class="pv-right-group">
            <button id="btn-theme" class="pv-icon-btn" title="Theme">
              ${this.theme==="dark"?o.sun:o.moon}
            </button>
            <button id="btn-lang" class="pv-icon-btn">
              ${o.globe}<span>${S()==="zh-TW"?"EN":"繁中"}</span>
            </button>
            ${this.user?`<button class="pv-btn" data-nav="/account">${o.user}<span>${n(this.user.displayName)}</span></button>`:`<button id="btn-open-login" class="pv-btn">${t("loginBtn")}</button>
                   <button id="btn-open-register" class="pv-btn primary">${t("signupBtn")}</button>`}
          </div>
        </div>
      </header>
    `}renderSidebar(){var a;const e=Object.values(this.categoryCounts).reduce((c,r)=>c+r,0);return`
      <aside class="pv-sidebar ${this.sidebarOpen?"":"collapsed"}">
        <div class="pv-side-group">
          <div class="pv-side-label">${t("navExplore")}</div>
          <button class="pv-side-item ${this.view==="explore"&&this.selectedCategory==="all"?"active":""}" data-cat="all">
            <span class="pv-side-item-left">${o.grid}<span>${t("allCategories")}</span></span>
            <span class="pv-count-pill">${e}</span>
          </button>
          <button class="pv-side-item ${this.view==="charts"?"active":""}" data-nav="/charts">
            <span class="pv-side-item-left">${o.trophy}<span>${t("navCharts")}</span></span>
          </button>
          <button class="pv-side-item ${this.view==="publish"?"active":""}" data-nav="/publish">
            <span class="pv-side-item-left">${o.upload}<span>${t("navPublish")}</span></span>
          </button>
          <button class="pv-side-item ${this.view==="sdk"?"active":""}" data-nav="/sdk">
            <span class="pv-side-item-left">${o.code}<span>${t("navSdk")}</span></span>
          </button>
          ${((a=this.user)==null?void 0:a.role)==="admin"?`<button class="pv-side-item ${this.view==="admin"?"active":""}" data-nav="/admin">
                   <span class="pv-side-item-left">${o.shield}<span>${t("navAdmin")}</span></span>
                 </button>`:""}
        </div>

        <div class="pv-side-group">
          <div class="pv-side-label">${t("filterDevice")}</div>
          <button class="pv-side-item ${this.selectedDevice==="all"?"active":""}" data-dev="all">
            <span class="pv-side-item-left">${t("deviceAll")}</span>
          </button>
          <button class="pv-side-item ${this.selectedDevice==="mobile"?"active":""}" data-dev="mobile">
            <span class="pv-side-item-left">${o.phone}<span>${t("deviceMobile")}</span></span>
          </button>
          <button class="pv-side-item ${this.selectedDevice==="desktop"?"active":""}" data-dev="desktop">
            <span class="pv-side-item-left">${o.keyboard}<span>${t("deviceDesktop")}</span></span>
          </button>
          <button class="pv-side-item ${this.accountSaveOnly?"active":""}" id="side-toggle-cloud">
            <span class="pv-side-item-left">${o.cloud}<span>${t("filterCloudSave")}</span></span>
          </button>
        </div>

        <div class="pv-side-group">
          <div class="pv-side-label">${t("browseCategories")}</div>
          ${E.map(c=>`
            <button class="pv-side-item ${this.view==="explore"&&this.selectedCategory===c.id?"active":""}" data-cat="${c.id}">
              <span class="pv-side-item-left"><span>${n(y(c.id))}</span></span>
              <span class="pv-count-pill">${this.categoryCounts[c.id]||0}</span>
            </button>
          `).join("")}
        </div>
      </aside>
    `}renderExploreView(){const e=this.games.find(r=>r.featured)||this.games[0]||null,a=e&&!this.searchQuery&&this.selectedCategory==="all"&&this.selectedDevice==="all"&&!this.accountSaveOnly?`
        <section class="pv-hero">
          ${e.previewVideoUrl?`<video id="hero-video" class="pv-hero-media" src="${n(e.previewVideoUrl)}" poster="${n(e.coverUrl)}" autoplay loop ${this.heroVideoMuted?"muted":""} playsinline></video>`:`<img class="pv-hero-media" src="${n(e.coverUrl)}" alt="${n(f(e))}" />`}
          <div class="pv-hero-scrim"></div>
          ${e.previewVideoUrl?`<div class="pv-hero-top">
                   <button id="btn-hero-mute" class="pv-glass-btn" title="Audio">${this.heroVideoMuted?o.volumeOff:o.volumeOn}</button>
                   <button id="btn-hero-pause" class="pv-glass-btn" title="Play/Pause">${this.heroVideoPaused?o.play:o.pause}</button>
                 </div>`:""}
          <div class="pv-hero-body">
            <div class="pv-hero-info">
              <div class="pv-hero-pills">
                <span class="pv-dark-pill">${n(y(e.category))}</span>
                <span class="pv-dark-pill"><span class="pv-live-dot"></span>${Math.max(1,e.livePlayers)} ${t("playingNow")}</span>
                <span class="pv-dark-pill">${o.phone}${o.keyboard} ${n(M(e.deviceSupport))}</span>
              </div>
              <h1 class="pv-hero-title">${n(f(e))}</h1>
              <p class="pv-hero-desc">${n(Q(e))}</p>
              <div class="pv-hero-meta">
                <span>by @${n(e.authorUsername)}</span>
                <span>${e.playCount} ${t("playsSuffix")}</span>
                ${e.ratings.count>0?`<span class="pv-star-inline">${o.star} ${e.ratings.overall.toFixed(1)}</span>
                       <span>${t("axisGameplay")} ${e.ratings.gameplay.toFixed(1)}</span>
                       <span>${t("axisVisuals")} ${e.ratings.visuals.toFixed(1)}</span>
                       <span>${t("axisControls")} ${e.ratings.controls.toFixed(1)}</span>
                       <span>${t("axisReplayability")} ${e.ratings.replayability.toFixed(1)}</span>`:`<span>${t("noRatingsYet")}</span>`}
              </div>
              <div class="pv-hero-actions">
                <button class="pv-hero-cta" data-open-game="${n(e.slug)}">
                  ${t("playNow")} ${o.arrowUpRight}
                </button>
                <button class="pv-hero-secondary" data-open-game="${n(e.slug)}">
                  ${t("viewDetails")}
                </button>
              </div>
            </div>
          </div>
        </section>
      `:"",c=this.games.length>0?`<div class="pv-game-grid">${this.games.map((r,p)=>this.renderGameCard(r,p+1)).join("")}</div>`:`
          <div class="pv-empty">
            <h3>${t("emptyCategoryTitle")}</h3>
            <p>${t("emptyCategoryDesc")}</p>
            <button class="pv-btn primary" data-nav="/publish">${o.upload} ${t("publishFirstCta")}</button>
          </div>
        `;return`
      <div class="pv-subbar">
        <div class="pv-filter-strip">
          <button class="pv-chip ${this.selectedDevice==="all"?"active":""}" data-dev="all">${t("deviceAll")}</button>
          <button class="pv-chip ${this.selectedDevice==="mobile"?"active":""}" data-dev="mobile">${o.phone} ${t("deviceMobile")}</button>
          <button class="pv-chip ${this.selectedDevice==="desktop"?"active":""}" data-dev="desktop">${o.keyboard} ${t("deviceDesktop")}</button>
          <button class="pv-chip ${this.accountSaveOnly?"active":""}" id="chip-toggle-cloud">${o.cloud} ${t("filterCloudSave")}</button>
        </div>
        <div class="pv-search-wrap">
          ${o.search}
          <input id="input-search" type="search" placeholder="${t("searchPlaceholder")}" value="${n(this.searchQuery)}" />
        </div>
      </div>

      ${a}

      <section class="pv-section pv-framed-panel">
        <div class="pv-section-head">
          <div>
            <h2>${this.selectedCategory==="all"?t("chartsHeading"):n(y(this.selectedCategory))}</h2>
            <p>${this.selectedCategory==="all"?t("chartsSub"):n(K(this.selectedCategory))}</p>
          </div>
          <div class="pv-filter-strip">
            ${Y.map(r=>`<button class="pv-chip ${this.selectedSort===r?"active":""}" data-sort="${r}">${J(r)}</button>`).join("")}
          </div>
        </div>
        ${c}
      </section>

      <section class="pv-section">
        <div class="pv-section-head">
          <div>
            <h2>${t("browseCategories")}</h2>
            <p>${t("browseCategoriesSub")}</p>
          </div>
        </div>
        <div class="pv-cat-grid">
          ${E.map(r=>`
            <button class="pv-cat-tile" data-cat="${r.id}">
              <div class="pv-cat-tile-top">
                <span class="pv-cat-name">${n(y(r.id))}</span>
                <span class="pv-count-pill">${this.categoryCounts[r.id]||0}</span>
              </div>
              <div class="pv-cat-desc">${n(K(r.id))}</div>
            </button>
          `).join("")}
        </div>
      </section>

      <section class="pv-sdk-banner">
        <div>
          <h3>${t("sdkBannerTitle")}</h3>
          <p>${t("sdkBannerDesc")}</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="pv-hero-cta" data-nav="/publish">${o.upload} ${t("navPublish")}</button>
          <button class="pv-hero-secondary" data-nav="/sdk">${o.code} ${t("sdkBannerBtn")}</button>
        </div>
      </section>
    `}renderChartsView(){const e=this.games.slice(0,10);return`
      <section class="pv-section">
        <div class="pv-section-head">
          <div>
            <h2>${t("top10WallTitle")}</h2>
            <p>${t("top10WallSub")}</p>
          </div>
          <div class="pv-filter-strip">
            ${Y.map(a=>`<button class="pv-chip ${this.selectedSort===a?"active":""}" data-sort="${a}">${J(a)}</button>`).join("")}
          </div>
        </div>

        ${e.length>0?`<div class="pv-top10-grid">
                 ${e.map((a,c)=>`
                   <div class="pv-top10-item" data-open-game="${n(a.slug)}">
                     <span class="pv-rank-num">${c+1}</span>
                     <div class="pv-top10-poster">
                       ${a.coverUrl?`<img src="${n(a.coverUrl)}" alt="${n(f(a))}" />`:'<div class="pv-card-fallback"></div>'}
                       <div class="pv-top10-cap">
                         <div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${n(f(a))}</div>
                         <div style="font-size:11px;color:#d4d4dc;margin-top:3px">${n(y(a.category))} · ${a.ratings.count>0?`${a.ratings.overall.toFixed(1)} ★`:`${a.playCount} ${t("playsSuffix")}`}</div>
                       </div>
                     </div>
                   </div>
                 `).join("")}
               </div>`:`<div class="pv-empty"><h3>${t("emptyCategoryTitle")}</h3></div>`}
      </section>

      <section class="pv-section pv-framed-panel">
        <div class="pv-section-head">
          <div>
            <h2>${t("chartsHeading")}</h2>
          </div>
        </div>
        <div class="pv-game-grid">${this.games.map((a,c)=>this.renderGameCard(a,c+1)).join("")}</div>
      </section>
    `}renderGameDetailView(){const e=this.activeGame;if(!e)return`
        <div class="pv-empty">
          <h3>Game not found</h3>
          <button class="pv-btn primary" data-nav="/">${t("backToExplore")}</button>
        </div>
      `;const a=new URLSearchParams(window.location.search),c=a.get("room"),r=a.get("coop");let p=e.playUrl;c&&(p+=(p.includes("?")?"&":"?")+`room=${encodeURIComponent(c)}`),r&&(p+=(p.includes("?")?"&":"?")+`coop=${encodeURIComponent(r)}`);const w=window.matchMedia("(pointer: coarse)").matches,L=e.deviceSupport==="desktop"&&w?`<div class="pv-notice error">${o.keyboard} ${t("desktopOnlyWarning")}</div>`:"",C=[{key:"gameplay",label:t("axisGameplay"),avg:e.ratings.gameplay},{key:"visuals",label:t("axisVisuals"),avg:e.ratings.visuals},{key:"controls",label:t("axisControls"),avg:e.ratings.controls},{key:"replayability",label:t("axisReplayability"),avg:e.ratings.replayability}];return`
      <div style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
        <button class="pv-btn" data-nav="/">${o.arrowLeft} ${t("backToExplore")}</button>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${this.renderDeviceBadge(e.deviceSupport)}
          ${e.usesAccountSave?`<span class="pv-device-badge">${o.cloud} ${t("filterCloudSave")}</span>`:""}
        </div>
      </div>

      ${L}

      <div class="pv-player-shell">
        <div id="player-frame-wrap" class="pv-player-frame-wrap ${e.slug==="hamster-rollers"||e.slug==="sky-shinobi"?"is-portrait-friendly":""}">
          <button id="btn-exit-fullscreen" class="pv-fs-exit-btn" type="button">${o.close} ${S()==="zh-TW"?"退出全螢幕":"Exit Fullscreen"}</button>
          <iframe id="game-iframe" src="${n(p)}" allow="fullscreen; autoplay; gamepad; clipboard-write" allowfullscreen webkitallowfullscreen></iframe>
        </div>
        <div class="pv-player-bar">
          <div>
            <strong style="font-size:16px">${n(f(e))}</strong>
            <span style="font-size:12px;color:var(--text-muted);margin-left:10px">
              @${n(e.authorUsername)} · ${n(y(e.category))} · ${e.playCount} ${t("playsSuffix")}
            </span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button id="btn-favorite" class="pv-btn">${e.isFavorited?o.heartFill:o.heart} ${e.isFavorited?t("favorited"):t("favorite")}</button>
            <button id="btn-share-game" class="pv-btn">${o.share} ${t("shareLink")}</button>
            <button id="btn-reload-game" class="pv-btn">${o.refresh} ${t("reloadGame")}</button>
            <a class="pv-btn" href="${n(p)}" target="_blank" rel="noopener">${o.arrowUpRight} ${t("openStandalone")}</a>
            <button id="btn-fullscreen" class="pv-btn primary">${o.maximize} ${t("fullscreen")}</button>
          </div>
        </div>
      </div>

      <div class="pv-detail-grid">
        <div>
          <div class="pv-box">
            <h3>${t("aboutGame")}</h3>
            <p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:var(--text-muted);white-space:pre-line">${n(de(e)||Q(e))}</p>
            ${e.tags.length>0?`<div class="pv-filter-strip">${e.tags.map(v=>`<span class="pv-chip">#${n(v)}</span>`).join("")}</div>`:""}
          </div>

          ${X(e)?`<div class="pv-box">
                   <h3>${t("controlsGuide")}</h3>
                   <p style="margin:0;font-size:13px;line-height:1.7;color:var(--text-muted);white-space:pre-line">${n(X(e))}</p>
                 </div>`:""}

          <div class="pv-box">
            <h3>${t("commentsTitle")} (${this.activeComments.length})</h3>
            ${this.user?`<form id="form-comment" style="display:flex;gap:8px;margin-bottom:16px">
                     <input id="input-comment" class="pv-input" maxlength="500" placeholder="${t("commentPlaceholder")}" />
                     <button type="submit" class="pv-btn primary">${t("postComment")}</button>
                   </form>`:`<div class="pv-notice">${t("rateLoginHint")} <button id="btn-comment-login" class="pv-btn" style="margin-left:8px">${t("loginBtn")}</button></div>`}
            ${this.activeComments.length>0?this.activeComments.map(v=>`
                  <div class="pv-comment-item">
                    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                      <strong>${n(v.displayName)} <span style="color:var(--text-subtle);font-weight:500">@${n(v.username)}</span></strong>
                      <span style="color:var(--text-subtle)">${n(v.createdAt.slice(0,16).replace("T"," "))}</span>
                    </div>
                    <div style="font-size:13px;color:var(--text-muted);line-height:1.5">${n(v.body)}</div>
                  </div>
                `).join(""):`<p style="font-size:13px;color:var(--text-subtle);margin:0">${t("noCommentsYet")}</p>`}
          </div>
        </div>

        <div>
          <div class="pv-box">
            <div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:14px">
              <h3 style="margin:0">${t("rateThisGame")}</h3>
              <span class="pv-star-inline" style="font-size:18px">${o.star} ${e.ratings.count>0?e.ratings.overall.toFixed(1):"—"} <small style="font-size:12px;color:var(--text-muted);font-weight:500">(${e.ratings.count} ${t("ratingsSuffix")})</small></span>
            </div>

            ${C.map(v=>`
              <div class="pv-rating-row">
                <span style="width:76px;color:var(--text-muted)">${v.label}</span>
                <div class="pv-bar-track"><div class="pv-bar-fill" style="width:${v.avg/5*100}%"></div></div>
                <strong style="width:28px;text-align:right">${v.avg>0?v.avg.toFixed(1):"—"}</strong>
              </div>
            `).join("")}

            <hr style="border:none;border-top:1px solid var(--border);margin:16px 0" />

            ${this.user?`
                  ${this.ratingSavedNotice?`<div class="pv-notice success">${t("ratingSaved")}</div>`:""}
                  ${C.map(v=>`
                    <div class="pv-rating-row">
                      <span>${v.label}</span>
                      <div class="pv-stars-picker">
                        ${[1,2,3,4,5].map(k=>`
                          <button type="button" class="pv-star-btn ${this.draftRating[v.key]>=k?"lit":""}" data-rate-axis="${v.key}" data-rate-val="${k}">
                            ${this.draftRating[v.key]>=k?o.star:o.starOutline}
                          </button>
                        `).join("")}
                      </div>
                    </div>
                  `).join("")}
                  <button id="btn-submit-rating" class="pv-btn primary" style="width:100%;margin-top:10px">${t("submitRating")}</button>
                `:`<div class="pv-notice" style="margin-bottom:0">${t("rateLoginHint")}<div style="margin-top:10px"><button id="btn-rate-login" class="pv-btn primary">${t("loginBtn")}</button></div></div>`}
          </div>

          <div class="pv-box">
            <h3>${o.trophy} ${t("leaderboardTitle")}</h3>
            ${this.activeLeaderboard.length>0?this.activeLeaderboard.map(v=>`
                  <div class="pv-rating-row" style="margin-bottom:8px">
                    <span><strong>#${v.rank}</strong> ${n(v.displayName)}</span>
                    <strong>${v.score}</strong>
                  </div>
                `).join(""):`<p style="font-size:12px;color:var(--text-subtle);margin:0">${t("leaderboardEmpty")}</p>`}
          </div>
        </div>
      </div>
    `}renderPublishView(){return this.user?`
      <div class="pv-section-head">
        <div>
          <h2>${t("publishTitle")}</h2>
          <p>${t("publishSub")}</p>
        </div>
      </div>

      ${this.publishNotice?`<div class="pv-notice ${this.publishNotice.kind}">${n(this.publishNotice.text)}</div>`:""}

      <div class="pv-box">
        <div class="pv-filter-strip" style="margin-bottom:18px">
          <button type="button" class="pv-chip ${this.publishHostingType==="zip"?"active":""}" data-host-type="zip">${o.upload} ${t("hostingZip")}</button>
          <button type="button" class="pv-chip ${this.publishHostingType==="external"?"active":""}" data-host-type="external">${o.arrowUpRight} ${t("hostingExternal")}</button>
        </div>

        <form id="form-publish" class="pv-form">
          <div class="pv-form-row">
            <div class="pv-field">
              <label>${t("fieldTitleZh")}</label>
              <input class="pv-input" name="titleZh" required maxlength="60" placeholder="例：忍豆風雲：暗影道場" />
            </div>
            <div class="pv-field">
              <label>${t("fieldTitleEn")}</label>
              <input class="pv-input" name="titleEn" maxlength="60" placeholder="e.g. Shadow Dojo" />
            </div>
          </div>

          <div class="pv-field">
            <label>${t("fieldTaglineZh")}</label>
            <input class="pv-input" name="taglineZh" required maxlength="120" placeholder="一句話說明遊戲核心樂趣" />
          </div>

          <div class="pv-form-row">
            <div class="pv-field">
              <label>${t("fieldCategory")}</label>
              <select class="pv-select" name="category">
                ${E.map(e=>`<option value="${e.id}">${n(y(e.id))}</option>`).join("")}
              </select>
            </div>
            <div class="pv-field">
              <label>${t("fieldDevice")}</label>
              <select class="pv-select" name="deviceSupport">
                <option value="both">${t("deviceBoth")}</option>
                <option value="mobile">${t("deviceMobile")}</option>
                <option value="desktop">${t("deviceDesktop")}</option>
              </select>
            </div>
          </div>

          <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
            <input type="checkbox" name="usesAccountSave" value="1" />
            <span>${t("fieldAccountSave")}</span>
          </label>

          ${this.publishHostingType==="zip"?`<div class="pv-field">
                   <label>${t("fieldZip")}</label>
                   <input class="pv-input" type="file" name="gameZip" accept=".zip" required />
                 </div>`:`<div class="pv-field">
                   <label>${t("fieldExternalUrl")}</label>
                   <input class="pv-input" type="url" name="externalUrl" required placeholder="https://your-game-url.com" />
                 </div>`}

          <div class="pv-form-row">
            <div class="pv-field">
              <label>${t("fieldCover")}</label>
              <input class="pv-input" type="file" name="coverImage" accept="image/png,image/jpeg,image/webp" />
            </div>
            <div class="pv-field">
              <label>${t("fieldVideo")}</label>
              <input class="pv-input" type="file" name="previewVideo" accept="video/mp4,video/webm" />
            </div>
          </div>

          <div class="pv-field">
            <label>${t("fieldDescZh")}</label>
            <textarea class="pv-textarea" name="descriptionZh" placeholder="詳細介紹規則、模式或特色..."></textarea>
          </div>

          <div class="pv-field">
            <label>${t("fieldControlsZh")}</label>
            <textarea class="pv-textarea" name="controlsZh" style="min-height:66px" placeholder="例：方向鍵移動、Z 攻擊、X 跳躍..."></textarea>
          </div>

          <div class="pv-field">
            <label>${t("fieldTags")}</label>
            <input class="pv-input" name="tags" placeholder="2D, 多人, 道具收集, 懷舊" />
          </div>

          <div>
            <button id="btn-publish-submit" type="submit" class="pv-btn primary">${o.upload} ${t("publishSubmit")}</button>
          </div>
        </form>
      </div>
    `:`
        <div class="pv-empty">
          <h3>${t("publishTitle")}</h3>
          <p>${t("publishLoginRequired")}</p>
          <button id="btn-pub-login" class="pv-btn primary">${t("loginBtn")} / ${t("signupBtn")}</button>
        </div>
      `}renderSdkView(){return`
      <div class="pv-section-head">
        <div>
          <h2>NovaLoom Gaming 創作者帳號與雲端道具 SDK</h2>
          <p>專為需要帳號登入、裝備道具收集與跨裝置存檔的遊戲（如《SOUL》、《忍豆風雲 2》風格動作 RPG）設計</p>
        </div>
      </div>

      <div class="pv-box">
        <h3>5 行程式碼接入統一帳號、道具背包與排行榜</h3>
        <p style="font-size:13px;color:var(--text-muted);line-height:1.65;margin-top:0">
          當你把打包好的 HTML5 ZIP 上傳到本平台後，遊戲會與 NovaLoom Gaming 運行於同一網域下，自動共享登入 Cookie。只要引入 <code>/sdk/playvault-sdk.js</code>，即可讀寫每位玩家專屬的 JSON 存檔（裝備、金幣、等級、角色外觀），並在玩家的「我的帳號」頁面查看收集進度。
        </p>
        <pre class="pv-code"><code>&lt;!-- 1. 在你的遊戲 index.html 引入 NovaLoom Gaming 統一 SDK --&gt;
&lt;script src="/sdk/playvault-sdk.js"&gt;&lt;/script&gt;

&lt;script&gt;
  async function initGame() {
    // 2. 取得玩家在平台登入的統一帳號（免在遊戲內重複註冊）
    const user = await PlayVaultSDK.getUser();
    console.log('目前玩家：', user ? user.displayName : '訪客');

    // 3. 讀取該玩家在本遊戲的雲端存檔與道具背包（適合《忍豆風雲 2》類遊戲！）
    if (user) {
      const save = await PlayVaultSDK.loadSave();
      const coins = save.coins || 0;
      const items = save.items || ['shuriken_basic'];

      // 4. 玩家打贏一場或撿到新裝備時，直接寫回平台雲端資料庫
      await PlayVaultSDK.saveData({
        level: (save.level || 1) + 1,
        coins: coins + 150,
        items: [...items, 'fire_scroll'],
      });

      // 5. 送出分數到該遊戲的公開排行榜
      await PlayVaultSDK.submitScore(9800);
    }
  }
  initGame();
&lt;/script&gt;</code></pre>
      </div>
    `}renderAccountView(){if(!this.user)return`
        <div class="pv-empty">
          <h3>${t("accountTitle")}</h3>
          <button id="btn-acc-login" class="pv-btn primary">${t("loginBtn")} / ${t("signupBtn")}</button>
        </div>
      `;const e=this.profileData;return`
      <div class="pv-section-head">
        <div>
          <h2>${n(this.user.displayName)} <span style="font-size:14px;color:var(--text-muted);font-weight:500">@${n(this.user.username)}</span></h2>
          <p>${this.user.role==="admin"?"站長管理員權限":"一般創作者與玩家帳號"}</p>
        </div>
        <button id="btn-logout" class="pv-btn danger">${t("logoutBtn")}</button>
      </div>

      <section class="pv-section pv-framed-panel">
        <h3 style="margin-top:0">${o.cloud} ${t("myCloudSaves")}</h3>
        ${e&&e.saves.length>0?e.saves.map(a=>`
              <div class="pv-box" style="margin-bottom:10px">
                <div style="display:flex;justify-content:space-between;margin-bottom:6px">
                  <strong>${n(S()==="en"?a.titleEn:a.titleZh)}</strong>
                  <span style="font-size:12px;color:var(--text-subtle)">${n(a.updatedAt)}</span>
                </div>
                <pre class="pv-code" style="margin:0">${n(JSON.stringify(a.data,null,2))}</pre>
              </div>
            `).join(""):`<p style="font-size:13px;color:var(--text-muted);margin:0">${t("noCloudSaves")}</p>`}
      </section>

      <section class="pv-section pv-framed-panel">
        <h3 style="margin-top:0">${t("myFavorites")} (${(e==null?void 0:e.favorites.length)??0})</h3>
        ${e&&e.favorites.length>0?`<div class="pv-game-grid">${e.favorites.map(a=>this.renderGameCard(a)).join("")}</div>`:'<p style="font-size:13px;color:var(--text-muted);margin:0">—</p>'}
      </section>

      <section class="pv-section pv-framed-panel">
        <h3 style="margin-top:0">${t("myPublished")} (${(e==null?void 0:e.published.length)??0})</h3>
        ${e&&e.published.length>0?`<div class="pv-game-grid">${e.published.map(a=>this.renderGameCard(a)).join("")}</div>`:'<p style="font-size:13px;color:var(--text-muted);margin:0">—</p>'}
      </section>
    `}renderAdminView(){if(!this.user||this.user.role!=="admin")return'<div class="pv-empty"><h3>Admin Only</h3></div>';const e=this.adminData;return`
      <div class="pv-section-head">
        <div>
          <h2>${t("adminTitle")}</h2>
          <p>控制全站審核策略、主打精選遊戲與違規下架</p>
        </div>
      </div>

      <div class="pv-box">
        <label style="display:flex;align-items:center;gap:10px;font-size:14px;cursor:pointer">
          <input id="chk-require-approval" type="checkbox" ${e!=null&&e.settings.requireApproval?"checked":""} />
          <span>${t("adminRequireApproval")}</span>
        </label>
      </div>

      <div class="pv-box">
        ${((e==null?void 0:e.games)||[]).map(a=>`
          <div class="pv-rating-row" style="padding:10px 0;border-bottom:1px solid var(--border);flex-wrap:wrap">
            <div>
              <strong>${n(f(a))}</strong>
              <span style="font-size:12px;color:var(--text-muted);margin-left:8px">@${n(a.authorUsername)} · ${a.status} · ${a.featured?"Featured":""}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="pv-btn" data-admin-feature="${a.id}" data-val="${a.featured?"0":"1"}">${a.featured?"取消精選":t("adminFeatured")}</button>
              ${a.status!=="published"?`<button class="pv-btn primary" data-admin-status="${a.id}" data-status="published">${t("adminApprove")}</button>`:`<button class="pv-btn" data-admin-status="${a.id}" data-status="hidden">${t("adminHide")}</button>`}
              ${a.slug!=="the-cheese-bandit"?`<button class="pv-btn danger" data-admin-delete="${a.id}">${t("adminDelete")}</button>`:""}
            </div>
          </div>
        `).join("")}
      </div>
    `}renderAuthModal(){if(this.authModalMode==="closed")return"";const e=this.authModalMode==="register";return`
      <div id="auth-backdrop" class="pv-modal-backdrop">
        <div class="pv-modal">
          <div class="pv-modal-head">
            <h3>${t(e?"authRegisterTitle":"authLoginTitle")}</h3>
            <button id="btn-close-auth" class="pv-icon-btn">${o.close}</button>
          </div>
          ${this.authError?`<div class="pv-notice error">${n(this.authError)}</div>`:""}
          <form id="form-auth" class="pv-form">
            <div class="pv-field">
              <label>${t("authUsername")}</label>
              <input class="pv-input" name="username" required autocomplete="username" placeholder="yuen" />
            </div>
            ${e?`<div class="pv-field">
                     <label>${t("authDisplayName")}</label>
                     <input class="pv-input" name="displayName" required placeholder="顯示名稱" />
                   </div>`:""}
            <div class="pv-field">
              <label>${t("authPassword")}</label>
              <input class="pv-input" type="password" name="password" required autocomplete="${e?"new-password":"current-password"}" />
            </div>
            <button type="submit" class="pv-btn primary" style="width:100%">
              ${t(e?"signupBtn":"loginBtn")}
            </button>
          </form>
          <div style="margin-top:14px;display:flex;flex-direction:column;gap:8px;align-items:center;font-size:12px;color:var(--text-muted)">
            <button id="btn-switch-auth" style="background:none;border:none;color:var(--text);text-decoration:underline;cursor:pointer;font-size:12px">
              ${t(e?"authSwitchToLogin":"authSwitchToRegister")}
            </button>
            <span>${t("authDemoTip")}</span>
          </div>
        </div>
      </div>
    `}render(){let e="";this.view==="explore"?e=this.renderExploreView():this.view==="charts"?e=this.renderChartsView():this.view==="game"?e=this.renderGameDetailView():this.view==="publish"?e=this.renderPublishView():this.view==="sdk"?e=this.renderSdkView():this.view==="account"?e=this.renderAccountView():this.view==="admin"&&(e=this.renderAdminView()),this.root.innerHTML=`
      ${this.renderHeader()}
      <div class="pv-shell">
        ${this.renderSidebar()}
        <main class="pv-main">${e}</main>
      </div>
      ${this.renderAuthModal()}
    `,this.bindEvents()}bindEvents(){var r,p,w,L,C,v,k,G,A,R,B,N,z,O,Z,q,F,U,V,H,I,_;(r=this.root.querySelector("#btn-toggle-sidebar"))==null||r.addEventListener("click",()=>{this.sidebarOpen=!this.sidebarOpen,this.render()}),(p=this.root.querySelector("#btn-brand-home"))==null||p.addEventListener("click",()=>{this.selectedCategory="all",this.selectedDevice="all",this.accountSaveOnly=!1,this.searchQuery="",this.navigate("/")}),(w=this.root.querySelector("#btn-theme"))==null||w.addEventListener("click",()=>this.toggleTheme()),(L=this.root.querySelector("#btn-lang"))==null||L.addEventListener("click",()=>re()),(C=this.root.querySelector("#btn-open-login"))==null||C.addEventListener("click",()=>{this.authError="",this.authModalMode="login",this.render()}),(v=this.root.querySelector("#btn-open-register"))==null||v.addEventListener("click",()=>{this.authError="",this.authModalMode="register",this.render()}),["#btn-pub-login","#btn-acc-login","#btn-rate-login","#btn-comment-login"].forEach(s=>{var l;(l=this.root.querySelector(s))==null||l.addEventListener("click",()=>{this.authError="",this.authModalMode="login",this.render()})}),this.root.querySelectorAll("[data-nav]").forEach(s=>{s.addEventListener("click",()=>{this.navigate(s.dataset.nav||"/")})}),this.root.querySelectorAll("[data-open-game]").forEach(s=>{s.addEventListener("click",()=>{const l=s.dataset.openGame;l&&this.navigate(`/game/${encodeURIComponent(l)}`)})}),this.root.querySelectorAll("[data-cat]").forEach(s=>{s.addEventListener("click",()=>{this.selectedCategory=s.dataset.cat||"all",window.innerWidth<860&&(this.sidebarOpen=!1),this.view!=="explore"?this.navigate("/"):this.refreshCatalog()})}),this.root.querySelectorAll("[data-dev]").forEach(s=>{s.addEventListener("click",()=>{this.selectedDevice=s.dataset.dev||"all",this.view!=="explore"?this.navigate("/"):this.refreshCatalog()})}),["#chip-toggle-cloud","#side-toggle-cloud"].forEach(s=>{var l;(l=this.root.querySelector(s))==null||l.addEventListener("click",()=>{this.accountSaveOnly=!this.accountSaveOnly,this.view!=="explore"?this.navigate("/"):this.refreshCatalog()})}),this.root.querySelectorAll("[data-sort]").forEach(s=>{s.addEventListener("click",()=>{this.selectedSort=s.dataset.sort||"popular",this.refreshCatalog()})});const e=this.root.querySelector("#input-search");if(e){let s;e.addEventListener("input",()=>{this.searchQuery=e.value,clearTimeout(s),s=window.setTimeout(()=>void this.refreshCatalog(),220)})}const a=this.root.querySelector("#hero-video");a&&((k=this.root.querySelector("#btn-hero-pause"))==null||k.addEventListener("click",()=>{a.paused?(a.play().catch(()=>{}),this.heroVideoPaused=!1):(a.pause(),this.heroVideoPaused=!0),this.render()}),(G=this.root.querySelector("#btn-hero-mute"))==null||G.addEventListener("click",()=>{this.heroVideoMuted=!this.heroVideoMuted,a.muted=this.heroVideoMuted,this.render()}));const c=()=>{var h,g,b;const s=this.root.querySelector("#player-frame-wrap");s==null||s.classList.remove("is-pseudo-fullscreen"),document.body.classList.remove("pv-fs-lock"),document.fullscreenElement&&((h=document.exitFullscreen)==null||h.call(document).catch(()=>{}));const l=screen;try{(b=(g=l.orientation)==null?void 0:g.unlock)==null||b.call(g)}catch{}};(A=this.root.querySelector("#btn-exit-fullscreen"))==null||A.addEventListener("click",c),(R=this.root.querySelector("#btn-fullscreen"))==null||R.addEventListener("click",async()=>{var b,T,x;const s=this.root.querySelector("#player-frame-wrap");if(!s)return;if(!!document.fullscreenElement||s.classList.contains("is-pseudo-fullscreen")){c();return}const h=()=>{s.classList.add("is-pseudo-fullscreen"),document.body.classList.add("pv-fs-lock")},g=s.requestFullscreen||s.webkitRequestFullscreen;if(typeof g=="function")try{await g.call(s);const W=screen,ee=((b=this.activeGame)==null?void 0:b.slug)==="hamster-rollers"||((T=this.activeGame)==null?void 0:T.slug)==="sky-shinobi";window.matchMedia("(pointer: coarse)").matches&&((x=W.orientation)!=null&&x.lock)&&W.orientation.lock(ee?"portrait":"landscape").catch(()=>{}),document.fullscreenElement||h()}catch{h()}else h()}),(B=this.root.querySelector("#btn-reload-game"))==null||B.addEventListener("click",()=>{const s=this.root.querySelector("#game-iframe");s&&(s.src=s.src)}),(N=this.root.querySelector("#btn-share-game"))==null||N.addEventListener("click",s=>{var h;const l=s.currentTarget;(h=navigator.clipboard)==null||h.writeText(window.location.href).catch(()=>{}),l.innerHTML=`${o.share} ${t("copied")}`,setTimeout(()=>{l.innerHTML=`${o.share} ${t("shareLink")}`},1800)}),(z=this.root.querySelector("#btn-favorite"))==null||z.addEventListener("click",async()=>{if(!this.user){this.authModalMode="login",this.render();return}if(!this.activeGame)return;const s=await u.toggleFavorite(this.activeGame.slug);this.activeGame.isFavorited=s.isFavorited,this.render()}),this.root.querySelectorAll("[data-rate-axis]").forEach(s=>{s.addEventListener("click",()=>{const l=s.dataset.rateAxis,h=Number(s.dataset.rateVal||5);this.draftRating[l]=h,this.render()})}),(O=this.root.querySelector("#btn-submit-rating"))==null||O.addEventListener("click",async()=>{if(!this.activeGame)return;const s=await u.rateGame(this.activeGame.slug,this.draftRating);this.activeGame=s.game,this.ratingSavedNotice=!0,this.render()}),(Z=this.root.querySelector("#form-comment"))==null||Z.addEventListener("submit",async s=>{if(s.preventDefault(),!this.activeGame)return;const h=this.root.querySelector("#input-comment").value.trim();if(!h)return;const g=await u.postComment(this.activeGame.slug,h);this.activeComments.unshift(g.comment),this.render()}),this.root.querySelectorAll("[data-host-type]").forEach(s=>{s.addEventListener("click",()=>{this.publishHostingType=s.dataset.hostType==="external"?"external":"zip",this.publishNotice=null,this.render()})}),(q=this.root.querySelector("#form-publish"))==null||q.addEventListener("submit",async s=>{s.preventDefault();const l=s.currentTarget,h=this.root.querySelector("#btn-publish-submit");h.disabled=!0,h.textContent=t("publishing");const g=new FormData(l);g.set("hostingType",this.publishHostingType);try{const b=await u.publishGame(g);b.game.status==="pending"?(this.publishNotice={kind:"success",text:t("publishPending")},this.render()):(this.publishNotice={kind:"success",text:t("publishSuccess")},this.render(),setTimeout(()=>this.navigate(`/game/${encodeURIComponent(b.game.slug)}`),900))}catch(b){this.publishNotice={kind:"error",text:b instanceof Error?b.message:"PUBLISH_FAILED"},this.render()}}),(F=this.root.querySelector("#btn-logout"))==null||F.addEventListener("click",async()=>{await u.logout().catch(()=>{}),j(null),this.user=null,this.navigate("/")}),(U=this.root.querySelector("#chk-require-approval"))==null||U.addEventListener("change",async s=>{const l=s.currentTarget.checked;await u.adminUpdateSettings(l),this.adminData=await u.adminOverview(),this.render()}),this.root.querySelectorAll("[data-admin-feature]").forEach(s=>{s.addEventListener("click",async()=>{const l=Number(s.dataset.adminFeature),h=s.dataset.val==="1";await u.adminPatchGame(l,{featured:h}),this.adminData=await u.adminOverview(),this.render()})}),this.root.querySelectorAll("[data-admin-status]").forEach(s=>{s.addEventListener("click",async()=>{const l=Number(s.dataset.adminStatus),h=s.dataset.status;await u.adminPatchGame(l,{status:h}),this.adminData=await u.adminOverview(),this.render()})}),this.root.querySelectorAll("[data-admin-delete]").forEach(s=>{s.addEventListener("click",async()=>{const l=Number(s.dataset.adminDelete);await u.adminDeleteGame(l),this.adminData=await u.adminOverview(),this.render()})}),(V=this.root.querySelector("#btn-close-auth"))==null||V.addEventListener("click",()=>{this.authModalMode="closed",this.render()}),(H=this.root.querySelector("#auth-backdrop"))==null||H.addEventListener("click",s=>{s.target===s.currentTarget&&(this.authModalMode="closed",this.render())}),(I=this.root.querySelector("#btn-switch-auth"))==null||I.addEventListener("click",()=>{this.authError="",this.authModalMode=this.authModalMode==="login"?"register":"login",this.render()}),(_=this.root.querySelector("#form-auth"))==null||_.addEventListener("submit",async s=>{s.preventDefault();const l=s.currentTarget,h=new FormData(l),g=String(h.get("username")||""),b=String(h.get("displayName")||""),T=String(h.get("password")||"");try{const x=this.authModalMode==="register"?await u.register(g,b,T):await u.login(g,T);j(x.token),this.user=x.user,this.authModalMode="closed",this.authError="",await this.loadCurrentRouteData()}catch(x){this.authError=x instanceof Error?x.message:"AUTH_FAILED",this.render()}})}}new ce;
