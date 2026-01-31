// Canvas Setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Audio Setup
const gameOverAudio = new Audio('Fekete Pákó - Kombiné [Zsd2QHwqHD4].mp3');
gameOverAudio.volume = 0.7;
gameOverAudio.loop = true; // Endlosschleife
let audioStarted = false; // Track if audio has started

// Game State
let gameRunning = false;
let gameOver = false;
let frameCount = 0;
let score = {
    applaus: 0,
    cds: 0,
    combo: 0,
    maxCombo: 0
};

// Pákó's quotes when hitting obstacles
const pakoQuotes = [
    "Kombiné, kombiné, csipkés kombiné",
    "Szeghalom",
    "Didididi",
    "Ez a Pákó, ez a Pákó",
    "Gyere ide, gyere ide"
];

// Player (Pákó)
const player = {
    x: 150,
    y: 350,
    width: 50,
    height: 70,
    velocityY: 0,
    gravity: 0.8,
    jumpPower: -15,
    isJumping: false,
    isDucking: false,
    isGolden: false,
    goldenTimer: 0,
    hasShield: false,
    shieldTimer: 0,
    hasMagnet: false,
    magnetTimer: 0,
    speed: 3.5  // Langsamer für einfacheres Gameplay
};

// Beat System
const beatSystem = {
    bpm: 128, // Kombiné BPM
    beatInterval: 0,
    nextBeat: 0,
    beatIndicators: [],
    beatZone: { start: 580, end: 620 }, // Golden zone in beat bar (center)
    perfectWindow: 20, // Perfect hit window in pixels
    goodWindow: 50 // Good hit window in pixels
};

// Initialize beat interval (milliseconds per beat)
beatSystem.beatInterval = (60 / beatSystem.bpm) * 1000;

// Obstacles
const obstacles = [];
const obstacleTypes = [
    { type: 'cable', emoji: '🎤', width: 30, height: 60, flying: true },
    { type: 'hater', emoji: '😠', width: 40, height: 50, flying: false },
    { type: 'lyrics', emoji: '❌', width: 35, height: 35, flying: true },
    { type: 'speaker', emoji: '🔊', width: 50, height: 50, flying: false }
];

// Power-ups
const powerUps = [];
const powerUpTypes = [
    { type: 'gulyas', emoji: '🍲', effect: 'shield', duration: 3000 },
    { type: 'kombine', emoji: '🩷', effect: 'magnet', duration: 4000 }
];

// Notes (collectibles)
const notes = [];

// Background
let bgOffset = 0;
let bgSwitch = 0; // 0 = Puszta, 1 = Disco
const bgSwitchInterval = 5000; // Switch every 5 seconds

// Particle effects
const particles = [];

// Input handling
const keys = {};
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    if (e.key === ' ' && gameRunning) {
        e.preventDefault();
        checkBeatHit();
    }

    if (e.key === 'ArrowUp' && !player.isJumping && !player.isDucking && gameRunning) {
        player.velocityY = player.jumpPower;
        player.isJumping = true;
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;

    if (e.key === 'ArrowDown') {
        player.isDucking = false;
    }
});

// Buttons
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', restartGame);

// Beat Hit Detection
function checkBeatHit() {
    const indicators = beatSystem.beatIndicators.filter(b => !b.hit);

    for (let indicator of indicators) {
        const distance = Math.abs(indicator.x - 600); // 600 is center of beat bar

        if (distance < beatSystem.perfectWindow) {
            // PERFECT HIT!
            indicator.hit = true;
            indicator.rating = 'PERFECT';
            activateGoldenMode();
            score.applaus += 50;
            score.combo++;
            createParticles(indicator.x + 400, 550, '⭐', 10);
            return;
        } else if (distance < beatSystem.goodWindow) {
            // Good hit
            indicator.hit = true;
            indicator.rating = 'GOOD';
            score.applaus += 20;
            score.combo++;
            player.speed = Math.min(player.speed + 0.3, 6);  // Moderater Boost
            return;
        }
    }

    // Miss
    score.combo = 0;
    createParticles(650, 550, '❌', 5);
}

function activateGoldenMode() {
    player.isGolden = true;
    player.goldenTimer = 2000; // 2 seconds
    player.speed = Math.min(player.speed + 1, 7);  // Moderater Boost
}

