// ============================================================
// traceOwl — script.js
// IP Intelligence & Tracking System
// ============================================================

// ─── Canvas Particle Background ─────────────────────────────
const canvas = document.getElementById('bgCanvas');
const ctx = canvas.getContext('2d');
let particles = [];
let mouseX = 0, mouseY = 0;
let animationId;

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

class Particle {
    constructor() { this.reset(); }
    reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.6;
        this.speedY = (Math.random() - 0.5) * 0.6;
        this.opacity = Math.random() * 0.5 + 0.2;
        this.hue = Math.random() * 60 + 200; // blue-cyan range
    }
    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        const dx = mouseX - this.x;
        const dy = mouseY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 150) {
            this.x -= dx * 0.008;
            this.y -= dy * 0.008;
        }
        if (this.x < 0 || this.x > canvas.width) this.speedX *= -1;
        if (this.y < 0 || this.y > canvas.height) this.speedY *= -1;
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${this.hue}, 80%, 60%, ${this.opacity})`;
        ctx.fill();
    }
}

const particleCount = 80;
for (let i = 0; i < particleCount; i++) particles.push(new Particle());

function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) { p.update(); p.draw(); }
    // draw connections
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 130) {
                ctx.beginPath();
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.strokeStyle = `hsla(220, 70%, 60%, ${0.12 * (1 - dist / 130)})`;
                ctx.lineWidth = 0.6;
                ctx.stroke();
            }
        }
    }
    animationId = requestAnimationFrame(animateParticles);
}
animateParticles();

document.addEventListener('mousemove', e => { mouseX = e.clientX; mouseY = e.clientY; });

// ─── Toast Notification System ──────────────────────────────
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

// ─── Tab Switching ──────────────────────────────────────────
function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    document.querySelector(`.tab-btn[data-tab="${tabId}"]`).classList.add('active');
    document.getElementById(tabId).classList.add('active');
    if (tabId === 'map-tab') setTimeout(initMap, 100);
}

// ─── Stats Dashboard ────────────────────────────────────────
function updateStats(ipCount) {
    document.getElementById('totalIps').textContent = ipCount;
    const now = new Date().toLocaleTimeString();
    document.getElementById('lastPoll').textContent = now;
}

// ─── Live Console ──────────────────────────────────────────
function consoleLog(msg, type = 'info') {
    const entry = document.createElement('div');
    entry.className = `console-entry console-${type}`;
    const time = new Date().toLocaleTimeString();
    entry.innerHTML = `<span class="console-time">[${time}]</span> ${msg}`;
    const container = document.getElementById('consoleLog');
    container.appendChild(entry);
    container.scrollTop = container.scrollHeight;
}

// ─── Global State ──────────────────────────────────────────
let collectedData = [];
let pollingInterval = null;
let webhookToken = null;
let mapInstance = null;
let mapMarkers = [];

// ─── Webhook.site Token Management ─────────────────────────
async function createWebhookToken() {
    const btn = document.getElementById('createWebhookBtn');
    const statusEl = document.getElementById('webhookStatus');
    const urlInput = document.getElementById('webhookUrl');
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Creating...';

    try {
        consoleLog('Creating Webhook.site endpoint...', 'info');
        const resp = await fetch('https://webhook.site/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        const data = await resp.json();
        webhookToken = data.uuid;
        const webhookUrl = `https://webhook.site/${webhookToken}`;
        urlInput.value = webhookUrl;
        statusEl.innerHTML = `<span style="color:#4ade80">✓</span> Endpoint created: <code style="color:#60a5fa">${webhookUrl}</code>`;
        statusDot.className = 'status-dot active';
        statusText.textContent = 'Active — Polling stopped';
        btn.innerHTML = '🔄 Recreate Endpoint';
        btn.disabled = false;
        consoleLog(`Webhook.site endpoint created: ${webhookUrl}`, 'success');
        showToast('Webhook endpoint created successfully!', 'success');
        stopPolling();
        return data;
    } catch (err) {
        statusEl.innerHTML = `<span style="color:#f87171">✗</span> Error: ${err.message}`;
        btn.innerHTML = '🔗 Create Webhook Endpoint';
        btn.disabled = false;
        consoleLog(`Failed to create endpoint: ${err.message}`, 'error');
        showToast('Failed to create Webhook endpoint', 'error');
        throw err;
    }
}

