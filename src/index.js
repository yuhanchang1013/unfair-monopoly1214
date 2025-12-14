// src/index.js
import { config, roles, mapData, eventCards } from './data.js';
import { initGame, updateDashboard } from './initializing.js';

let currentYear = 0;
let isAnimating = false;
let rentMultiplier = 1; // 房租倍率 (用於砸壞電視事件)

// 啟動遊戲
initGame();

// 顯示開始說明頁
showStartModal();

// 測試用：直接顯示結束畫面
/* roles[0].money = 500000;  // 測試成功畫面（改成 500000 測試失敗畫面） 
endGame();  */


// DOM 元素
const rollBtn = document.getElementById('roll-btn');
const msgBox = document.getElementById('message-box');
const playerPiece = document.getElementById('player-piece');

// 監聽擲骰
rollBtn.addEventListener('click', async () => {
    if (isAnimating) return;
    
    // 擲骰子邏輯 (2顆)
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const steps = d1 + d2;

    showMsg(`🎲 你擲出了 ${d1} + ${d2} = ${steps} 點`);
    
    await movePlayer(steps);
});

// 移動玩家動畫
function movePlayer(steps) {
    return new Promise(resolve => {
        isAnimating = true;
        rollBtn.disabled = true;
        
        const player = roles[0];
        let stepsLeft = steps;

        const timer = setInterval(() => {
            // 移除舊位置
            playerPiece.remove();

            // 更新邏輯位置
            player.position = (player.position + 1) % mapData.length;
            
            // 經過起點判定 (過年)
            if (player.position === 0) {
                passStartLogic();
            }

            // 更新畫面位置
            const targetTile = document.getElementById(`tile-${player.position}`);
            targetTile.appendChild(playerPiece);

            stepsLeft--;

            if (stepsLeft <= 0) {
                clearInterval(timer);
                isAnimating = false;
                rollBtn.disabled = false;
                
                // 停止後的事件處理
                setTimeout(() => {
                    handleTileEvent(player.position);
                    resolve();
                }, 300);
            }
        }, 200); // 移動速度
    });
}

/// 經過起點邏輯 (通貨膨脹核心)
function passStartLogic() {
    currentYear++;
    const player = roles[0];

    // ----------------------------------------------------
    // 優先檢查是否遊戲結束
    // 如果目前年份已經大於總年份 (例如跑完第10年，年份變成11)
    // 代表遊戲結束，直接進入結算，不要再領第11年的年薪，也不要再通膨
    // ----------------------------------------------------
    if (currentYear > config.totalYears) {
        endGame();
        return; // 直接跳出函式，不執行下方的領錢邏輯
    }

    // 1. 領年薪
    player.money += player.salary;
    showMsg(`💰 過年了！領到年薪 $${Math.floor(player.salary).toLocaleString()}`);

    // 2. 通膨計算
    // 玩家薪水 +2%
    player.salary = player.salary * (1 + config.growth.salary);
    
    // 房租 +3% (更新地圖)
    mapData.forEach(tile => {
        if (tile.type === 'land') {
            tile.rent = tile.rent * (1 + config.growth.rent);
            // 更新 UI 上的數字
            const dom = document.getElementById(`tile-${tile.index}`);
            if (dom) {
                const priceDiv = dom.querySelector('.tile-price');
                if (priceDiv) priceDiv.innerText = `$${Math.floor(tile.rent).toLocaleString()}`;
            }
        }
    });

    // NPC 資產 +10%, 收入 +3%
    roles.forEach(role => {
        if (role.id !== 'player') {
            role.assets = role.assets * (1 + config.growth.assets);
            role.rentIncome = role.rentIncome * (1 + config.growth.rent);
            // 每年將租金收入加入總資產
            role.assets += role.rentIncome;
        }
    });

    updateDashboard(currentYear);

 
}

