// Game variables
let scene, camera, renderer;
let carGroup;
let carBox; // For collision
let obstacles = [];
let gridHelper;
let terrain;

// UI
const scoreValue = document.getElementById('score-value');
const speedValue = document.getElementById('speed-value');
const startMenu = document.getElementById('start-menu');
const gameOverMenu = document.getElementById('game-over-menu');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const finalScoreText = document.getElementById('final-score');

// State
let isPlaying = false;
let score = 0;
let speedKmh = 100;
let trackSpeed = 1.0; 
let carVelocityX = 0;
let clock;
let shakeTime = 0;

const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
    w: false,
    a: false,
    s: false,
    d: false
};

// Initialize Three.js
function init() {
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0a2a, 0.005); // Deep purple fog
    
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 10);
    
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setClearColor(0x050510);
    document.body.appendChild(renderer.domElement);
    
    clock = new THREE.Clock();

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);
    
    const dirLight = new THREE.DirectionalLight(0xff00ff, 1.5);
    dirLight.position.set(10, 20, 10);
    scene.add(dirLight);

    const cyanLight = new THREE.DirectionalLight(0x00ffff, 1.5);
    cyanLight.position.set(-10, 20, -10);
    scene.add(cyanLight);

    createEnvironment();
    createCar();
    
    // Event Listeners
    window.addEventListener('resize', onWindowResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    
    startBtn.addEventListener('click', startGame);
    restartBtn.addEventListener('click', startGame);

    // Initial render
    renderer.render(scene, camera);
}

function createEnvironment() {
    // Cyberpunk Grid
    gridHelper = new THREE.GridHelper(400, 100, 0xff00ff, 0x00ffff);
    gridHelper.position.y = 0;
    scene.add(gridHelper);

    // Dark ground plane
    const planeGeo = new THREE.PlaneGeometry(400, 400);
    const planeMat = new THREE.MeshBasicMaterial({ color: 0x050510 });
    terrain = new THREE.Mesh(planeGeo, planeMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.1;
    scene.add(terrain);
}

function createCar() {
    carGroup = new THREE.Group();
    
    // Car Body (Low poly box)
    const bodyGeo = new THREE.BoxGeometry(2.2, 0.8, 4.5);
    const bodyMat = new THREE.MeshPhongMaterial({ 
        color: 0x111111,
        specular: 0x00ffff,
        shininess: 100
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.6;
    carGroup.add(body);
    
    // Cabin
    const cabinGeo = new THREE.BoxGeometry(1.6, 0.7, 2);
    const cabinMat = new THREE.MeshPhongMaterial({ 
        color: 0x00ffff,
        transparent: true,
        opacity: 0.8,
        shininess: 100
    });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(0, 1.3, -0.3);
    carGroup.add(cabin);

    // Neon Strips (Sides)
    const stripGeo = new THREE.BoxGeometry(2.3, 0.1, 4.0);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xff00ff });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.y = 0.4;
    carGroup.add(strip);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.4, 16);
    const wheelMat = new THREE.MeshPhongMaterial({ color: 0x050505 });
    
    const wheelOffsets = [
        [-1.1, 0.4, 1.5], [1.1, 0.4, 1.5], // Front
        [-1.1, 0.4, -1.5], [1.1, 0.4, -1.5] // Rear
    ];

    wheelOffsets.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(pos[0], pos[1], pos[2]);
        carGroup.add(wheel);
    });
    
    scene.add(carGroup);
    carBox = new THREE.Box3();
}

function spawnObstacle() {
    // Slower AI cars / Obstacle blocks
    const obstacleGeo = new THREE.BoxGeometry(2, 1.5, 3);
    const color = Math.random() > 0.5 ? 0x00ffff : 0xff00ff;
    const obstacleMat = new THREE.MeshPhongMaterial({
        color: color,
        emissive: color,
        emissiveIntensity: 0.5
    });
    
    const obstacle = new THREE.Mesh(obstacleGeo, obstacleMat);
    
    // Spawn ahead
    const spawnZ = carGroup.position.z - 150 - Math.random() * 50;
    
    // Random track lane (-12 to 12)
    const spawnX = (Math.random() - 0.5) * 24;
    
    obstacle.position.set(spawnX, 0.75, spawnZ);
    scene.add(obstacle);
    
    const box = new THREE.Box3().setFromObject(obstacle);
    
    obstacles.push({
        mesh: obstacle,
        box: box,
        speedMultiplier: 0.2 + Math.random() * 0.3 // Moves slightly forward
    });
}

function resetGame() {
    obstacles.forEach(obs => scene.remove(obs.mesh));
    obstacles = [];
    
    carGroup.position.set(0, 0, 0);
    carGroup.rotation.set(0, 0, 0);
    carVelocityX = 0;
    
    score = 0;
    speedKmh = 100;
    shakeTime = 0;
    
    updateHUD();
}

function startGame() {
    startMenu.classList.remove('active');
    gameOverMenu.classList.remove('active');
    resetGame();
    isPlaying = true;
    
    if(!clock.running) {
        clock.start();
        animate();
    }
}