// Spawn Beat Indicator
function spawnBeatIndicator() {
    beatSystem.beatIndicators.push({
        x: 0,
        speed: 3,  // Langsamer für besseres Timing
        hit: false,
        rating: null
    });
}

// Spawn Obstacle
function spawnObstacle() {
    const type = obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)];
    obstacles.push({
        x: canvas.width,
        y: type.flying ? 250 - Math.random() * 50 : 380,
        width: type.width,
        height: type.height,
        emoji: type.emoji,
        speed: 3 + Math.random() * 1,  // Langsamer: 3-4 statt 5-7
        flying: type.flying
    });
}

// Spawn Power-up
function spawnPowerUp() {
    const type = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];
    powerUps.push({
        x: canvas.width,
        y: 300 + Math.random() * 50,
        width: 40,
        height: 40,
        emoji: type.emoji,
        type: type.type,
        effect: type.effect,
        duration: type.duration,
        speed: 3  // Langsamer
    });
}

// Spawn Note (collectible)
function spawnNote() {
    notes.push({
        x: canvas.width,
        y: 200 + Math.random() * 150,
        width: 25,
        height: 25,
        speed: 3,  // Langsamer
        collected: false
    });
}

// Particle system
function createParticles(x, y, emoji, count) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8,
            emoji: emoji,
            life: 30
        });
    }
}

// Collision Detection
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// Update Game State
function update() {
    if (!gameRunning || gameOver) return;

    frameCount++;

    // Update timers
    if (player.goldenTimer > 0) {
        player.goldenTimer -= 16;
        if (player.goldenTimer <= 0) {
            player.isGolden = false;
            player.speed = 3.5;  // Zurück zur Basisgeschwindigkeit
        }
    }

    if (player.shieldTimer > 0) {
        player.shieldTimer -= 16;
        if (player.shieldTimer <= 0) {
            player.hasShield = false;
        }
    }

    if (player.magnetTimer > 0) {
        player.magnetTimer -= 16;
        if (player.magnetTimer <= 0) {
            player.hasMagnet = false;
        }
    }

    // Player physics
    if (keys['ArrowDown'] && !player.isJumping) {
        player.isDucking = true;
    } else {
        player.isDucking = false;
    }

    player.velocityY += player.gravity;
    player.y += player.velocityY;

    // Ground collision
    const groundY = player.isDucking ? 380 : 350;
    if (player.y >= groundY) {
        player.y = groundY;
        player.velocityY = 0;
        player.isJumping = false;
    }

    // Background scrolling
    bgOffset += player.speed;
    if (frameCount % Math.floor(bgSwitchInterval / 16) === 0) {
        bgSwitch = 1 - bgSwitch;
    }

    // Spawn beat indicators
    if (frameCount % Math.floor((beatSystem.beatInterval / 16)) === 0) {
        spawnBeatIndicator();
    }

    // Update beat indicators
    beatSystem.beatIndicators = beatSystem.beatIndicators.filter(indicator => {
        indicator.x += indicator.speed;
        return indicator.x < 800;
    });

    // Spawn obstacles
    if (frameCount % 130 === 0) {  // Weniger häufig: alle 130 statt 90 frames
        spawnObstacle();
    }

    // Spawn power-ups
    if (frameCount % 300 === 0 && Math.random() > 0.5) {
        spawnPowerUp();
    }

    // Spawn notes
    if (frameCount % 60 === 0) {
        spawnNote();
    }

    // Update obstacles
    obstacles.forEach((obs, index) => {
        obs.x -= obs.speed;

        // Collision with player
        if (checkCollision(player, obs)) {
            if (player.hasShield) {
                // Shield absorbs hit
                obstacles.splice(index, 1);
                createParticles(obs.x, obs.y, '💥', 8);
            } else if (!player.isGolden) {
                endGame();
            }
        }
    });

    // Remove off-screen obstacles
    obstacles.splice(0, obstacles.filter(obs => obs.x > -obs.width).length - obstacles.length);

    // Update power-ups
    powerUps.forEach((pu, index) => {
        pu.x -= pu.speed;

        // Collision with player
        if (checkCollision(player, pu)) {
            if (pu.effect === 'shield') {
                player.hasShield = true;
                player.shieldTimer = pu.duration;
            } else if (pu.effect === 'magnet') {
                player.hasMagnet = true;
                player.magnetTimer = pu.duration;
            }
            powerUps.splice(index, 1);
            createParticles(pu.x, pu.y, '✨', 12);
            score.applaus += 100;
        }
    });

    // Remove off-screen power-ups
    powerUps.splice(0, powerUps.filter(pu => pu.x > -pu.width).length - powerUps.length);

    // Update notes
    notes.forEach((note, index) => {
        // Magnet effect
        if (player.hasMagnet && !note.collected) {
            const dx = player.x - note.x;
            const dy = player.y - note.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < 200) {
                note.x += dx * 0.1;
                note.y += dy * 0.1;
            }
        }

        note.x -= note.speed;

        // Collision with player
        if (checkCollision(player, note) && !note.collected) {
            note.collected = true;
            score.applaus += 10;
            createParticles(note.x, note.y, '🎵', 5);
            notes.splice(index, 1);
        }
    });

    // Remove off-screen notes
    notes.splice(0, notes.filter(n => n.x > -n.width).length - notes.length);

    // Update particles
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
    });
    particles.splice(0, particles.filter(p => p.life > 0).length - particles.length);

    // Update max combo
    if (score.combo > score.maxCombo) {
        score.maxCombo = score.combo;
    }

    // Update CD sales based on applaus
    score.cds = Math.floor(score.applaus / 100);

    // Update UI
    document.getElementById('applaus').textContent = score.applaus;
    document.getElementById('cds').textContent = score.cds;
    document.getElementById('combo').textContent = score.combo;
}

