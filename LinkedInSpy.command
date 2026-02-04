#!/bin/bash

# LinkedIn Spy - Mac Launcher
# Double-click to start

cd "$(dirname "$0")"

echo "
╔═══════════════════════════════════════════════════════════╗
║            🕵️  LinkedIn Spy                               ║
╚═══════════════════════════════════════════════════════════╝
"

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 First run - installing dependencies..."
    npm install
    echo ""
fi

# Kill any existing server on port 3000
lsof -ti:3000 | xargs kill -9 2>/dev/null

echo "🚀 Starting server..."

# Start server in background
node server.js &
SERVER_PID=$!

# Wait for server
sleep 2

# Open browser
echo "🌐 Opening browser..."
open http://localhost:3000

echo ""
echo "✅ LinkedIn Spy is running!"
echo "   → http://localhost:3000"
echo ""
echo "   Close this window to stop the server."
echo ""

# Keep script running
wait $SERVER_PID
