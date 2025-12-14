// src/initializing.js
import { mapData, roles, config } from './data.js';

export function initGame() {
    renderBoard();
    updateDashboard(0); // 初始第 0 年
    spawnPlayer();
}

// 根據 Grid 位置繪製 20 個格子
function renderBoard() {
    const board = document.getElementById('game-board');
    board.innerHTML = ''; // 清空

    // 定義 0-19 格子在 6x6 Grid 中的座標 (row, col)
    // 新順序：下排(右至左) -> 左排(下至上) -> 上排(左至右) -> 右排(上至下) //改動起點至右下
    const coordinates = [
        {r:6, c:6}, {r:6, c:5}, {r:6, c:4}, {r:6, c:3}, {r:6, c:2}, {r:6, c:1}, // 0-5 (下排 右->左)
        {r:5, c:1}, {r:4, c:1}, {r:3, c:1}, {r:2, c:1},                         // 6-9 (左排 下->上)
        {r:1, c:1}, {r:1, c:2}, {r:1, c:3}, {r:1, c:4}, {r:1, c:5}, {r:1, c:6}, // 10-15 (上排 左->右)
        {r:2, c:6}, {r:3, c:6}, {r:4, c:6}, {r:5, c:6}                          // 16-19 (右排 上->下)
    ];

    // 使用 mapData 的陣列順序作為格子顯示位置 (以便反映打亂後的順序)
    mapData.forEach((tile, idx) => {
        const div = document.createElement('div');
        div.className = `tile tile-${tile.type}`;
        div.id = `tile-${tile.index}`;
        
        // 設定 CSS Grid 位置 — 改為使用陣列 index，讓視覺跟 mapData 陣列順序一致
        const pos = coordinates[idx];
        div.style.gridRow = pos.r;
        div.style.gridColumn = pos.c;

        // 內容
        let htmlContent = '';
        
        // 顯示圖片
        if (tile.image) {
            htmlContent += `<img src="${tile.image}" class="tile-image">`;
        }
        
        htmlContent += `<div class="name">${tile.name}</div>`;
        
        if (tile.type === 'land') {
            const owner = roles.find(r => r.id === tile.owner);
            // 標示房東
            //htmlContent += `<div class="owner-badge" style="background:${owner.color}">${owner.name.substring(2)}</div>`;
            // 標示租金
            htmlContent += `<div class="tile-price">$${tile.rent.toLocaleString()}</div>`;
        } else if (tile.type === 'start') {
            htmlContent += `<div style="font-size:20px">🎉</div>`;
        } else {
            htmlContent += `<div style="font-size:20px">❓</div>`;
        }

        div.innerHTML = htmlContent;
        board.appendChild(div);
    });
    
    // 中間的裝飾區 (可選)
    const center = document.createElement('div');
    center.style.gridArea = "2 / 2 / 6 / 6";
    center.style.background = "url('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=500&q=60') center/cover";
    center.style.opacity = "0.2";
    center.style.borderRadius = "10px";
    center.style.pointerEvents = "none";
    board.appendChild(center);
}

function spawnPlayer() {
    const playerDiv = document.createElement('div');
    playerDiv.className = 'player-piece';
    playerDiv.id = 'player-piece';
    // 放置在起點 (Tile 0)
    document.getElementById('tile-0').appendChild(playerDiv);
}

// 更新左側儀表板
export function updateDashboard(currentYear) {
    const player = roles[0];
    const dashboard = document.getElementById('dashboard');
    
    // 計算頭期款百分比
    const percentage = Math.min(100, Math.floor((player.money / config.targetSavings) * 100));
    
    let html = `
        <div class="stats-group year-stats">
            <h3 class="year-display">第 ${currentYear} 年 (剩餘 ${config.totalYears - currentYear} 年)</h3>
            <div><span class="player-stat-label">當前房價通膨:</span> <span class="danger">+${Math.round((Math.pow(1+config.growth.assets, currentYear)-1)*100)}%</span></div>
            <div><span class="player-stat-label">房租漲幅:</span> <span class="danger">+${Math.round((Math.pow(1+config.growth.rent, currentYear)-1)*100)}%</span></div>
        </div>

        <div class="stats-group player-stats">
            <div class="player-header">
                ${player.image ? `<img src="${player.image}" class="npc-photo">` : ''}
                <h3 class="player-name">${player.name}</h3>
            </div>
            <div><span class="player-stat-label">目前存款:</span> <span class="highlight">$${Math.floor(player.money).toLocaleString()}</span></div>
            <div><span class="player-stat-label">目前年薪:</span> <span class="stat-value">$${Math.floor(player.salary).toLocaleString()}</span></div>
            <div class="progress-label">買房頭期款進度 (${percentage}%)</div>
            <progress value="${player.money}" max="${config.targetSavings}"></progress>
            <div style="text-align:right; font-size:30px; color:#aaa">目標 $300萬</div>
        </div>
        
        <div class="stats-group npc-stats-group">
            <h3>房東與資本家</h3>
    `;

    // 顯示 NPC 列表
    roles.forEach(role => {
        if (role.id === 'player') return;
        html += `
            <div style="margin-bottom:8px; border-left:3px solid ${role.color}; padding-left:5px">
                ${role.image ? `<img src="${role.image}" class="npc-photo">` : ''}
                <div class="role-name">${role.name}</div>
                <div><span class="label">資產:</span> <span class="value">$${Math.floor(role.assets).toLocaleString()}</span></div>
                <div><span class="label">年租金收入:</span> <span class="value">$${Math.floor(role.rentIncome).toLocaleString()}</span></div> 
            </div>
        `;
    });
    //年租金收入顏色改動

    html += `</div>`;
    dashboard.innerHTML = html;
}