// 處理格子事件
function handleTileEvent(index) {
    const tile = mapData[index];
    const player = roles[0];

    // A. 踩到地產
    if (tile.type === 'land') {
        // 計算實際房租 (含倍率)
        const finalRent = tile.rent * rentMultiplier;
        
        // 玩家扣款
        player.money -= finalRent;
        
        // 房東賺錢
        const landlord = roles.find(r => r.id === tile.owner);
        if (landlord) landlord.assets += finalRent;

        let msg = `🏠 住在${tile.name}，付給${landlord.name} 租金 $${Math.floor(finalRent).toLocaleString()}`;
        if (rentMultiplier > 1) {
            msg += ` (含違約金)`;
            rentMultiplier = 1; // 重置
        }
        
        showMsg(msg, 'red');

    // B. 踩到機會
    } else if (tile.type === 'chance') {
        const card = eventCards[Math.floor(Math.random() * eventCards.length)];
        
        // 組合訊息：事件文字 + 金額
        let eventMsg = `⚡ 事件：${card.text}`;
        if (card.type === 'lost' || card.type === 'gain') {
            const sign = card.type === 'gain' ? '+' : '-';
            eventMsg += ` (${sign}$${card.value.toLocaleString()})`;
        } else if (card.type === 'lost_salary_ratio') {
            const lostAmount = Math.floor(player.salary * card.value);
            eventMsg += ` (-$${lostAmount.toLocaleString()})`;
        }
        
        showMsg(eventMsg, card.type.includes('gain') ? 'green' : 'red');
        processEventEffect(player, card);

    // C. 起點
    } else if (tile.type === 'start') {
        showMsg("📍 回到起點，新的一年開始！");
    }

    updateDashboard(currentYear);
}

// 處理事件卡效果
function processEventEffect(player, card) {
    if (card.type === 'lost') {
        player.money -= card.value;
    } else if (card.type === 'gain') {
        player.money += card.value;
    } else if (card.type === 'lost_salary_ratio') {
        const lostAmount = player.salary * card.value;
        player.money -= lostAmount;
        showMsg(`💸 損失了 $${Math.floor(lostAmount).toLocaleString()}`);
    } else if (card.type === 'special_rent_double') {
        rentMultiplier = 2;
        showMsg(`⚠️ 下次付房租時金額加倍！`);
    }
}

// 遊戲結束
function endGame() {
    isAnimating = true; // 鎖住操作
    const player = roles[0];
    const success = player.money >= config.targetSavings;

    // 延遲顯示結束畫面
    setTimeout(() => {
        const modal = document.createElement('div');
        modal.className = 'modal';
        
        if (success) {
            // 成功訊息組
            modal.innerHTML = `
                <div class="modal-content modal-success">
                    <div class="modal-bg"></div>
                    <div class="modal-player-img"></div>
                    <h1>遊戲結束 (第10年)</h1>
                    <h2>挑戰成功！搬進新家</h2>
                    <p>以及⋯40年的房貸人生</p>
                    <p>你奇蹟般地存到了頭期款！</p>
                    <p>你的最終存款: <b>$${Math.floor(player.money).toLocaleString()}</b></p>
                    <p>頭期款目標: $${config.targetSavings.toLocaleString()}</p>
                    <p class="modal-timeline">這十年來...</p>
                    <p>房東張姐資產由 10,500,000 成長至➡️ $${Math.floor(roles[1].assets).toLocaleString()}</p>
                    <p>房東林媽媽資產由 66,600,000 成長至➡️ $${Math.floor(roles[2].assets).toLocaleString()}</p>
                    <button class="modal-btn" id="complete-btn">完成</button>
                </div>
            `;
        } else {
            // 失敗訊息組
            modal.innerHTML = `
                <div class="modal-content modal-failure">
                    <div class="modal-bg"></div>
                    <div class="modal-player-img"></div>
                    <h1>遊戲結束 (第10年)</h1>
                    <h2>挑戰失敗⋯明年能存到頭期嗎？</h2>
                    <p>無情的房價增長擊垮了你的夢想。</p>
                    <p>你的最終存款: <b>$${Math.floor(player.money).toLocaleString()}</b></p>
                    <p>頭期款ㄧ目標: $${config.targetSavings.toLocaleString()}</p>
                    <p>還差: <b style="color:red">$${Math.floor(config.targetSavings - player.money).toLocaleString()}</b></p>
                    <p class="modal-timeline">這十年來...</p>
                    <p>房東張姐資產由 10,500,000 成長至➡️ $${Math.floor(roles[1].assets).toLocaleString()}</p>
                    <p>房東林媽媽資產由 66,600,000 成長至➡️ $${Math.floor(roles[2].assets).toLocaleString()}</p>
                    <button class="modal-btn" id="complete-btn">完成</button>
                </div>
            `;
        }
        
        document.body.appendChild(modal);
        
        // 綁定按鈕事件
        setTimeout(() => {
            const completeBtn = document.getElementById('complete-btn');
            if (completeBtn) {
                completeBtn.addEventListener('click', showEndingModal);
            }
        }, 0);
    }); 
}