// Draw Game
function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    drawBackground();

    // Ground
    ctx.fillStyle = '#228b22';
    ctx.fillRect(0, 420, canvas.width, 80);

    // Draw stage line
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.lineTo(canvas.width, 420);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw notes
    notes.forEach(note => {
        ctx.font = '25px Arial';
        ctx.fillText('🎵', note.x, note.y);
    });

    // Draw obstacles
    obstacles.forEach(obs => {
        ctx.font = `${obs.height}px Arial`;
        ctx.fillText(obs.emoji, obs.x, obs.y + obs.height);
    });

    // Draw power-ups
    powerUps.forEach(pu => {
        ctx.font = '40px Arial';
        ctx.fillText(pu.emoji, pu.x, pu.y + pu.height);

        // Glow effect
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ffd700';
        ctx.fillText(pu.emoji, pu.x, pu.y + pu.height);
        ctx.shadowBlur = 0;
    });

    // Draw player (Pákó)
    drawPlayer();

    // Draw particles
    particles.forEach(p => {
        ctx.globalAlpha = p.life / 30;
        ctx.font = '20px Arial';
        ctx.fillText(p.emoji, p.x, p.y);
        ctx.globalAlpha = 1;
    });

    // Draw beat indicators on beat bar
    drawBeatBar();
}

