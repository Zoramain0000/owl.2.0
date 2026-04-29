# 🦉 traceOwl — IP Intelligence & Tracking System

A browser-based IP intelligence and tracking dashboard that creates **Webhook.site** endpoints, generates tracking pages, and visualizes collected data — all from your browser. No server required.

## ✨ Features

- **🔗 Webhook Endpoint Creation** — One-click Webhook.site token generation
- **📍 IP Geolocation** — Automatic enrichment via ip-api.com (city, region, country, ISP, coordinates)
- **🗺️ Interactive Map** — Leaflet-powered map with cluster markers and popups
- **📊 Live Data Table** — Sortable, filterable table with all collected data
- **📝 Tracking Page Generator** — Generates an HTML page that captures IP, location, browser info, and redirects victims
- **🚀 One-Click Deploy** — Ready to deploy on Tiiny.host or Netlify Drop
- **📥 CSV Export** — Download all collected data as CSV
- **🎨 Particle Background** — Interactive canvas particle animation
- **📋 Live Console** — Real-time activity log
- **🔍 Manual IP Lookup** — Look up any IP address

## 📁 Project Structure

```
traceowl/
├── index.html      # Main HTML structure
├── styles.css      # Dark theme styles & animations
├── script.js       # All application logic
└── README.md       # This file
```

## 🚀 Quick Start

1. **Open `index.html`** in a modern browser (Chrome, Firefox, Edge recommended)

2. **Create a Webhook endpoint** — Click the "Create Webhook Endpoint" button in the Deployment Controls section. This generates a unique `https://webhook.site/xxx` URL.

3. **Start polling** — Click "Start Polling" to begin checking for incoming requests every 3 seconds.

4. **Generate a tracking page** — Go to the "Tracking Page Generator" tab, customize the settings, and click "Generate Tracking Page". Deploy the generated HTML to Tiiny.host or Netlify Drop.

5. **Send the tracking link** to your target. When they visit it, their IP, location, browser info, and more will appear in your traceOwl dashboard.

## 🧰 How It Works

| Component | Technology |
|-----------|-----------|
| Endpoint | [Webhook.site](https://webhook.site) REST API |
| Geolocation | [ip-api.com](http://ip-api.com) (free, no key) |
| Mapping | [Leaflet.js](https://leafletjs.com) + OpenStreetMap tiles |
| Deployment | [Tiiny.host](https://tiiny.host) / [Netlify Drop](https://app.netlify.com/drop) |
| Styling | Custom CSS with CSS variables, dark theme |
| Background | HTML5 Canvas particle system |

## 📋 Tabs Overview

| Tab | Purpose |
|-----|---------|
| **Console** | Real-time activity log with timestamps |
| **Data Table** | All collected IPs with location, method, path, timestamp |
| **Map** | Interactive map with geolocated markers |
| **Tracking Generator** | Build and preview custom tracking pages |
| **Config** | Manual IP lookup, search/filter controls |

## 🔧 Configuration Options (Tracking Page)

- **Redirect URL** — Where the visitor gets sent after data collection
- **Background Color** — Customize the tracking page background
- **Show IP** — Display the visitor's IP on the tracking page
- **Show Location** — Show city/country on the tracking page
- **Show User-Agent** — Display browser information
- **Show ISP** — Show the visitor's ISP

## ⚠️ Notes

- **ip-api.com** is used for geolocation (free tier: 45 requests/min). For higher volume, consider adding a paid API key.
- **Webhook.site** tokens persist for 7 days of inactivity. After that, create a new endpoint.
- The tracking page uses `no-cors` mode for the webhook POST — this means you won't see a response, but the data arrives.
- All processing is **client-side**. No data is stored on any server.

## 🛠️ Development

To modify the project:

1. Edit `index.html` for structure changes
2. Edit `styles.css` for visual changes (CSS variables in `:root` control the theme)
3. Edit `script.js` for logic changes

No build tools, bundlers, or dependencies needed. Just open the HTML file.

## 📄 License

MIT — Use freely for authorized security testing and educational purposes.