// 結束說明頁
function showEndingModal() {
    const endingModal = document.createElement('div');
    endingModal.className = 'ending-modal';
    endingModal.id = 'ending-modal';
    
    endingModal.innerHTML = `
        <video class="ending-modal-video" autoplay loop muted playsinline>
            <source src="./images/end.mp4" type="video/mp4">
        </video>
        <div class="ending-modal-content">
            <div class="ending-modal-text">
                經過這漫長的十年，房價持續以可怕的速度飆漲，而你的薪水漲幅卻永遠追不上。<br>
                不是你不夠努力，而是在這座鬼島，居住被當成投資標的，<br>
                坐擁資產的人靠房價上漲累積財富，<br>
                仰賴薪水過生活的你只會被房貸和房租追著跑，<br>
                未來顯得愈來愈昏暗無光。<br>
                <br>
                當然，只要鬼島的居民們願意抬起頭對抗，<br>
                要求政府透過稅制與制度設計真正抑制過度炒作，打房打在會痛的地方，而不是象徵式改革；<br>
                讓勞動者的所得成長更能反映整體經濟成果，讓居住回到以居住權為核心的公共議題，<br>
                而非少數人累積財富的主要管道，這樣的現況仍有被改變的可能。<br>
                <br>
                期待這套不公平的遊戲被徹底翻新，鬼島成為宜居國家的那天到來。

            </div>
            <button class="ending-modal-btn" id="restart-btn">重新體驗人生</button>
        </div>
    `;
    
    document.body.appendChild(endingModal);
    
    // 綁定重新開始按鈕
    setTimeout(() => {
        const restartBtn = document.getElementById('restart-btn');
        if (restartBtn) {
            restartBtn.addEventListener('click', () => {
                location.reload();
            });
        }
    }, 0);
}

// 開始說明頁
function showStartModal() {
    const startModal = document.createElement('div');
    startModal.className = 'start-modal';
    startModal.id = 'start-modal';
    
    startModal.innerHTML = `
        <video class="start-modal-video" autoplay loop muted playsinline>
            <source src="./images/intro1.mp4" type="video/mp4">
        </video>
        <div class="start-modal-content">
            <img src="./images/logo.png" class="start-modal-logo" alt="Logo">
            <div class="start-modal-text">
                歡迎來到「大貧翁」，你將要面對的是一個不公平的大富翁世界，<br>
                有錢有資產的人一年比一年有錢。<br>
                <br>
                身為底層社畜的你，<br>
                該如何在這個鬼島成功活過 10 年，並存到 300 萬的購屋頭期款呢？<br>
                讓我們拭目以待吧⋯⋯
            </div>
            <button class="start-modal-btn" onclick="document.getElementById('start-modal').remove()">開始遊戲</button>
        </div>
    `;
    
    document.body.appendChild(startModal);
}

// 輔助函式：顯示訊息
function showMsg(text, type = 'normal') {
    msgBox.innerText = text;
    msgBox.style.color = type === 'red' ? '#e74c3c' : (type === 'green' ? '#2ecc71' : 'white');
    msgBox.style.borderColor = type === 'red' ? '#e74c3c' : (type === 'green' ? '#2ecc71' : '#f1c40f');
}