function drawBackground() {
    if (bgSwitch === 0) {
        // Puszta landscape
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#87ceeb');
        gradient.addColorStop(0.6, '#ffd700');
        gradient.addColorStop(1, '#daa520');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Simple clouds
        ctx.fillStyle = 'white';
        ctx.globalAlpha = 0.7;
        for (let i = 0; i < 3; i++) {
            const x = ((bgOffset * 0.5) + i * 400) % (canvas.width + 100);
            ctx.beginPath();
            ctx.arc(x, 80 + i * 40, 30, 0, Math.PI * 2);
            ctx.arc(x + 25, 80 + i * 40, 35, 0, Math.PI * 2);
            ctx.arc(x + 50, 80 + i * 40, 30, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    } else {
        // Disco
        const colors = ['#ff1493', '#ffd700', '#00ff00', '#00ffff', '#ff69b4'];
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = colors[(Math.floor(frameCount / 10) + i) % colors.length];
            ctx.fillRect(i * (canvas.width / 5), 0, canvas.width / 5, canvas.height);
        }

        // Disco ball effect
        ctx.fillStyle = 'white';
        ctx.globalAlpha = 0.3;
        for (let i = 0; i < 10; i++) {
            const x = (Math.sin(frameCount * 0.05 + i) * 200) + canvas.width / 2;
            const y = (Math.cos(frameCount * 0.03 + i) * 150) + 150;
            ctx.fillRect(x, y, 10, 10);
        }
        ctx.globalAlpha = 1;
    }
}

function drawPlayer() {
    const playerHeight = player.isDucking ? 40 : 70;
    const playerY = player.isDucking ? player.y + 30 : player.y;

    // Effect auras
    if (player.hasShield) {
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x + player.width / 2, playerY + playerHeight / 2, 45, 0, Math.PI * 2);
        ctx.stroke();
    }

    if (player.hasMagnet) {
        ctx.strokeStyle = '#ff69b4';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(player.x + player.width / 2, playerY + playerHeight / 2, 60, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // Golden glow
    if (player.isGolden) {
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ffd700';
    }

    // Draw Pákó
    ctx.fillStyle = player.isGolden ? '#ffd700' : '#ff1493';
    ctx.fillRect(player.x, playerY, player.width, playerHeight);

    // Face
    ctx.font = '30px Arial';
    ctx.fillText('🎤', player.x + 10, playerY + 30);

    // Kombiné (undershirt)
    ctx.fillStyle = player.hasMagnet ? '#ff69b4' : 'white';
    ctx.fillRect(player.x + 10, playerY + 35, 30, 20);

    ctx.shadowBlur = 0;
}

function drawBeatBar() {
    const beatBar = document.getElementById('beatBar');
    const barRect = beatBar.getBoundingClientRect();

    // Draw beat indicators
    beatSystem.beatIndicators.forEach(indicator => {
        const x = indicator.x + 400; // Offset for canvas position
        const y = 460; // Below game canvas

        if (!indicator.hit) {
            // Unplayed beat
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.arc(x, y, 15, 0, Math.PI * 2);
            ctx.fill();

            // Pulse effect near target
            const distance = Math.abs(x - 600);
            if (distance < 100) {
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(x, y, 20 + (5 * Math.sin(frameCount * 0.2)), 0, Math.PI * 2);
                ctx.stroke();
            }
        } else {
            // Hit beat - show rating
            ctx.font = 'bold 16px Arial';
            ctx.fillStyle = indicator.rating === 'PERFECT' ? '#00ff00' : '#ffff00';
            ctx.fillText(indicator.rating, x - 30, y - 10);
        }
    });
}

// Game Control
function startGame() {
    // Start playing Kombiné song only once (endless loop)
    if (!audioStarted) {
        gameOverAudio.play().catch(e => console.log('Audio play failed:', e));
        audioStarted = true;
    }

    gameRunning = true;
    gameOver = false;
    frameCount = 0;
    score = { applaus: 0, cds: 0, combo: 0, maxCombo: 0 };

    // Reset arrays
    obstacles.length = 0;
    powerUps.length = 0;
    notes.length = 0;
    particles.length = 0;
    beatSystem.beatIndicators.length = 0;

    // Reset player
    player.y = 350;
    player.velocityY = 0;
    player.isJumping = false;
    player.isDucking = false;
    player.isGolden = false;
    player.hasShield = false;
    player.hasMagnet = false;
    player.speed = 3.5;  // Basisgeschwindigkeit

    bgOffset = 0;

    document.getElementById('startBtn').style.display = 'none';
    document.getElementById('restartBtn').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'none';

    gameLoop();
}

function restartGame() {
    startGame();
}

function endGame() {
    gameOver = true;
    gameRunning = false;

    // Song continues playing in the background

    // Show game over screen
    document.getElementById('gameOverScreen').style.display = 'block';
    document.getElementById('restartBtn').style.display = 'inline-block';

    // Random Pákó quote
    const quote = pakoQuotes[Math.floor(Math.random() * pakoQuotes.length)];
    document.getElementById('pakoQuote').textContent = `"${quote}"`;

    // Final scores
    document.getElementById('finalApplaus').textContent = score.applaus;
    document.getElementById('finalCDs').textContent = score.cds;
    document.getElementById('finalCombo').textContent = score.maxCombo;
}

// Game Loop
function gameLoop() {
    update();
    draw();

    if (gameRunning && !gameOver) {
        requestAnimationFrame(gameLoop);
    }
}

// Initial draw
draw();