// ─── Polling System ────────────────────────────────────────
async function pollWebhook() {
    if (!webhookToken) {
        consoleLog('No webhook token set. Create an endpoint first.', 'warn');
        return;
    }
    try {
        const resp = await fetch(`https://webhook.site/token/${webhookToken}/requests?sorting=newest`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        const results = data.data || [];
        const statusDot = document.getElementById('statusDot');
        const statusText = document.getElementById('statusText');
        if (statusDot) statusDot.className = 'status-dot active';
        if (statusText) statusText.textContent = `Active — ${results.length} hits`;
        for (const req of results) {
            const ip = req.ip || req.remote_addr || 'unknown';
            if (collectedData.some(d => d.id === req.uuid)) continue;
            const entry = {
                id: req.uuid,
                ip: ip,
                timestamp: req.created_at || new Date().toISOString(),
                userAgent: req.headers?.['user-agent'] || req.headers?.['User-Agent'] || 'N/A',
                method: req.method || 'GET',
                path: req.url || '/',
                headers: req.headers || {},
                query: req.query || {}
            };
            collectedData.unshift(entry);
            consoleLog(`<b>${entry.method}</b> from <b>${entry.ip}</b> — ${entry.path}`, 'info');
            renderDataTable();
            updateStats(collectedData.length);
            // Enrich with geolocation
            geoLocateIP(entry.ip, entry.id);
        }
        if (results.length > 0) {
            document.getElementById('statusText').textContent = `Active — ${results.length} total hits`;
        }
    } catch (err) {
        consoleLog(`Poll error: ${err.message}`, 'error');
        const statusDot = document.getElementById('statusDot');
        if (statusDot) statusDot.className = 'status-dot inactive';
    }
}

function startPolling() {
    if (pollingInterval) return;
    if (!webhookToken) {
        showToast('Create a Webhook endpoint first', 'warn');
        return;
    }
    pollingInterval = setInterval(pollWebhook, 3000);
    document.getElementById('startPollBtn').disabled = true;
    document.getElementById('stopPollBtn').disabled = false;
    document.getElementById('statusText').textContent = 'Polling every 3s';
    consoleLog('Polling started (every 3 seconds)', 'success');
    pollWebhook();
    showToast('Polling started', 'success');
}

function stopPolling() {
    if (pollingInterval) {
        clearInterval(pollingInterval);
        pollingInterval = null;
    }
    document.getElementById('startPollBtn').disabled = false;
    document.getElementById('stopPollBtn').disabled = true;
    document.getElementById('statusText').textContent = 'Stopped';
    consoleLog('Polling stopped', 'warn');
}

// ─── Geolocation Enrichment ────────────────────────────────
async function geoLocateIP(ip, entryId) {
    try {
        // Try ip-api.com first (free, no key)
        const resp = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,zip,lat,lon,isp,org,as,query`);
        const data = await resp.json();
        if (data.status === 'success') {
            const entry = collectedData.find(d => d.id === entryId);
            if (entry) {
                entry.geo = {
                    country: data.country,
                    region: data.regionName,
                    city: data.city,
                    zip: data.zip,
                    lat: data.lat,
                    lon: data.lon,
                    isp: data.isp,
                    org: data.org,
                    as: data.as,
                    source: 'ip-api.com'
                };
                renderDataTable();
                updateMap();
                consoleLog(`📍 ${data.city}, ${data.country} (${ip}) — ${data.isp}`, 'success');
            }
        }
    } catch (err) {
        consoleLog(`Geo lookup failed for ${ip}: ${err.message}`, 'warn');
    }
}

// ─── Data Table ────────────────────────────────────────────
function renderDataTable() {
    const tbody = document.querySelector('#dataTable tbody');
    tbody.innerHTML = '';
    if (collectedData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:2rem;">No data collected yet. Create an endpoint and wait for hits.</td></tr>';
        return;
    }
    for (const d of collectedData) {
        const tr = document.createElement('tr');
        const location = d.geo ? `${d.geo.city}, ${d.geo.country}` : 'Looking up...';
        const ts = new Date(d.timestamp).toLocaleString();
        tr.innerHTML = `
            <td><span class="ip-badge">${d.ip}</span></td>
            <td>${location}</td>
            <td>${d.method}</td>
            <td title="${d.userAgent}">${d.path.substring(0, 40)}${d.path.length > 40 ? '…' : ''}</td>
            <td>${ts}</td>
        `;
        tbody.appendChild(tr);
    }
}

// ─── Map Integration (Leaflet) ─────────────────────────────
function initMap() {
    const container = document.getElementById('map');
    if (!container) return;
    if (mapInstance) {
        mapInstance.invalidateSize();
        return;
    }
    mapInstance = L.map('map').setView([20, 0], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
        maxZoom: 18
    }).addTo(mapInstance);
    updateMap();
}

function updateMap() {
    if (!mapInstance) return;
    // Clear old markers
    for (const m of mapMarkers) mapInstance.removeLayer(m);
    mapMarkers = [];
    const geoData = collectedData.filter(d => d.geo && d.geo.lat && d.geo.lon);
    for (const d of geoData) {
        const popup = `
            <b>${d.ip}</b><br>
            ${d.geo.city}, ${d.geo.country}<br>
            ISP: ${d.geo.isp}<br>
            ${new Date(d.timestamp).toLocaleString()}
        `;
        const marker = L.circleMarker([d.geo.lat, d.geo.lon], {
            radius: 8,
            fillColor: '#3b82f6',
            color: '#1e40af',
            weight: 2,
            fillOpacity: 0.7
        }).addTo(mapInstance);
        marker.bindPopup(popup);
        mapMarkers.push(marker);
    }
    if (geoData.length > 0) {
        const group = L.featureGroup(mapMarkers);
        mapInstance.fitBounds(group.getBounds().pad(0.1));
    }
}

// ─── CSV Export ────────────────────────────────────────────
function exportCSV() {
    if (collectedData.length === 0) {
        showToast('No data to export', 'warn');
        return;
    }
    const headers = ['IP', 'Country', 'Region', 'City', 'Latitude', 'Longitude', 'ISP', 'Org', 'AS', 'Method', 'Path', 'User-Agent', 'Timestamp'];
    const rows = collectedData.map(d => [
        d.ip,
        d.geo?.country || '',
        d.geo?.region || '',
        d.geo?.city || '',
        d.geo?.lat || '',
        d.geo?.lon || '',
        d.geo?.isp || '',
        d.geo?.org || '',
        d.geo?.as || '',
        d.method,
        d.path,
        `"${(d.userAgent || '').replace(/"/g, '""')}"`,
        new Date(d.timestamp).toLocaleString()
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `traceowl_data_${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    consoleLog(`Exported ${collectedData.length} records to CSV`, 'success');
    showToast(`Exported ${collectedData.length} records`, 'success');
}

// ─── Clear Data ────────────────────────────────────────────
function clearAllData() {
    if (collectedData.length === 0) return;
    if (!confirm('Clear all collected data? This cannot be undone.')) return;
    collectedData = [];
    renderDataTable();
    updateStats(0);
    if (mapInstance) {
        for (const m of mapMarkers) mapInstance.removeLayer(m);
        mapMarkers = [];
        mapInstance.setView([20, 0], 2);
    }
    consoleLog('All data cleared', 'warn');
    showToast('All data cleared', 'info');
}

// ─── Tracking Page Generator ───────────────────────────────
function generateTrackingPage() {
    const webhookUrl = document.getElementById('webhookUrl').value;
    const redirectUrl = document.getElementById('redirectUrl').value || 'https://example.com';
    const bgColor = document.getElementById('bgColor').value || '#0f172a';
    const showIP = document.getElementById('showIP').checked;
    const showLocation = document.getElementById('showLocation').checked;
    const showUA = document.getElementById('showUA').checked;
    const showISP = document.getElementById('showISP').checked;

    if (!webhookUrl || !webhookUrl.includes('webhook.site')) {
        showToast('Create a Webhook.site endpoint first', 'error');
        return;
    }

    const encodedHook = btoa(webhookUrl).replace(/=/g, '');

    // Build the tracking page HTML
    const trackingPage = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Loading...</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: ${bgColor};
    color: #e2e8f0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
}
.container {
    text-align: center;
    padding: 2rem;
    max-width: 600px;
}
.spinner {
    width: 48px; height: 48px;
    border: 4px solid rgba(59,130,246,0.2);
    border-top-color: #3b82f6;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
    margin: 0 auto 1.5rem;
}
@keyframes spin { to { transform: rotate(360deg); } }
h2 { font-size: 1.5rem; margin-bottom: 0.5rem; color: #f1f5f9; }
p { color: #94a3b8; font-size: 0.95rem; }
.info-card {
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 12px;
    padding: 1.5rem;
    margin-top: 1.5rem;
    text-align: left;
    backdrop-filter: blur(10px);
}
.info-card div {
    padding: 0.5rem 0;
    border-bottom: 1px solid rgba(255,255,255,0.05);
    display: flex;
    justify-content: space-between;
}
.info-card div:last-child { border-bottom: none; }
.label { color: #94a3b8; font-size: 0.85rem; }
.value { color: #60a5fa; font-family: monospace; font-size: 0.9rem; }
</style>
</head>
<body>
<div class="container">
    <div class="spinner"></div>
    <h2>Verifying your session</h2>
    <p>Please wait while we check your connection...</p>
    <div class="info-card" id="infoCard">
        <div><span class="label">IP Address</span><span class="value" id="ipDisplay">—</span></div>
        <div><span class="label">Location</span><span class="value" id="locDisplay">—</span></div>
        <div><span class="label">Browser</span><span class="value" id="uaDisplay" style="font-size:0.8rem;">—</span></div>
        <div><span class="label">ISP</span><span class="value" id="ispDisplay">—</span></div>
    </div>
</div>
<script>
(async function() {
    const hook = atob('${encodedHook}');
    const data = { time: new Date().toISOString(), referrer: document.referrer || 'direct' };
    // Client-side IP detection
    try {
        const r1 = await fetch('https://api.ipify.org?format=json');
        const d1 = await r1.json();
        data.ip = d1.ip;
        document.getElementById('ipDisplay').textContent = d1.ip;
    } catch(e) { data.ip = 'unknown'; }

    try {
        const r2 = await fetch('https://ipapi.co/json/');
        const d2 = await r2.json();
        data.country = d2.country_name;
        data.city = d2.city;
        data.region = d2.region;
        data.lat = d2.latitude;
        data.lon = d2.longitude;
        data.isp = d2.org;
        data.asn = d2.asn;
        if (d2.city) document.getElementById('locDisplay').textContent = d2.city + ', ' + d2.country_name;
        if (d2.org) document.getElementById('ispDisplay').textContent = d2.org;
    } catch(e) {}

    data.userAgent = navigator.userAgent;
    data.screen = screen.width + 'x' + screen.height;
    data.language = navigator.language;
    data.platform = navigator.platform;
    document.getElementById('uaDisplay').textContent = navigator.userAgent.substring(0, 60) + '...';

    // Send to webhook
    try {
        await fetch(hook, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
    } catch(e) { console.error(e); }

    setTimeout(() => {
        window.location.href = '${redirectUrl}';
    }, 3000);
})();
</script>
</body>
</html>`;

    // Display the generated page
    const output = document.getElementById('trackingOutput');
    const preview = document.getElementById('trackingPreview');
    output.value = trackingPage;
    preview.srcdoc = trackingPage;

    // Generate deploy links
    const tiinyLink = `https://tiiny.host/upload?name=traceowl-${Date.now().toString(36)}`;
    const netlifyLink = `https://app.netlify.com/drop`;
    document.getElementById('tiinyLink').innerHTML = `<a href="${tiinyLink}" target="_blank">🚀 Deploy on Tiiny.host</a>`;
    document.getElementById('netlifyLink').innerHTML = `<a href="${netlifyLink}" target="_blank">▲ Deploy on Netlify Drop</a>`;

    consoleLog('Tracking page generated', 'success');
    showToast('Tracking page generated!', 'success');
}