function gameOver() {
    isPlaying = false;
    finalScoreText.innerText = Math.floor(score);
    gameOverMenu.classList.add('active');
    shakeTime = 0.8; // Heavy shake
}

function updateHUD() {
    scoreValue.innerText = Math.floor(score);
    speedValue.innerText = Math.floor(speedKmh);
}

function onKeyDown(e) { if(keys.hasOwnProperty(e.key)) keys[e.key] = true; }
function onKeyUp(e) { if(keys.hasOwnProperty(e.key)) keys[e.key] = false; }

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function updatePhysics(dt) {
    if (!isPlaying) return;
    
    // Speed Scaling (gets faster over time)
    speedKmh += dt * 3; 
    trackSpeed = speedKmh / 50; 
    
    score += trackSpeed * dt * 10;
    updateHUD();

    // Input Handling
    let targetVelocityX = 0;
    if(keys.ArrowLeft || keys.a) targetVelocityX = -18;
    if(keys.ArrowRight || keys.d) targetVelocityX = 18;
    if((keys.ArrowUp || keys.w) && speedKmh < 300) speedKmh += dt * 20; // Turbo
    if((keys.ArrowDown || keys.s) && speedKmh > 50) speedKmh -= dt * 40; // Brake
    
    // Smooth steering
    carVelocityX += (targetVelocityX - carVelocityX) * dt * 6;
    
    // Move Car
    carGroup.position.x += carVelocityX * dt;
    carGroup.position.z -= trackSpeed; 
    
    // Wall Scraping / Bounds
    const trackWidth = 14;
    if(carGroup.position.x < -trackWidth) {
        carGroup.position.x = -trackWidth;
        if(carVelocityX < -2) shakeTime = 0.2; // Scrape shake
        carVelocityX = 0;
    }
    if(carGroup.position.x > trackWidth) {
        carGroup.position.x = trackWidth;
        if(carVelocityX > 2) shakeTime = 0.2; // Scrape shake
        carVelocityX = 0;
    }
    
    // Car Drift Rotation
    carGroup.rotation.y = -carVelocityX * 0.02;
    carGroup.rotation.z = carVelocityX * 0.02; // Body roll

    // Animate wheels
    carGroup.children.forEach(child => {
        if (child.geometry && child.geometry.type === 'CylinderGeometry') {
            child.rotation.x -= trackSpeed * 0.1; // Rotate wheels
        }
    });

    carBox.setFromObject(carGroup);
    
    // Infinite Track Illusion
    if (carGroup.position.z < gridHelper.position.z - 100) {
        gridHelper.position.z -= 100;
        terrain.position.z -= 100;
    }
    
    // Obstacle Spawning
    const spawnChance = Math.max(0.02, dt * (speedKmh / 200));
    if (Math.random() < spawnChance) {
        spawnObstacle();
    }
    
    // Update Obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        
        // AI cars move forward slowly
        obs.mesh.position.z -= obs.speedMultiplier * trackSpeed;
        obs.box.setFromObject(obs.mesh);
        
        // Collision Detection
        if (carBox.intersectsBox(obs.box)) {
            gameOver();
            break;
        }
        
        // Remove old obstacles
        if (obs.mesh.position.z > camera.position.z + 10) {
            scene.remove(obs.mesh);
            obstacles.splice(i, 1);
        }
    }
}

function updateCamera(dt) {
    const targetCamZ = carGroup.position.z + 8;
    const targetCamX = carGroup.position.x * 0.4;
    
    // Smooth camera follow
    camera.position.z += (targetCamZ - camera.position.z) * dt * 10;
    camera.position.x += (targetCamX - camera.position.x) * dt * 5;
    camera.position.y = 4;

    const lookAtPos = new THREE.Vector3(carGroup.position.x, 0, carGroup.position.z - 20);
    camera.lookAt(lookAtPos);
    
    // Drift Tilt
    camera.rotation.z = -carVelocityX * 0.01;
    
    // Screen Shake
    if (shakeTime > 0) {
        const intensity = shakeTime * 1.5;
        camera.position.x += (Math.random() - 0.5) * intensity;
        camera.position.y += (Math.random() - 0.5) * intensity;
        camera.position.z += (Math.random() - 0.5) * intensity;
        shakeTime -= dt;
    } else {
        shakeTime = 0;
    }
}

function animate() {
    requestAnimationFrame(animate);
    
    const dt = clock.getDelta();
    // Cap dt to prevent huge jumps if tab is backgrounded
    const safeDt = Math.min(dt, 0.1); 
    
    if (isPlaying) {
        updatePhysics(safeDt);
    } else if (shakeTime > 0) {
        shakeTime -= safeDt;
        const intensity = shakeTime * 1.5;
        camera.position.x += (Math.random() - 0.5) * intensity;
        camera.position.y += (Math.random() - 0.5) * intensity;
    }
    
    updateCamera(safeDt);
    renderer.render(scene, camera);
}

// Ensure fonts and elements are loaded
window.onload = init;