function copyTrackingCode() {
    const output = document.getElementById('trackingOutput');
    output.select();
    document.execCommand('copy');
    showToast('Tracking page code copied!', 'success');
    consoleLog('Tracking page copied to clipboard', 'success');
}

// ─── Webhook test — send a sample ping ─────────────────────
async function sendTestPing() {
    const url = document.getElementById('webhookUrl').value;
    if (!url) {
        showToast('Create a Webhook endpoint first', 'error');
        return;
    }
    try {
        await fetch(url, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ test: true, time: new Date().toISOString(), source: 'traceOwl' })
        });
        consoleLog('Test ping sent ✓', 'success');
        showToast('Test ping sent! Check the console.', 'success');
    } catch (err) {
        consoleLog(`Test ping failed: ${err.message}`, 'error');
        showToast('Test ping failed', 'error');
    }
}

// ─── Quick Copy Webhook URL ────────────────────────────────
function copyWebhookUrl() {
    const input = document.getElementById('webhookUrl');
    if (!input.value) { showToast('No URL to copy', 'warn'); return; }
    input.select();
    document.execCommand('copy');
    showToast('Webhook URL copied!', 'success');
}

// ─── Tab click handlers ────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ─── Manual IP lookup ──────────────────────────────────────
async function lookupIP() {
    const input = document.getElementById('manualIP');
    const resultDiv = document.getElementById('manualIPResult');
    const ip = input.value.trim();
    if (!ip) { showToast('Enter an IP address', 'warn'); return; }

    resultDiv.innerHTML = '<div class="console-entry">Looking up...</div>';
    try {
        const resp = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,zip,lat,lon,isp,org,as,query`);
        const data = await resp.json();
        if (data.status === 'success') {
            resultDiv.innerHTML = `
                <div style="background:rgba(255,255,255,0.05);border-radius:8px;padding:1rem;">
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;font-size:0.9rem;">
                        <span style="color:#94a3b8;">IP:</span><span style="color:#60a5fa;">${data.query}</span>
                        <span style="color:#94a3b8;">Country:</span><span>${data.country}</span>
                        <span style="color:#94a3b8;">Region:</span><span>${data.regionName}</span>
                        <span style="color:#94a3b8;">City:</span><span>${data.city}</span>
                        <span style="color:#94a3b8;">ISP:</span><span>${data.isp}</span>
                        <span style="color:#94a3b8;">Org:</span><span>${data.org}</span>
                        <span style="color:#94a3b8;">AS:</span><span>${data.as}</span>
                        <span style="color:#94a3b8;">Coordinates:</span><span>${data.lat}, ${data.lon}</span>
                    </div>
                </div>
            `;
            consoleLog(`Manual lookup: ${ip} → ${data.city}, ${data.country}`, 'success');
        } else {
            resultDiv.innerHTML = '<div style="color:#f87171;">Lookup failed — invalid or private IP</div>';
        }
    } catch (err) {
        resultDiv.innerHTML = `<div style="color:#f87171;">Error: ${err.message}</div>`;
    }
}

// ─── Filter table by IP search ─────────────────────────────
function filterTable() {
    const q = document.getElementById('searchInput').value.toLowerCase();
    const rows = document.querySelectorAll('#dataTable tbody tr');
    for (const row of rows) {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(q) ? '' : 'none';
    }
}

// ─── Init on load ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    consoleLog('🦉 traceOwl loaded. Create a Webhook endpoint to start.', 'info');
    renderDataTable();
    updateStats(0);

    // Enter key for manual IP lookup
    document.getElementById('manualIP').addEventListener('keydown', e => {
        if (e.key === 'Enter') lookupIP();
    });
});